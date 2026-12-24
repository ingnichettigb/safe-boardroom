/**
 * File:        safeboard.ts
 * Percorso:    src/lib/safeboard.ts
 * Ultima mod.: 24/12/2026 (aggiunta Session.planned_rooms)
 * Scopo:       Tipi e funzioni di base condivise.
 */
export const TITLE_MAX = 50;
export const SUBTITLE_MAX = 80;
export const WORDS_MAX = 45;
export const WORDS_GOOD_MIN = 25;

export type NoteColor = "yellow" | "blue" | "mint" | "pink";
export const NOTE_COLORS: { id: NoteColor; label: string; bg: string; border: string }[] = [
  { id: "yellow", label: "Giallo", bg: "bg-note-yellow", border: "border-note-yellow" },
  { id: "blue", label: "Azzurro", bg: "bg-note-blue", border: "border-note-blue" },
  { id: "mint", label: "Verde menta", bg: "bg-note-mint", border: "border-note-mint" },
  { id: "pink", label: "Rosa chiaro", bg: "bg-note-pink", border: "border-note-pink" },
];
export function noteColor(c: string) {
  return NOTE_COLORS.find((n) => n.id === c) ?? NOTE_COLORS[0]!;
}

export function countWords(text: string): number {
  const t = text.trim();
  return t ? t.split(/\s+/).length : 0;
}

export function wordCountState(n: number): "empty" | "short" | "good" | "over" {
  if (n === 0) return "empty";
  if (n > WORDS_MAX) return "over";
  if (n >= WORDS_GOOD_MIN) return "good";
  return "short";
}

// No 0/O/1/I to avoid misreading codes on a projector.
const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
export function generateSessionCode(rand: () => number = Math.random): string {
  let out = "";
  for (let i = 0; i < 6; i++) out += ALPHABET[Math.floor(rand() * ALPHABET.length)];
  return out;
}

export function isValidSubmission(v: { title: string; subtitle: string; description: string }) {
  const w = countWords(v.description);
  return (
    v.title.trim().length > 0 && v.title.length <= TITLE_MAX &&
    v.subtitle.trim().length > 0 && v.subtitle.length <= SUBTITLE_MAX &&
    w > 0 && w <= WORDS_MAX
  );
}

export type Post = {
  id: string; session_id: string; title: string; subtitle: string; description: string;
  color: string; status: string; created_at: string; approved_at: string | null;
  discussed: boolean; read_seconds: number | null;
};
export type NumberedPost = Post & { publication_number: number };

// Shared ordering keeps the trainer, projector, zoom and report in agreement.
export function numberedApprovedPosts(posts: readonly Post[]): NumberedPost[] {
  return posts.filter((p) => p.status === "approved")
    .sort((a, b) => (a.approved_at ?? "").localeCompare(b.approved_at ?? "") || a.id.localeCompare(b.id))
    .map((post, index) => ({ ...post, publication_number: index + 1 }));
}

export type Session = {
  id: string; code: string; title: string | null; class_name: string | null; course_code: string | null; school_year?: string | null; course_kind?: string | null; sitting?: number; first_session_id?: string | null; planned_dates?: string[] | null; planned_times?: string[] | null; planned_rooms?: string[] | null; held_date?: string | null; owner_id: string; locked: boolean;
  featured_post_id: string | null; created_at: string;
  timer_ends_at: string | null; timer_remaining_ms: number | null;
  allow_multiple_submissions: boolean; projector_speech_visible: boolean; require_signature: boolean;
  timer_duration_ms: number | null; deleted_at: string | null;
  carousel_seconds: number | null; carousel_order: string[]; carousel_seen: string[];
  carousel_step: number; carousel_tick_at: string | null; carousel_auto_read: boolean;
  carousel_auto_time: boolean; carousel_rounds: number; carousel_round_seen: string[];
};

export const CLASS_MAX = 30;
export const COURSE_CODE_MAX = 40;

/** Classe e codice corso della sessione: obbligatori. Il "#" non è ammesso nel codice corso perché nel registro separa i due codici. */
export function cleanClassCourse(classe: string, codiceCorso: string): { class_name: string; course_code: string } | null {
  const class_name = classe.replace(/\s+/g, " ").trim().slice(0, CLASS_MAX);
  const course_code = codiceCorso.replace(/#/g, "").replace(/\s+/g, " ").trim().slice(0, COURSE_CODE_MAX);
  if (!class_name || !course_code) return null;
  return { class_name, course_code };
}

/** "4C LI · 25-014" (solo le parti presenti): la riga che identifica la sessione in tutte le schermate. */
export function classCourseLabel(s: { class_name?: string | null; course_code?: string | null }): string {
  return [s.class_name, s.course_code].filter(Boolean).join(" · ");
}

// Common Italian swear words; matched as whole words, ignoring case/accents.
const BANNED = [
  "cazzo", "cazzi", "cazzata", "cazzate", "minchia", "fanculo", "vaffanculo", "affanculo",
  "stronzo", "stronza", "stronzi", "stronzate", "merda", "merde", "coglione", "coglioni", "cogliona",
  "puttana", "puttane", "troia", "troie", "zoccola", "bastardo", "bastarda", "bastardi",
  "figa", "fica", "culo", "frocio", "froci", "ricchione",
  "deficiente", "idiota", "idioti", "cretino", "cretina", "scemo", "scema", "mongoloide", "ritardato",
  "sfigato", "sfigata", "pezzodimerda", "suca", "sucami", "porcodio", "porcamadonna", "diocane",
];
const BANNED_SET = new Set(BANNED);
export function findBannedWords(text: string): string[] {
  const words = text.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").split(/[^a-z0-9]+/);
  return [...new Set(words.filter((w) => BANNED_SET.has(w)))];
}

export function timerRemainingMs(s: { timer_ends_at: string | null; timer_remaining_ms: number | null }, now: number): number | null {
  if (s.timer_ends_at) return Math.max(0, new Date(s.timer_ends_at).getTime() - now);
  return s.timer_remaining_ms;
}
export function formatClock(ms: number): string {
  const total = Math.ceil(ms / 1000);
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, "0")}`;
}

export const SIGNATURE_MAX = 80;
// With "Firma alunno" on, a post-it without surname and name must not be sent.
export function signatureMissing(required: boolean, name: string): boolean {
  return required && name.trim().length === 0;
}

export function canSubmitPost(locked: boolean, allowMultiple: boolean, submissionCount: number): boolean {
  return !locked && (submissionCount === 0 || allowMultiple);
}

// Saved-session file name: code, first 16 characters of the title, then the lesson date as AAMMGGhh.
export function sessionFileName(code: string, title: string | null, date: Date): string {
  const short = (title ?? "").trim().slice(0, 16).trim().replace(/[\\/:*?"<>|.]/g, "").replace(/\s+/g, "-") || "Senza-titolo";
  const two = (n: number) => String(n % 100).padStart(2, "0");
  return `${code}_${short}_${two(date.getFullYear())}${two(date.getMonth() + 1)}${two(date.getDate())}${two(date.getHours())}`;
}

// Zoom is shared by Regia and every projector: picking the featured post again returns to the grid.
export function nextFeaturedPostId(current: string | null, postId: string): string | null {
  return current === postId ? null : postId;
}

// Student timer ring: empties as time runs out, green until less than one minute is left, then red.
export const TIMER_URGENT_MS = 60_000;
export function timerRing(remainingMs: number, durationMs: number | null): { fraction: number; urgent: boolean } {
  const fraction = durationMs && durationMs > 0 ? Math.min(1, Math.max(0, remainingMs / durationMs)) : remainingMs > 0 ? 1 : 0;
  return { fraction, urgent: remainingMs < TIMER_URGENT_MS };
}

// "Cancella sessione" only moves a session to the trash; it leaves the list until restored.
export function partitionSessions<T extends { deleted_at: string | null }>(sessions: readonly T[]): { active: T[]; trashed: T[] } {
  return { active: sessions.filter((s) => !s.deleted_at), trashed: sessions.filter((s) => !!s.deleted_at) };
}

// Reading time of a whole post-it (title, subtitle and description) at a natural pace, plus a margin.
// The student's phone computes it when sending; the carousel on "Auto" keeps the post in the centre that long.
export const READ_WORDS_PER_MINUTE = 130;
export const READ_MARGIN_SECONDS = 3;
export function readingSeconds(p: { title: string; subtitle: string; description: string }): number {
  const words = countWords(`${p.title} ${p.subtitle} ${p.description}`);
  return Math.ceil((words * 60) / READ_WORDS_PER_MINUTE) + READ_MARGIN_SECONDS;
}

// LIM carousel. `order` is a ring of approved post ids: order[0] sits in the centre (A2), the next ones wait
// on the left (A1, B1, then the queue below); the last two leave on the right (A3, B3).
// `seen` lists the posts that already passed through the centre: new posts queue ahead of them.
export const CAROUSEL_SECONDS = [10, 15] as const;
export type CarouselSeconds = (typeof CAROUSEL_SECONDS)[number];
/** What the trainer picks: each post-it's own reading time, a fixed step, or blocked (null). */
export type CarouselPace = "auto" | CarouselSeconds | null;
/** Fallback step while on "Auto", for screens that cannot tell the reading time. */
const CAROUSEL_AUTO_FALLBACK: CarouselSeconds = 15;
export type CarouselState = { order: string[]; seen: string[] };
export type CarouselSlot = "A1" | "A2" | "A3" | "B1" | "B3";
export const CAROUSEL_CENTER: CarouselSlot = "A2";
const UPCOMING_SLOTS: CarouselSlot[] = ["A1", "B1"];
const PAST_SLOTS: CarouselSlot[] = ["A3", "B3"];

type PaceFields = { carousel_seconds: number | null; carousel_auto_time: boolean };
export function carouselPace(s: PaceFields): CarouselPace | number {
  if (!s.carousel_seconds) return null;
  return s.carousel_auto_time ? "auto" : s.carousel_seconds;
}
export function carouselPacePatch(pace: CarouselPace): PaceFields {
  if (pace === null) return { carousel_seconds: null, carousel_auto_time: false };
  return pace === "auto" ? { carousel_seconds: CAROUSEL_AUTO_FALLBACK, carousel_auto_time: true } : { carousel_seconds: pace, carousel_auto_time: false };
}
/** Seconds the centre post-it stays: on "Auto" its own reading time, otherwise the fixed step. Null while blocked. */
export function carouselStepSeconds(s: PaceFields, center: { title: string; subtitle: string; description: string; read_seconds: number | null } | undefined): number | null {
  if (!s.carousel_seconds) return null;
  if (!s.carousel_auto_time || !center) return s.carousel_seconds;
  return center.read_seconds ?? readingSeconds(center);
}

/** Round counter: a round is complete when every post-it on the ring has been through the centre since the last one. */
export type CarouselRound = { rounds: number; passed: string[] };
export function countCarouselRound(round: CarouselRound, leavingId: string, ringIds: readonly string[]): CarouselRound {
  const ring = new Set(ringIds);
  const passed = [...new Set([...round.passed, leavingId])].filter((id) => ring.has(id));
  return ring.size > 0 && passed.length >= ring.size ? { rounds: round.rounds + 1, passed: [] } : { rounds: round.rounds, passed };
}

/** Drops posts that are no longer published. */
export function pruneCarousel(state: CarouselState, approvedIds: readonly string[]): CarouselState {
  const ok = new Set(approvedIds);
  const keep = (ids: readonly string[]) => [...new Set(ids)].filter((id) => ok.has(id));
  return { order: keep(state.order), seen: keep(state.seen) };
}

/** Adds newly published posts, by publication number, ahead of the posts already seen (never in the centre). */
export function reconcileCarousel(state: CarouselState, approvedIds: readonly string[]): CarouselState {
  const { order, seen } = pruneCarousel(state, approvedIds);
  const known = new Set(order);
  const fresh = approvedIds.filter((id) => !known.has(id));
  if (fresh.length === 0) return { order, seen };
  if (order.length === 0) return { order: fresh, seen };
  const seenSet = new Set(seen);
  const firstSeen = order.findIndex((id, i) => i > 0 && seenSet.has(id));
  const at = firstSeen === -1 ? order.length : firstSeen;
  return { order: [...order.slice(0, at), ...fresh, ...order.slice(at)], seen };
}

/** One step: the centre post moves on and joins the seen ones at the back of the queue. */
export function advanceCarousel(state: CarouselState): CarouselState {
  const [center, ...rest] = state.order;
  if (center === undefined) return state;
  return { order: [...rest, center], seen: [...state.seen.filter((id) => id !== center), center] };
}

/** A timed step: rotate first, then let the posts published meanwhile enter as the first in line. */
export function tickCarousel(state: CarouselState, approvedIds: readonly string[]): CarouselState {
  return reconcileCarousel(advanceCarousel(pruneCarousel(state, approvedIds)), approvedIds);
}

/** The trainer picks a post: it jumps to the centre, the previous centre moves on as after a step. */
export function centerCarouselPost(state: CarouselState, postId: string): CarouselState {
  const [center, ...rest] = state.order;
  if (center === undefined || center === postId || !rest.includes(postId)) return state;
  return { order: [postId, ...rest.filter((id) => id !== postId), center], seen: [...state.seen.filter((id) => id !== center), center] };
}

export function sameCarousel(a: CarouselState, b: CarouselState): boolean {
  const same = (x: readonly string[], y: readonly string[]) => x.length === y.length && x.every((id, i) => id === y[i]);
  return same(a.order, b.order) && same(a.seen, b.seen);
}

/** What every screen shows: the saved ring, or plain publication order before the carousel ever ran. */
export function carouselOrder(session: { carousel_order: string[]; carousel_seen: string[] }, approvedIds: readonly string[]): string[] {
  const { order } = pruneCarousel({ order: session.carousel_order, seen: session.carousel_seen }, approvedIds);
  return order.length > 0 ? order : [...approvedIds];
}

/**
 * Places the ring around a full-height centre (B1→A1→A2→A3→B3) and returns the posts waiting below.
 * Only posts already read appear on the right; unread posts wait on the left or in the queue.
 */
export function carouselLayout(order: readonly string[], seen: readonly string[]): { slots: Partial<Record<CarouselSlot, string>>; queue: string[] } {
  const slots: Partial<Record<CarouselSlot, string>> = {};
  const n = order.length;
  const center = order[0];
  if (center === undefined) return { slots, queue: [] };
  slots[CAROUSEL_CENTER] = center;
  const seenSet = new Set(seen);
  let passed = 0;
  while (passed < n - 1 && seenSet.has(order[n - 1 - passed] ?? "")) passed++;
  const past = Math.min(PAST_SLOTS.length, passed, Math.floor((n - 1) / 2));
  const upcoming = Math.min(UPCOMING_SLOTS.length, n - 1 - past);
  UPCOMING_SLOTS.slice(0, upcoming).forEach((slot, i) => { const id = order[1 + i]; if (id !== undefined) slots[slot] = id; });
  PAST_SLOTS.slice(0, past).forEach((slot, i) => { const id = order[n - 1 - i]; if (id !== undefined) slots[slot] = id; });
  return { slots, queue: order.slice(1 + upcoming, n - past) };
}

/**
 * True when the centre post has had its time. `lateMs` lets a screen wait (reading aloud, or acting only as backup);
 * `seconds` replaces the fixed step with the centre post-it's own time (see carouselStepSeconds).
 */
export function carouselTickDue(s: { carousel_seconds: number | null; carousel_tick_at: string | null }, now: number, lateMs = 0, seconds: number | null = s.carousel_seconds): boolean {
  if (!s.carousel_seconds || !seconds) return false;
  if (!s.carousel_tick_at) return true;
  return now >= new Date(s.carousel_tick_at).getTime() + seconds * 1000 + lateMs;
}
