import { useLayoutEffect, useRef } from "react";
import { carouselLayout, noteColor, type CarouselSlot, type NumberedPost } from "@/lib/safeboard";
import { PostNumber } from "@/components/PostNumber";
import { SpeechButton } from "@/components/SpeechButton";

const SLOTS: CarouselSlot[] = ["A1", "A2", "A3", "B1", "B2", "B3", "C1", "C2", "C3"];
const AREAS = '"A1 A2 A3" "B1 B2 B3" "C1 C2 C3"';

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
 * The LIM board: three rows of three. Post-its travel C3→C2→C1→B1→B2→B3→A3→A2→A1; the one in B2 is larger and is the one to read.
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
    <div ref={root} role="list" aria-label="Carosello dei post-it" className="grid min-h-0 flex-1 grid-cols-[1fr_1.45fr_1fr] grid-rows-[1fr_1.7fr_1fr] gap-4" style={{ gridTemplateAreas: AREAS }}>
      {placed.map(({ slot, post }) => {
        const center = slot === "B2";
        const c = noteColor(post.color);
        const pick = onPick ? {
          role: "button" as const, tabIndex: 0,
          "aria-label": center ? `Post-it ${post.publication_number} al centro: apri a tutto schermo` : `Porta al centro il post-it ${post.publication_number}`,
          onClick: () => onPick(post), onKeyDown: (e: React.KeyboardEvent) => { if (e.key === "Enter") onPick(post); },
        } : {};
        return (
          <div key={post.id} role="listitem" data-slide={post.id} data-slot={slot} data-post-anchor={post.id} style={{ gridArea: slot }} className={`relative min-h-0 min-w-0 animate-in fade-in ${center ? "z-10" : ""}`}>
            {center ? (
              <article {...pick} className={`absolute inset-x-0 top-1/2 flex min-h-full -translate-y-1/2 flex-col rounded-3xl border-t-[12px] ${c.border} ${c.bg} p-6 text-note-ink shadow-2xl ring-4 ring-primary ${onPick ? "cursor-zoom-in focus-visible:outline-4 focus-visible:outline-offset-4 focus-visible:outline-primary" : ""}`}>
                <h3 className="font-display text-[clamp(1.35rem,3.1vh,2.6rem)] font-bold leading-tight">{post.title}</h3>
                <p className="mt-1 text-[clamp(1rem,2.1vh,1.75rem)] font-semibold leading-snug opacity-75">{post.subtitle}</p>
                <p className="mt-3 text-[clamp(1rem,2.2vh,1.85rem)] leading-snug">{post.description}</p>
                <div className="mt-auto flex items-end justify-between gap-3 pt-3">
                  {speechVisible ? <div onClick={(e) => e.stopPropagation()} onKeyDown={(e) => e.stopPropagation()}><SpeechButton post={post} onRead={() => onRead(post)} /></div> : <span />}
                  <PostNumber number={post.publication_number} bare className="text-[clamp(1.25rem,2.6vh,2.25rem)]" />
                </div>
              </article>
            ) : (
              <article {...pick} className={`flex h-full flex-col overflow-hidden rounded-2xl border-t-8 ${c.border} ${c.bg} p-3 text-note-ink opacity-90 shadow-lg ${onPick ? "cursor-pointer focus-visible:outline-4 focus-visible:outline-offset-2 focus-visible:outline-primary" : ""}`}>
                <h3 className="line-clamp-2 shrink-0 font-display text-[clamp(0.95rem,2.1vh,1.6rem)] font-bold leading-tight">{post.title}</h3>
                <p className="mt-0.5 line-clamp-1 shrink-0 text-[clamp(0.8rem,1.6vh,1.2rem)] font-semibold opacity-75">{post.subtitle}</p>
                <p className="mt-1 min-h-0 flex-1 overflow-hidden text-[clamp(0.8rem,1.65vh,1.25rem)] leading-snug [mask-image:linear-gradient(to_bottom,black_55%,transparent)]">{post.description}</p>
                <span className={`absolute bottom-2 right-2 rounded-lg ${c.bg}`}><PostNumber number={post.publication_number} bare className="px-2 py-0.5 text-[clamp(0.85rem,1.7vh,1.3rem)]" /></span>
              </article>
            )}
          </div>
        );
      })}
    </div>
  );
}
