import { useEffect } from "react";

const TOP = "__top__";

/** The published post-it nearest the top of the screen, or TOP while the page is at its start. */
function currentAnchor(): string | null {
  if (window.scrollY < 40) return TOP;
  for (const el of document.querySelectorAll<HTMLElement>("[data-post-anchor]")) {
    if (el.getBoundingClientRect().bottom > 96) return el.dataset["postAnchor"] ?? null;
  }
  return null;
}

/**
 * Keeps Regia, the projector tab and the LIM window scrolled to the same post-it.
 * They run in the same browser, so BroadcastChannel links them with no network traffic
 * and nobody outside the trainer's computer can move the board.
 */
export function useScrollSync(code: string, enabled: boolean) {
  useEffect(() => {
    if (!enabled || typeof BroadcastChannel === "undefined") return;
    const channel = new BroadcastChannel(`safeboard-scroll-${code}`);
    let last = currentAnchor();
    let quietUntil = 0; // while a remote scroll is animating, follow without echoing it back
    let frame = 0;
    const onScroll = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const anchor = currentAnchor();
        if (!anchor || anchor === last) return;
        last = anchor;
        if (Date.now() >= quietUntil) channel.postMessage(anchor);
      });
    };
    channel.onmessage = (e: MessageEvent<unknown>) => {
      const anchor = e.data;
      if (typeof anchor !== "string" || anchor === currentAnchor()) return;
      quietUntil = Date.now() + 1200;
      if (anchor === TOP) { window.scrollTo({ top: 0, behavior: "smooth" }); return; }
      document.querySelector<HTMLElement>(`[data-post-anchor="${CSS.escape(anchor)}"]`)?.scrollIntoView({ behavior: "smooth", block: "start" });
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => { cancelAnimationFrame(frame); window.removeEventListener("scroll", onScroll); channel.close(); };
  }, [code, enabled]);
}
