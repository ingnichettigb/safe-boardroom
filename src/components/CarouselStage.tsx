import { useLayoutEffect, useRef } from "react";
import { CAROUSEL_CENTER, carouselLayout, noteColor, type CarouselSlot, type NumberedPost } from "@/lib/safeboard";
import { PostNumber } from "@/components/PostNumber";
import { SpeechButton } from "@/components/SpeechButton";

const SLOTS: CarouselSlot[] = ["A1", "A2", "A3", "B1", "B2", "B3"];
const AREAS = '"A1 A2 A3" "B1 B2 B3"';

/** Slides each post-it from its old place to the new one, so the class sees the snake move. */
function useSlide(signature: string) {
  const root = useRef<HTMLDivElement>(null);
  const places = useRef(new Map<string, { x: number; y: number; w: number; h: number }>());
  useLayoutEffect(() => {
    const el = root.current;
    if (!el) return;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const origin = el.getBoundingClientRect();
    const next = new Map<string, { x: number; y: number; w: number; h: number }>();
    el.querySelectorAll<HTMLElement>("[data-slide]").forEach((node) => {
      const id = node.dataset["slide"];
      if (!id) return;
      const r = node.getBoundingClientRect();
      const now = { x: r.left - origin.left, y: r.top - origin.top, w: r.width, h: r.height };
      next.set(id, now);
      const was = places.current.get(id);
      if (!was || still || !now.w || !now.h || (was.x === now.x && was.y === now.y && was.w === now.w)) return;
      node.animate(
        [{ transformOrigin: "top left", transform: `translate(${was.x - now.x}px, ${was.y - now.y}px) scale(${was.w / now.w}, ${was.h / now.h})` }, { transformOrigin: "top left", transform: "none" }],
        { duration: 900, easing: "cubic-bezier(0.22, 1, 0.36, 1)" },
      );
    });
    places.current = next;
  }, [signature]);
  return root;
}

/**
 * The LIM board: two rows of three, so every post-it is tall enough to read. Post-its travel B3→B2→B1→A1→A2→A3; the one in A2 is larger and is the one to read.
 * `onPick` is set for the trainer only: a click brings a post-it to the centre, a click on the centre opens it full screen.
 */
export function CarouselStage({ order, seen, posts, speechVisible, onRead, onPick }: {
  order: readonly string[]; seen: readonly string[]; posts: ReadonlyMap<string, NumberedPost>; speechVisible: boolean;
  onRead: (post: NumberedPost) => void; onPick: ((post: NumberedPost) => void) | undefined;
}) {
  const { slots } = carouselLayout(order, seen);
  const placed = SLOTS.flatMap((slot) => { const id = slots[slot]; const post = id ? posts.get(id) : undefined; return post ? [{ slot, post }] : []; })
    .sort((a, b) => a.post.id.localeCompare(b.post.id)); // stable DOM order: only the grid area changes
  const root = useSlide(placed.map(({ slot, post }) => `${slot}:${post.id}`).join(","));
  return (
    <div ref={root} role="list" aria-label="Carosello dei post-it" className="grid min-h-0 flex-1 grid-cols-[1fr_1.4fr_1fr] grid-rows-[1.2fr_1fr] gap-5" style={{ gridTemplateAreas: AREAS }}>
      {placed.map(({ slot, post }) => {
        const center = slot === CAROUSEL_CENTER;
        const c = noteColor(post.color);
        const pick = onPick ? {
          role: "button" as const, tabIndex: 0,
          "aria-label": center ? `Post-it ${post.publication_number} al centro: apri a tutto schermo` : `Porta al centro il post-it ${post.publication_number}`,
          onClick: () => onPick(post), onKeyDown: (e: React.KeyboardEvent) => { if (e.key === "Enter") onPick(post); },
        } : {};
        return (
          <div key={post.id} role="listitem" data-slide={post.id} data-slot={slot} data-post-anchor={post.id} style={{ gridArea: slot }} className={`relative min-h-0 min-w-0 animate-in fade-in ${center ? "z-10" : ""}`}>
            {center ? (
              <article {...pick} className={`absolute inset-x-0 top-0 flex min-h-full flex-col rounded-3xl border-t-[12px] ${c.border} ${c.bg} p-6 text-note-ink shadow-2xl ring-4 ring-primary ${onPick ? "cursor-zoom-in focus-visible:outline-4 focus-visible:outline-offset-4 focus-visible:outline-primary" : ""}`}>
                <h3 className="font-display text-[clamp(1.5rem,3.6vh,3rem)] font-bold leading-tight">{post.title}</h3>
                <p className="mt-1 text-[clamp(1.05rem,2.4vh,2rem)] font-semibold leading-snug opacity-75">{post.subtitle}</p>
                <p className="mt-3 text-[clamp(1.1rem,2.6vh,2.15rem)] leading-snug">{post.description}</p>
                <div className="mt-auto flex items-end justify-between gap-3 pt-3">
                  {speechVisible ? <div onClick={(e) => e.stopPropagation()} onKeyDown={(e) => e.stopPropagation()}><SpeechButton post={post} onRead={() => onRead(post)} /></div> : <span />}
                  <PostNumber number={post.publication_number} bare className="text-[clamp(1.25rem,2.6vh,2.25rem)]" />
                </div>
              </article>
            ) : (
              <article {...pick} className={`flex h-full flex-col overflow-hidden rounded-2xl border-t-8 ${c.border} ${c.bg} p-4 text-note-ink shadow-lg ${onPick ? "cursor-pointer focus-visible:outline-4 focus-visible:outline-offset-2 focus-visible:outline-primary" : ""}`}>
                <h3 className="line-clamp-2 shrink-0 font-display text-[clamp(1.1rem,2.7vh,2.1rem)] font-bold leading-tight">{post.title}</h3>
                <p className="mt-1 line-clamp-2 shrink-0 text-[clamp(0.9rem,2vh,1.5rem)] font-semibold leading-snug opacity-75">{post.subtitle}</p>
                <p className="mt-2 min-h-0 flex-1 overflow-hidden text-[clamp(0.95rem,2.15vh,1.65rem)] leading-snug [mask-image:linear-gradient(to_bottom,black_80%,transparent)]">{post.description}</p>
                <span className={`absolute bottom-2 right-2 rounded-lg ${c.bg}`}><PostNumber number={post.publication_number} bare className="px-2 py-0.5 text-[clamp(0.85rem,1.7vh,1.3rem)]" /></span>
              </article>
            )}
          </div>
        );
      })}
    </div>
  );
}
