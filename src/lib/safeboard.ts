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
};
export type Session = {
  id: string; code: string; title: string | null; owner_id: string; locked: boolean;
  featured_post_id: string | null; created_at: string;
};
