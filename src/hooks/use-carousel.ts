import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { useQueryClient, type QueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useNow } from "@/hooks/use-now";
import { speechText } from "@/lib/post-speech";
import { getActiveSpeech, playPostSpeech, preparePostSpeech, stopSpeech, subscribeSpeech } from "@/lib/speech-player";
import {
  carouselOrder, carouselPacePatch, carouselStepSeconds, carouselTickDue, centerCarouselPost, countCarouselRound, pruneCarousel, reconcileCarousel, sameCarousel, tickCarousel,
  type CarouselPace, type CarouselState, type NumberedPost, type Post, type Session,
} from "@/lib/safeboard";

type MaybeSession = Session | null | undefined;
const stored = (s: Session): CarouselState => ({ order: s.carousel_order, seen: s.carousel_seen });
/** The round counter after `leaving` has moved on from the centre. */
const roundPatch = (s: Session, leaving: string | undefined, next: CarouselState): Partial<Session> => {
  if (leaving === undefined || next.order[0] === leaving) return {};
  const round = countCarouselRound({ rounds: s.carousel_rounds, passed: s.carousel_round_seen }, leaving, next.order);
  return { carousel_rounds: round.rounds, carousel_round_seen: round.passed };
};

/** Saves a carousel change. With `guard`, it only lands if no other screen moved the carousel first. */
async function saveCarousel(qc: QueryClient, code: string, s: Session, patch: Partial<Session>, guard: boolean): Promise<boolean> {
  const base = supabase.from("sessions").update({ ...patch, carousel_step: s.carousel_step + 1 }).eq("id", s.id);
  const { data, error } = await (guard ? base.eq("carousel_step", s.carousel_step) : base).select().maybeSingle();
  if (error || !data) { void qc.invalidateQueries({ queryKey: ["session", code] }); return false; }
  qc.setQueryData(["session", code], data as Session);
  return true;
}

/** The trainer's commands, the same from Regia and from the projector. */
export function useCarouselControls(code: string, session: MaybeSession, approvedIds: readonly string[]) {
  const qc = useQueryClient();
  const run = async (patch: (s: Session) => Partial<Session>) => {
    if (!session) return;
    if (!(await saveCarousel(qc, code, session, patch(session), false))) toast.error("Carosello: comando non salvato");
  };
  return {
    setPace: (pace: CarouselPace) =>
      run((s) => ({ ...carouselPacePatch(pace), ...(pace && !s.carousel_seconds ? { carousel_tick_at: new Date().toISOString() } : {}) })),
    setAutoRead: (on: boolean) => run(() => ({ carousel_auto_read: on })),
    center: (postId: string) =>
      run((s) => {
        const before = reconcileCarousel(stored(s), approvedIds);
        const next = centerCarouselPost(before, postId);
        return { carousel_order: next.order, carousel_seen: next.seen, carousel_tick_at: new Date().toISOString(), ...roundPatch(s, before.order[0], next) };
      }),
  };
}

/** True for one page at a time among those asking for the same name in this browser. */
export function useLeader(name: string, enabled: boolean): boolean {
  const [leader, setLeader] = useState(false);
  useEffect(() => {
    if (!enabled) return;
    if (typeof navigator === "undefined" || !navigator.locks) { setLeader(true); return () => setLeader(false); }
    const abort = new AbortController();
    let release = () => {};
    navigator.locks.request(name, { signal: abort.signal }, () => new Promise<void>((resolve) => { release = resolve; setLeader(true); })).catch(() => {});
    return () => { abort.abort(); release(); setLeader(false); };
  }, [name, enabled]);
  return leader;
}

/**
 * Moves the carousel. Runs on the trainer's screens only (students and public projectors just follow the session row).
 * Regia is `primary` and steps on time, or when it has finished reading aloud (`hold`); projectors are backups that
 * step a little later, so the board keeps turning even if the Regia tab is asleep.
 */
export function useCarouselDriver(code: string, session: MaybeSession, approved: readonly Post[], opts: { enabled: boolean; primary: boolean; hold: boolean }) {
  const qc = useQueryClient();
  const now = useNow(opts.enabled, 500);
  const busy = useRef(false);
  const failed = useRef<{ step: number; until: number } | null>(null);
  const posts = useRef(approved);
  posts.current = approved;
  const { enabled, primary, hold } = opts;

  useEffect(() => {
    const s = session;
    if (!enabled || !s || busy.current) return;
    if (failed.current && failed.current.step === s.carousel_step && Date.now() < failed.current.until) return;
    const current = stored(s);
    const published = posts.current.map((p) => p.id);
    let next: CarouselState;
    let stamp: boolean;
    let leaving: string | undefined;
    const empty = pruneCarousel(current, published).order.length === 0;
    if (!s.carousel_seconds || empty) {
      // Blocked, or nothing on the board yet: new posts take their place at once.
      next = reconcileCarousel(current, published);
      stamp = empty;
    } else {
      if (s.featured_post_id) return; // a post is zoomed full screen: the carousel waits
      const late = primary ? (hold ? 45_000 : 0) : s.carousel_auto_read ? 60_000 : 1_500;
      leaving = pruneCarousel(current, published).order[0];
      // On "Auto" the centre post-it stays for its own reading time.
      const seconds = carouselStepSeconds(s, posts.current.find((p) => p.id === leaving));
      if (!carouselTickDue(s, Date.now(), late, seconds)) return;
      next = tickCarousel(current, published);
      stamp = true;
    }
    if (sameCarousel(next, current)) return;
    busy.current = true;
    void saveCarousel(qc, code, s, { carousel_order: next.order, carousel_seen: next.seen, ...(stamp ? { carousel_tick_at: new Date().toISOString() } : {}), ...roundPatch(s, leaving, next) }, true)
      .then((ok) => { failed.current = ok ? null : { step: s.carousel_step, until: Date.now() + 3000 }; })
      .finally(() => { busy.current = false; });
  }, [now, session, enabled, primary, hold, qc, code]);
}

const READER_ID = "carousel-auto-reader";

/**
 * "Leggi automatico": reads the post that reaches the centre and prepares the next one in advance.
 * Returns true while the carousel should wait for a voice to finish. Only one Regia page reads (`active`).
 */
export function useCarouselReader(session: MaybeSession, approved: readonly NumberedPost[], active: boolean): boolean {
  const [reading, setReading] = useState(false);
  const speaking = useSyncExternalStore(subscribeSpeech, getActiveSpeech, () => null);
  const on = active && !!session?.carousel_auto_read;
  const ids = approved.map((p) => p.id);
  const order = session ? carouselOrder(session, ids) : [];
  const center = on ? approved.find((p) => p.id === order[0]) : undefined;
  const nextId = on && session?.carousel_seconds ? tickCarousel(stored(session), ids).order[0] : undefined;
  const upcoming = nextId && nextId !== center?.id ? approved.find((p) => p.id === nextId) : undefined;
  const posts = useRef({ center, upcoming });
  posts.current = { center, upcoming };

  const centerKey = center ? `${center.id}|${session?.carousel_tick_at ?? ""}|${speechText(center)}` : null;
  useEffect(() => {
    const post = posts.current.center;
    if (!centerKey || !post) return;
    let cancelled = false;
    let pause: ReturnType<typeof setTimeout> | undefined;
    setReading(true);
    void playPostSpeech(READER_ID, post, { quiet: true }).then((outcome) => {
      if (cancelled) return;
      if (outcome === "blocked") toast.info("Lettura automatica: clicca un punto qualsiasi della Regia per attivare l’audio.", { id: "auto-read-blocked" });
      // A short breath after the voice ends, before the next post-it comes in.
      pause = setTimeout(() => setReading(false), outcome === "ended" ? 1500 : 0);
    });
    return () => {
      cancelled = true;
      clearTimeout(pause);
      if (getActiveSpeech() === READER_ID) stopSpeech();
      setReading(false);
    };
  }, [centerKey]);

  const upcomingKey = upcoming ? `${upcoming.id}|${speechText(upcoming)}` : null;
  useEffect(() => {
    const post = posts.current.upcoming;
    if (upcomingKey && post) preparePostSpeech(post);
  }, [upcomingKey]);

  return on && (reading || speaking !== null);
}
