import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import { usePostCount, usePosts, useSessionByCode, useSessionRealtime } from "@/hooks/use-session-data";
import { carouselLayout, carouselOrder, carouselPace, nextFeaturedPostId, numberedApprovedPosts, formatClock, noteColor, timerRemainingMs, type Post, type NumberedPost, type Session } from "@/lib/safeboard";
import { PostNumber } from "@/components/PostNumber";
import { Logo } from "@/components/Logo";
import { SpeechButton } from "@/components/SpeechButton";
import { useNow } from "@/hooks/use-now";
import { useAuth } from "@/hooks/use-auth";
import { useScrollSync } from "@/hooks/use-scroll-sync";
import { useCarouselControls, useCarouselDriver } from "@/hooks/use-carousel";
import { CarouselStage } from "@/components/CarouselStage";
import { CarouselControl, CarouselRounds } from "@/components/CarouselControl";
import { supabase } from "@/integrations/supabase/client";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

export const Route = createFileRoute("/projector/$code")({
  head: ({ params }) => ({
    meta: [
      { title: `Proiettore ${params.code} — SafeBoard` },
      { name: "description", content: "Bacheca da proiettare in aula." },
      { property: "og:title", content: "SafeBoard — Proiettore" },
      { property: "og:description", content: "Bacheca da proiettare in aula." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: Projector,
});

function Projector() {
  const { code } = Route.useParams();
  const { user } = useAuth();
  const qc = useQueryClient();
  const session = useSessionByCode(code);
  const s = session.data;
  const posts = usePosts(s?.id);
  const count = usePostCount(code);
  useSessionRealtime(code, s?.id);
  const approved = numberedApprovedPosts(posts.data ?? []);
  const ids = approved.map((p) => p.id);
  const isOwner = !!s && user?.id === s.owner_id;
  const running = !!s?.carousel_seconds;
  // While the carousel turns, the LIM stays on the board; scrolling is shared only when it is blocked.
  useScrollSync(code, !!s && !running);
  useEffect(() => { if (running) window.scrollTo({ top: 0, behavior: "smooth" }); }, [running]);
  // The trainer's projector windows keep the carousel turning as a backup to Regia.
  useCarouselDriver(code, s, approved, { enabled: isOwner && posts.isSuccess, primary: false, hold: false });
  const carousel = useCarouselControls(code, s, ids);
  const [origin, setOrigin] = useState("");
  useEffect(() => setOrigin(window.location.origin), []);
  const joinUrl = `${origin}/join/${code}`;

  if (session.isLoading) return <div className="min-h-screen bg-stage"><ProjectorBrand /></div>;
  if (!s) return <div className="grid min-h-screen place-items-center bg-stage text-2xl text-foreground"><ProjectorBrand />Sessione non trovata</div>;

  const featured = approved.find((p) => p.id === s.featured_post_id);
  const markRead = async (post: Post) => {
    if (user?.id !== s.owner_id || post.discussed) return;
    const { error } = await supabase.from("posts").update({ discussed: true }).eq("id", post.id);
    if (error) toast.error("Contrassegno non salvato");
    else qc.invalidateQueries({ queryKey: ["posts", s.id] });
  };

  // The owner drives the zoom from any screen; the shared session row moves Regia and the other projectors.
  const toggleFeature = async (post: Post) => {
    if (!isOwner) return;
    const next = nextFeaturedPostId(s.featured_post_id, post.id);
    const { error } = await supabase.from("sessions").update({ featured_post_id: next }).eq("id", s.id);
    if (error) { toast.error("Zoom non riuscito"); return; }
    qc.invalidateQueries({ queryKey: ["session", code] });
    if (next) void markRead(post);
  };
  const order = carouselOrder(s, ids);
  const pace = carouselPace(s);
  const byId = new Map(approved.map((p) => [p.id, p]));
  const queue = carouselLayout(order, s.carousel_seen).queue.flatMap((id) => { const post = byId.get(id); return post ? [post] : []; });
  // Trainer only: a click brings a post-it to the centre; a click on the centre one opens it full screen.
  const pick = (post: NumberedPost) => {
    if (post.id === order[0]) { void toggleFeature(post); return; }
    void carousel.center(post.id);
    void markRead(post);
  };

  if (approved.length === 0)
    return (
      <>
      <ProjectorBrand />
      <Countdown session={s} />
      <main className="flex min-h-screen flex-col items-center justify-center bg-stage px-6 pb-24 text-center text-foreground">
        {s.title && <h1 className="mb-6 text-4xl font-bold">{s.title}</h1>}
        <p className="mb-8 text-2xl text-muted-foreground">Inquadra il QR code e invia il tuo contributo anonimo</p>
        <div className="rounded-3xl bg-paper p-6 shadow-2xl">{origin && <QRCodeSVG value={joinUrl} size={380} level="M" />}</div>
        <p className="mt-8 font-display text-7xl font-bold tracking-[0.25em]">{code}</p>
        <p className="mt-3 text-xl text-muted-foreground">{origin.replace(/^https?:\/\//, "")}/join/{code}</p>
        {s.locked && <p className="mt-6 rounded-full bg-destructive px-5 py-2 text-lg font-semibold text-destructive-foreground">Invii chiusi</p>}
        <p className="fixed bottom-20 text-lg text-muted-foreground">Messaggi ricevuti in regia: {count.data ?? 0}</p>
      </main>
      </>
    );

  return (
    <main className="min-h-screen bg-stage text-foreground">
      <ProjectorBrand />
      <Countdown session={s} />
      <section className="flex h-screen min-h-[620px] flex-col px-6 pb-20 pt-6">
        <header className={`mb-4 flex shrink-0 items-start justify-between gap-6 ${timerRemainingMs(s, Date.now()) != null ? "pl-52" : ""}`}>
          <div className="min-w-0">
            <h1 className="truncate text-3xl font-bold">{s.title ?? "Bacheca della classe"}</h1>
            <p className="mt-1 text-lg text-muted-foreground">{approved.length} contributi · codice <span className="font-display font-bold tracking-widest text-foreground">{code}</span>{s.locked && " · invii chiusi"}</p>
            <div className="mt-3">
              {isOwner
                ? <CarouselControl compact pace={pace} onChange={(v) => { void carousel.setPace(v); }} />
                : <p className="text-sm text-muted-foreground">{pace === null ? "Carosello fermo" : pace === "auto" ? "Carosello con tempo di lettura automatico" : `Carosello ogni ${pace} secondi`}</p>}
            </div>
          </div>
          <div className="flex shrink-0 items-start gap-4">
            <div className="rounded-2xl bg-paper p-2 text-center shadow-2xl">
              {origin && <QRCodeSVG value={joinUrl} size={112} level="M" />}
              <p className="font-display text-base font-bold tracking-[0.2em] text-note-ink">{code}</p>
            </div>
            <CarouselRounds large rounds={s.carousel_rounds} />
          </div>
        </header>
        <CarouselStage order={order} seen={s.carousel_seen} posts={byId} speechVisible={s.projector_speech_visible} onRead={(p) => { void markRead(p); }} onPick={isOwner ? pick : undefined} />
      </section>
      {queue.length > 0 && (
        <section className="px-6 pb-24">
          <h2 className="mb-4 text-2xl font-bold">In coda <span className="text-muted-foreground">· {queue.length}</span></h2>
          <div className="grid grid-cols-[repeat(auto-fill,minmax(320px,1fr))] gap-6">
            {queue.map((p) => <BoardNote key={p.id} post={p} speechVisible={s.projector_speech_visible} onRead={() => { void markRead(p); }} onZoom={isOwner ? () => pick(p) : undefined} />)}
          </div>
        </section>
      )}
      {featured && (
        <div className={`fixed inset-0 z-50 grid place-items-center bg-stage/90 p-10 backdrop-blur-md animate-in fade-in zoom-in-95 ${isOwner ? "cursor-zoom-out" : ""}`} {...(isOwner ? { role: "button", tabIndex: 0, "aria-label": "Torna alla bacheca", onClick: () => { void toggleFeature(featured); }, onKeyDown: (e: React.KeyboardEvent) => { if (e.key === "Escape" || e.key === "Enter") void toggleFeature(featured); } } : {})}>
          <article className={`w-full max-w-5xl rounded-[2rem] ${noteColor(featured.color).bg} p-16 text-note-ink shadow-2xl`}>
            {s.projector_speech_visible && <div className="mb-6 w-fit" onClick={(e) => e.stopPropagation()} onKeyDown={(e) => e.stopPropagation()}><SpeechButton post={featured} onRead={() => { void markRead(featured); }} /></div>}
            <h2 className="font-display text-7xl font-bold leading-tight">{featured.title}</h2>
            <p className="mt-4 text-4xl font-semibold opacity-80">{featured.subtitle}</p>
            <p className="mt-10 text-4xl leading-snug">{featured.description}</p>
            <PostNumber number={featured.publication_number} large />
          </article>
        </div>
      )}
    </main>
  );
}

function ProjectorBrand() {
  return <div className="fixed bottom-4 left-4 right-4 z-[60] w-fit max-w-[calc(100%-2rem)] rounded-xl bg-stage px-3 py-2 text-foreground"><Logo /></div>;
}

function BoardNote({ post, speechVisible, onRead, onZoom }: { post: NumberedPost; speechVisible: boolean; onRead: () => void; onZoom: (() => void) | undefined }) {
  const c = noteColor(post.color);
  return (
    <article data-post-anchor={post.id} className={`scroll-mt-8 flex flex-col rounded-2xl border-t-[10px] ${c.border} ${c.bg} p-6 text-note-ink shadow-xl animate-in fade-in slide-in-from-bottom-4 ${onZoom ? "cursor-pointer focus-visible:outline-4 focus-visible:outline-offset-4 focus-visible:outline-primary" : ""}`} {...(onZoom ? { role: "button", tabIndex: 0, "aria-label": `Porta al centro il post-it ${post.publication_number}`, onClick: onZoom, onKeyDown: (e: React.KeyboardEvent) => { if (e.key === "Enter") onZoom(); } } : {})}>
      {speechVisible && <div className="mb-4 w-fit" onClick={(e) => e.stopPropagation()} onKeyDown={(e) => e.stopPropagation()}><SpeechButton post={post} onRead={onRead} /></div>}
      <h3 className="font-display text-2xl font-bold leading-tight">{post.title}</h3>
      <p className="mt-1 text-lg font-semibold opacity-75">{post.subtitle}</p>
      <p className="mt-3 text-lg leading-relaxed">{post.description}</p>
      <PostNumber number={post.publication_number} />
    </article>
  );
}

function Countdown({ session }: { session: Session }) {
  const running = !!session.timer_ends_at;
  const now = useNow(running);
  const ms = timerRemainingMs(session, now);
  if (ms == null) return null;
  const done = ms === 0;
  const low = !done && ms <= 30_000;
  return (
    <div className={`fixed left-6 top-6 z-40 rounded-2xl px-5 py-3 font-display text-5xl font-bold tabular-nums shadow-2xl ${done ? "bg-destructive text-destructive-foreground animate-pulse" : low ? "bg-warning text-warning-foreground" : "bg-card text-card-foreground"}`}>
      {done ? "Tempo!" : formatClock(ms)}
      {!running && !done && <span className="ml-2 align-middle text-base font-semibold opacity-70">in pausa</span>}
    </div>
  );
}
