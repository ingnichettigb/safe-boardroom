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
