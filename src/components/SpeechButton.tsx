import { useEffect, useId, useState, useSyncExternalStore } from "react";
import { Loader2, Square, Volume2 } from "lucide-react";
import { toast } from "sonner";
import type { Post } from "@/lib/safeboard";
import { italianVoices } from "@/lib/speech-voices";
import { speechText } from "@/lib/post-speech";
import { supabase } from "@/integrations/supabase/client";

// One active reader per screen, shared by cards and the featured overlay.
let active: string | null = null;
let playback = 0;
let audioPlayer: HTMLAudioElement | null = null;
function stopAudio() {
  if (audioPlayer) {
    audioPlayer.pause();
    audioPlayer.removeAttribute("src");
    audioPlayer.load();
    audioPlayer = null;
  }
}
const listeners = new Set<() => void>();
function update(id: string | null) {
  active = id;
  listeners.forEach((listener) => listener());
}
function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

export function SpeechButton({ post, onRead }: { post: Pick<Post, "id" | "title" | "subtitle" | "description">; onRead?: () => void }) {
  const id = useId();
  const current = useSyncExternalStore(subscribe, () => active, () => null);
  const [supported, setSupported] = useState<boolean | null>(null);
  const [loading, setLoading] = useState(false);
  const reading = current === id;
  const text = speechText(post);

  useEffect(() => {
    setSupported("Audio" in window || ("speechSynthesis" in window && "SpeechSynthesisUtterance" in window));
    return () => {
      if (active === id) {
        ++playback;
        update(null);
        stopAudio();
        window.speechSynthesis?.cancel();
      }
    };
  }, [id, text]);

  const toggle = async () => {
    const synth = window.speechSynthesis;
    if (!supported) return;
    const wasReading = active === id;
    const ticket = ++playback;
    update(null);
    stopAudio();
    synth?.cancel();
    setLoading(false);
    if (wasReading) return;
    update(id);
    setLoading(true);
    const isActive = () => active === id && playback === ticket;
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!isActive()) return;
      const response = await fetch("/api/post-speech", {
        method: "POST", headers: { "Content-Type": "application/json", ...(session ? { Authorization: `Bearer ${session.access_token}` } : {}) },
        body: JSON.stringify({ postId: post.id }),
      });
      const result: unknown = await response.json();
      if (!isActive()) return;
      if (response.ok && result && typeof result === "object" && "mode" in result && result.mode === "natural" && "url" in result && typeof result.url === "string") {
        const audio = new Audio(result.url);
        audioPlayer = audio;
        let marked = false;
        audio.onplaying = () => {
          if (isActive()) { setLoading(false); if (!marked) { marked = true; onRead?.(); } }
        };
        audio.onended = () => { if (isActive()) { stopAudio(); update(null); } };
        audio.onerror = () => {
          if (isActive()) { stopAudio(); setLoading(false); update(null); toast.error("Audio non riproducibile. Riprova Leggi per riascoltare l’audio salvato."); }
        };
        await audio.play();
        return;
      }
    } catch {
      if (!isActive()) return;
    }
    if (!isActive()) return;
    setLoading(false);
    stopAudio();
    toast.info("Voce IA non disponibile: uso la voce del browser.");
    if (!synth || !("SpeechSynthesisUtterance" in window)) {
      update(null);
      toast.error("Lettura non disponibile su questo dispositivo.");
      return;
    }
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
    speak(preferred, false);
  };

  return (
    <span className="inline-flex shrink-0 flex-col items-center gap-1">
    <button type="button" disabled={supported !== true} aria-pressed={reading} aria-busy={reading && loading}
      aria-label={`${reading ? "Interrompi lettura" : "Leggi post-it"}: ${post.title}`}
      title={supported === false ? "Lettura vocale non supportata dal browser" : undefined}
      onClick={(event) => { event.stopPropagation(); void toggle(); }}
      className="inline-flex min-h-10 shrink-0 items-center justify-center gap-2 rounded-lg border border-current/20 bg-paper px-3 py-2 text-sm font-semibold text-note-ink shadow-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:opacity-50">
      {reading && loading ? <Loader2 className="h-4 w-4 animate-spin" /> : reading ? <Square className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
      {supported === false ? "Voce non disponibile" : reading && loading ? "Preparo voce…" : reading ? "Interrompi" : "Leggi"}
    </button>
    <span className="text-[10px] leading-tight text-current/70">Powered by ElevenLabs</span>
    </span>
  );
}