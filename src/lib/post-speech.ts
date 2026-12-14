import type { Post } from "./safeboard";

export function speechText(post: Pick<Post, "title" | "subtitle" | "description">) {
  return [post.title, post.subtitle, post.description].map((part) => part.trim().replace(/[.!?]+$/, "")).join(". ") + ".";
}

// Public projectors can replay approved audio, but only the owner can spend credits.
export function speechAccess(owner: boolean, approved: boolean, visible: boolean, state: string | null) {
  if (!owner && (!approved || !visible)) return "denied";
  if (state === "ready") return "replay";
  if (!owner) return "standard";
  if (state === "generating") return "pending";
  if (state === "failed") return "standard";
  return "generate";
}
