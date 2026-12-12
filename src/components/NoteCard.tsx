import { noteColor, type Post } from "@/lib/safeboard";

export function NoteCard({ post, size = "md" }: { post: Pick<Post, "title" | "subtitle" | "description" | "color">; size?: "md" | "lg" }) {
  const c = noteColor(post.color);
  const big = size === "lg";
  return (
    <article className={`flex h-full flex-col rounded-2xl border-l-8 ${c.border} bg-card p-5 text-card-foreground shadow-lg ${big ? "p-7" : ""}`}>
      <span className={`mb-3 h-2 w-12 rounded-full ${c.bg}`} />
      <h3 className={`font-display font-bold leading-tight ${big ? "text-3xl" : "text-lg"}`}>{post.title}</h3>
      <p className={`mt-1 font-medium text-muted-foreground ${big ? "text-xl" : "text-sm"}`}>{post.subtitle}</p>
      <p className={`mt-3 leading-relaxed ${big ? "text-lg" : "text-sm"}`}>{post.description}</p>
    </article>
  );
}
