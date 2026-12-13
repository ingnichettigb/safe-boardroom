import { useEffect, useId, useState, useSyncExternalStore } from "react";
import { Square, Volume2 } from "lucide-react";
import { toast } from "sonner";
import type { Post } from "@/lib/safeboard";
import { italianVoices } from "@/lib/speech-voices";

// One active reader per screen, shared by cards and the featured overlay.
let active: string | null = null;
let playback = 0;
const listeners = new Set<() => void>();
function update(id: string | null) {
  active = id;
  listeners.forEach((listener) => listener());
}
function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

export function SpeechButton({ post, onRead }: { post: Pick<Post, "title" | "subtitle" | "description">; onRead?: () => void }) {
  const id = useId();
  const current = useSyncExternalStore(subscribe, () => active, () => null);
  const [supported, setSupported] = useState<boolean | null>(null);
  const reading = current === id;
  const text = `${post.title}. ${post.subtitle}. ${post.description}`;

  useEffect(() => {
    setSupported("speechSynthesis" in window && "SpeechSynthesisUtterance" in window);
    return () => {
      if (active === id) {
        update(null);
        window.speechSynthesis?.cancel();
      }
    };
  }, [id, text]);

  const toggle = () => {
    const synth = window.speechSynthesis;
    if (!supported || !synth) return;
    const wasReading = active === id;
    const ticket = ++playback;
    update(null);
    synth.cancel();
    if (wasReading) return;
    const { preferred, standard } = italianVoices(synth.getVoices());
    let attempt = 0;
    let marked = false;
    const speak = (voice: SpeechSynthesisVoice | undefined, fallback: boolean) => {
      const currentAttempt = ++attempt;
      const isCurrent = () => active === id && playback === ticket && attempt === currentAttempt;
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = "it-IT";
      if (voice) utterance.voice = voice;
      const fail = () => {
        if (!isCurrent()) return;
        if (!fallback && preferred && preferred !== standard) {
          // Invalidate callbacks before canceling the failed online voice.
          ++attempt;
          synth.cancel();
          speak(standard, true);
          return;
        }
        update(null);
        toast.error("Lettura non disponibile. Controlla le voci e l’audio del dispositivo.");
      };
      utterance.onstart = () => {
        if (isCurrent() && !marked) { marked = true; onRead?.(); }
      };
      utterance.onend = () => { if (isCurrent()) update(null); };
      utterance.onerror = (event) => {
        if (!isCurrent()) return;
        if (event.error === "canceled" || event.error === "interrupted") update(null);
        else fail();
      };
      try { synth.speak(utterance); }
      catch { fail(); }
    };
    update(id);
    speak(preferred, false);
  };

  return (
    <button type="button" disabled={supported !== true} aria-pressed={reading}
      aria-label={`${reading ? "Interrompi lettura" : "Leggi post-it"}: ${post.title}`}
      title={supported === false ? "Lettura vocale non supportata dal browser" : undefined}
      onClick={(event) => { event.stopPropagation(); toggle(); }}
      className="inline-flex min-h-10 shrink-0 items-center justify-center gap-2 rounded-lg border border-current/20 bg-paper px-3 py-2 text-sm font-semibold text-note-ink shadow-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:opacity-50">
      {reading ? <Square className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
      {supported === false ? "Voce non disponibile" : reading ? "Interrompi" : "Leggi"}
    </button>
  );
}