import { toast } from "sonner";
import type { Post } from "./safeboard";
import { italianVoices } from "./speech-voices";
import { speechText } from "./post-speech";
import { supabase } from "@/integrations/supabase/client";

type Readable = Pick<Post, "id" | "title" | "subtitle" | "description">;
/** ended: read to the end · stopped: interrupted or replaced · failed: no voice · blocked: the browser wants a click first */
export type SpeechOutcome = "ended" | "stopped" | "failed" | "blocked";

// One active reader per page, shared by every Leggi button and the automatic carousel reading.
let active: string | null = null;
let playback = 0;
let audioPlayer: HTMLAudioElement | null = null;
let fallbackNoticed = false;
const listeners = new Set<() => void>();

function stopAudio() {
  if (audioPlayer) {
    audioPlayer.pause();
    audioPlayer.removeAttribute("src");
    audioPlayer.load();
    audioPlayer = null;
  }
}
function update(id: string | null) {
  active = id;
  [...listeners].forEach((listener) => listener());
}
export function subscribeSpeech(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}
export function getActiveSpeech() { return active; }
export function stopSpeech() {
  ++playback;
  update(null);
  stopAudio();
  window.speechSynthesis?.cancel();
}

async function requestSpeech(postId: string): Promise<string | "pending" | null> {
  const { data: { session } } = await supabase.auth.getSession();
  const response = await fetch("/api/post-speech", {
    method: "POST", headers: { "Content-Type": "application/json", ...(session ? { Authorization: `Bearer ${session.access_token}` } : {}) },
    body: JSON.stringify({ postId }),
  });
  const result: unknown = await response.json();
  if (!result || typeof result !== "object" || !("mode" in result)) return null;
  if (response.ok && result.mode === "natural" && "url" in result && typeof result.url === "string") return result.url;
  return result.mode === "pending" ? "pending" : null;
}

// Audio prepared ahead of time, so the reading starts the moment a post reaches the centre.
const PREPARED_TTL_MS = 8 * 60_000; // signed links last 10 minutes
const prepared = new Map<string, { at: number; url: Promise<string | null>; audio?: HTMLAudioElement }>();
const preparedKey = (post: Readable) => `${post.id}|${speechText(post)}`;
export function preparePostSpeech(post: Readable) {
  const key = preparedKey(post);
  const now = Date.now();
  for (const [k, entry] of prepared) if (now - entry.at >= PREPARED_TTL_MS) prepared.delete(k);
  if (prepared.has(key)) return;
  const entry: { at: number; url: Promise<string | null>; audio?: HTMLAudioElement } = {
    at: now,
    url: requestSpeech(post.id).then((result) => (result && result !== "pending" ? result : null), () => null).then((url) => {
      if (!url) { if (prepared.get(key) === entry) prepared.delete(key); return null; }
      if (typeof Audio !== "undefined") { const audio = new Audio(); audio.preload = "auto"; audio.src = url; entry.audio = audio; }
      return url;
    }),
  };
  prepared.set(key, entry);
}

const sleep = (ms: number) => new Promise<void>((resolve) => { setTimeout(resolve, ms); });

/**
 * Reads a post aloud: saved AI audio first, browser voice as fallback. Resolves when the reading is over.
 * `quiet` is for the automatic reading: no repeated notices, and it waits for audio that is still being prepared.
 */
export function playPostSpeech(readerId: string, post: Readable, opts: { onRead?: (() => void) | undefined; onLoading?: (loading: boolean) => void; quiet?: boolean } = {}): Promise<SpeechOutcome> {
  const { onRead, onLoading, quiet = false } = opts;
  const synth: SpeechSynthesis | undefined = window.speechSynthesis;
  const text = speechText(post);
  const ticket = ++playback;
  update(null);
  stopAudio();
  synth?.cancel();
  update(readerId);
  onLoading?.(true);
  const isActive = () => active === readerId && playback === ticket;

  return new Promise<SpeechOutcome>((resolve) => {
    let settled = false;
    let off = () => {};
    const finish = (outcome: SpeechOutcome) => {
      if (settled) return;
      settled = true;
      off();
      onLoading?.(false);
      resolve(outcome);
    };
    const end = (outcome: SpeechOutcome) => { const mine = isActive(); finish(outcome); if (mine) update(null); };
    off = subscribeSpeech(() => { if (!isActive()) finish("stopped"); });

    void (async () => {
      let url: string | null = null;
      try {
        const ready = prepared.get(preparedKey(post));
        if (ready && Date.now() - ready.at < PREPARED_TTL_MS) url = await ready.url;
        if (!isActive()) return;
        for (let attempt = 0; !url && attempt < (quiet ? 6 : 1); attempt++) {
          const result = await requestSpeech(post.id);
          if (!isActive()) return;
          if (result !== "pending") { url = result; break; }
          if (!quiet) break;
          await sleep(2000);
          if (!isActive()) return;
        }
      } catch {
        if (!isActive()) return;
      }
      if (url) {
        const audio = new Audio(url);
        audioPlayer = audio;
        let marked = false;
        audio.onplaying = () => {
          if (isActive()) { onLoading?.(false); if (!marked) { marked = true; onRead?.(); } }
        };
        audio.onended = () => { if (isActive()) { stopAudio(); end("ended"); } };
        audio.onerror = () => {
          if (isActive()) { stopAudio(); end("failed"); if (!quiet) toast.error("Audio non riproducibile. Riprova Leggi per riascoltare l’audio salvato."); }
        };
        try { await audio.play(); return; }
        catch (error) {
          if (!isActive()) return;
          audio.onerror = null;
          if (quiet && error instanceof DOMException && error.name === "NotAllowedError") { stopAudio(); end("blocked"); return; }
        }
      }
      if (!isActive()) return;
      onLoading?.(false);
      stopAudio();
      if (!quiet || !fallbackNoticed) toast.info("Voce IA non disponibile: uso la voce del browser.");
      if (quiet) fallbackNoticed = true;
      if (!synth || !("SpeechSynthesisUtterance" in window)) {
        end("failed");
        if (!quiet) toast.error("Lettura non disponibile su questo dispositivo.");
        return;
      }
      const { preferred, standard } = italianVoices(synth.getVoices());
      let attempt = 0;
      let marked = false;
      const speak = (voice: SpeechSynthesisVoice | undefined, fallback: boolean) => {
        const currentAttempt = ++attempt;
        const isCurrent = () => isActive() && attempt === currentAttempt;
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
          end("failed");
          if (!quiet) toast.error("Lettura non disponibile. Controlla le voci e l’audio del dispositivo.");
        };
        utterance.onstart = () => {
          if (isCurrent() && !marked) { marked = true; onRead?.(); }
        };
        utterance.onend = () => { if (isCurrent()) end("ended"); };
        utterance.onerror = (event) => {
          if (!isCurrent()) return;
          if (event.error === "canceled" || event.error === "interrupted") end("stopped");
          else if (quiet && event.error === "not-allowed") end("blocked");
          else fail();
        };
        try { synth.speak(utterance); }
        catch { fail(); }
      };
      speak(preferred, false);
    })();
  });
}
