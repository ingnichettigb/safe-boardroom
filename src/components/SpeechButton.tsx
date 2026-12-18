import { useEffect, useId, useState, useSyncExternalStore } from "react";
import { Loader2, Square, Volume2 } from "lucide-react";
import type { Post } from "@/lib/safeboard";
import { speechText } from "@/lib/post-speech";
import { getActiveSpeech, playPostSpeech, stopSpeech, subscribeSpeech } from "@/lib/speech-player";

export function SpeechButton({ post, onRead }: { post: Pick<Post, "id" | "title" | "subtitle" | "description">; onRead?: () => void }) {
  const id = useId();
  const current = useSyncExternalStore(subscribeSpeech, getActiveSpeech, () => null);
  const [supported, setSupported] = useState<boolean | null>(null);
  const [loading, setLoading] = useState(false);
  const reading = current === id;
  const text = speechText(post);

  useEffect(() => {
    setSupported("Audio" in window || ("speechSynthesis" in window && "SpeechSynthesisUtterance" in window));
    return () => { if (getActiveSpeech() === id) stopSpeech(); };
  }, [id, text]);

  const toggle = () => {
    if (!supported) return;
    if (getActiveSpeech() === id) { stopSpeech(); setLoading(false); return; }
    void playPostSpeech(id, post, { onRead, onLoading: setLoading });
  };

  return (
    <span className="inline-flex shrink-0 flex-col items-center gap-1">
    <button type="button" disabled={supported !== true} aria-pressed={reading} aria-busy={reading && loading}
      aria-label={`${reading ? "Interrompi lettura" : "Leggi post-it"}: ${post.title}`}
      title={supported === false ? "Lettura vocale non supportata dal browser" : undefined}
      onClick={(event) => { event.stopPropagation(); toggle(); }}
      className="inline-flex min-h-10 shrink-0 items-center justify-center gap-2 rounded-lg border border-current/20 bg-paper px-3 py-2 text-sm font-semibold text-note-ink shadow-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:opacity-50">
      {reading && loading ? <Loader2 className="h-4 w-4 animate-spin" /> : reading ? <Square className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
      {supported === false ? "Voce non disponibile" : reading && loading ? "Preparo voce…" : reading ? "Interrompi" : "Leggi"}
    </button>
    <span className="text-[10px] leading-tight text-current/70">Powered by ElevenLabs</span>
    </span>
  );
}