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
  discussed: boolean;
};
export type NumberedPost = Post & { publication_number: number };

// Shared ordering keeps the trainer, projector, zoom and report in agreement.
export function numberedApprovedPosts(posts: readonly Post[]): NumberedPost[] {
  return posts.filter((p) => p.status === "approved")
    .sort((a, b) => (a.approved_at ?? "").localeCompare(b.approved_at ?? "") || a.id.localeCompare(b.id))
    .map((post, index) => ({ ...post, publication_number: index + 1 }));
}

export type Session = {
  id: string; code: string; title: string | null; owner_id: string; locked: boolean;
  featured_post_id: string | null; created_at: string;
  timer_ends_at: string | null; timer_remaining_ms: number | null;
  allow_multiple_submissions: boolean; projector_speech_visible: boolean; require_signature: boolean;
  timer_duration_ms: number | null; deleted_at: string | null;
  carousel_seconds: number | null; carousel_order: string[]; carousel_seen: string[];
  carousel_step: number; carousel_tick_at: string | null; carousel_auto_read: boolean;
};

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

// LIM carousel. `order` is a ring of approved post ids: order[0] sits in the centre (B2), the next ones wait
// along the snake (B1, C1, C2, C3, then the queue below) and the last ones have just left it (B3, A3, A2, A1).
// `seen` lists the posts that already passed through the centre: new posts queue ahead of them.
export const CAROUSEL_SECONDS = [15, 20] as const;
export type CarouselSeconds = (typeof CAROUSEL_SECONDS)[number];
export type CarouselState = { order: string[]; seen: string[] };
export type CarouselSlot = "A1" | "A2" | "A3" | "B1" | "B2" | "B3" | "C1" | "C2" | "C3";
const UPCOMING_SLOTS: CarouselSlot[] = ["B1", "C1", "C2", "C3"];
const PAST_SLOTS: CarouselSlot[] = ["B3", "A3", "A2", "A1"];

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
 * Places the ring on the 3×3 board (snake C3→C2→C1→B1→B2→B3→A3→A2→A1) and returns the posts waiting below.
 * Only posts that already passed through the centre sit on the way out (B3…A1): a post not yet read always comes in from C3.
 */
export function carouselLayout(order: readonly string[], seen: readonly string[]): { slots: Partial<Record<CarouselSlot, string>>; queue: string[] } {
  const slots: Partial<Record<CarouselSlot, string>> = {};
  const n = order.length;
  const center = order[0];
  if (center === undefined) return { slots, queue: [] };
  slots.B2 = center;
  const seenSet = new Set(seen);
  let passed = 0;
  while (passed < n - 1 && seenSet.has(order[n - 1 - passed] ?? "")) passed++;
  const past = Math.min(PAST_SLOTS.length, passed, Math.floor((n - 1) / 2));
  const upcoming = Math.min(UPCOMING_SLOTS.length, n - 1 - past);
  UPCOMING_SLOTS.slice(0, upcoming).forEach((slot, i) => { const id = order[1 + i]; if (id !== undefined) slots[slot] = id; });
  PAST_SLOTS.slice(0, past).forEach((slot, i) => { const id = order[n - 1 - i]; if (id !== undefined) slots[slot] = id; });
  return { slots, queue: order.slice(1 + upcoming, n - past) };
}

/** True when the centre post has had its time. `lateMs` lets a screen wait (reading aloud, or acting only as backup). */
export function carouselTickDue(s: { carousel_seconds: number | null; carousel_tick_at: string | null }, now: number, lateMs = 0): boolean {
  if (!s.carousel_seconds) return false;
  if (!s.carousel_tick_at) return true;
  return now >= new Date(s.carousel_tick_at).getTime() + s.carousel_seconds * 1000 + lateMs;
}
