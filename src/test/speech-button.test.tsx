import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { SpeechButton } from "@/components/SpeechButton";
import { italianVoices } from "@/lib/speech-voices";

vi.mock("@/integrations/supabase/client", () => ({ supabase: { auth: { getSession: vi.fn(async () => ({ data: { session: null } })) } } }));
const post = { id: "00000000-0000-4000-8000-000000000001", title: "Sicurezza", subtitle: "In aula", description: "Leggiamo il contributo." };
let spoken: SpeechSynthesisUtterance[];
let players: FakeAudio[];
class FakeAudio {
  onplaying: (() => void) | null = null;
  onended: (() => void) | null = null;
  onerror: (() => void) | null = null;
  play = vi.fn(async () => {});
  pause = vi.fn();
  load = vi.fn();
  removeAttribute = vi.fn();
  constructor(public src: string) { players.push(this); }
}
const cancel = vi.fn();
const voice = (name: string, lang = "it-IT", localService = true): SpeechSynthesisVoice => ({ name, lang, localService, default: false, voiceURI: name });
beforeEach(() => {
  spoken = []; players = []; cancel.mockClear();
  vi.stubGlobal("Audio", FakeAudio);
  vi.stubGlobal("fetch", vi.fn(async () => Response.json({ mode: "standard" })));
  vi.stubGlobal("SpeechSynthesisUtterance", class { constructor(public text: string) {} lang = ""; });
  vi.stubGlobal("speechSynthesis", { cancel, getVoices: () => [], speak: (u: SpeechSynthesisUtterance) => spoken.push(u) });
});
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

const click = () => fireEvent.click(screen.getByRole("button", { name: "Leggi post-it: Sicurezza" }));
describe("Lettura dei post-it", () => {
  it("prefers Italian natural/online voices and keeps standard fallback", () => {
    const standard = voice("Standard"); const natural = voice("Italiano Natural", "it-IT", false);
    expect(italianVoices([voice("English Natural", "en-US"), standard, natural]).preferred).toBe(natural);
    expect(italianVoices([standard, voice("Google italiano")]).preferred?.name).toBe("Google italiano");
    expect(italianVoices([standard]).preferred).toBe(standard);
    expect(italianVoices([]).preferred).toBeUndefined();
  });
  it("requests only post ID, plays saved audio and marks only on actual playback", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => Response.json({ mode: "natural", url: "https://audio.example/note.mp3" })));
    const onRead = vi.fn(); render(<SpeechButton post={post} onRead={onRead} />); click();
    expect(screen.getByText("Preparo voce…")).toBeVisible();
    await waitFor(() => expect(players).toHaveLength(1));
    expect(fetch).toHaveBeenCalledWith("/api/post-speech", expect.objectContaining({ body: JSON.stringify({ postId: post.id }) }));
    expect(onRead).not.toHaveBeenCalled();
    act(() => players[0]?.onplaying?.()); act(() => players[0]?.onplaying?.());
    expect(onRead).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole("button", { name: "Interrompi lettura: Sicurezza" }));
    expect(players[0]?.pause).toHaveBeenCalled();
    act(() => players[0]?.onplaying?.()); expect(onRead).toHaveBeenCalledTimes(1);
  });
  it("falls back to browser Italian voice when AI is unavailable", async () => {
    const onRead = vi.fn(); render(<SpeechButton post={post} onRead={onRead} />); click();
    await waitFor(() => expect(spoken).toHaveLength(1));
    expect(spoken[0]?.text).toBe("Sicurezza. In aula. Leggiamo il contributo.");
    expect(spoken[0]?.lang).toBe("it-IT"); expect(onRead).not.toHaveBeenCalled();
    act(() => spoken[0]?.onstart?.({} as SpeechSynthesisEvent)); expect(onRead).toHaveBeenCalledTimes(1);
  });
  it("retries a failed natural browser voice once with standard", async () => {
    const standard = voice("Standard"); const natural = voice("Natural", "it-IT", false);
    vi.stubGlobal("speechSynthesis", { cancel, getVoices: () => [standard, natural], speak: (u: SpeechSynthesisUtterance) => spoken.push(u) });
    render(<SpeechButton post={post} />); click(); await waitFor(() => expect(spoken).toHaveLength(1));
    expect(spoken[0]?.voice).toBe(natural);
    act(() => spoken[0]?.onerror?.({ error: "network" } as SpeechSynthesisErrorEvent)); expect(spoken[1]?.voice).toBe(standard);
    act(() => spoken[1]?.onerror?.({ error: "synthesis-failed" } as SpeechSynthesisErrorEvent)); expect(spoken).toHaveLength(2);
  });
  it("stopping during preparation ignores the late result without marking the post", async () => {
    let resolve: (r: Response) => void = () => {};
    vi.stubGlobal("fetch", vi.fn(() => new Promise<Response>((r) => { resolve = r; })));
    const onRead = vi.fn(); render(<SpeechButton post={post} onRead={onRead} />); click();
    await waitFor(() => expect(fetch).toHaveBeenCalledTimes(1));
    fireEvent.click(screen.getByRole("button", { name: "Interrompi lettura: Sicurezza" }));
    await act(async () => resolve(Response.json({ mode: "natural", url: "https://audio.example/note.mp3" })));
    expect(players).toHaveLength(0); expect(onRead).not.toHaveBeenCalled();
  });
  it("switching notes stops the previous audio and ignores late events", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => Response.json({ mode: "natural", url: "https://audio.example/note.mp3" })));
    render(<><SpeechButton post={post} /><SpeechButton post={{ ...post, title: "Altro" }} /></>); click();
    await waitFor(() => expect(players).toHaveLength(1));
    fireEvent.click(screen.getByRole("button", { name: "Leggi post-it: Altro" }));
    await waitFor(() => expect(players).toHaveLength(2));
    expect(players[0]?.pause).toHaveBeenCalled();
    act(() => players[0]?.onended?.());
    expect(screen.getByRole("button", { name: "Interrompi lettura: Altro" })).toHaveAttribute("aria-pressed", "true");
  });
  it("changing content or unmounting stops audio", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => Response.json({ mode: "natural", url: "https://audio.example/note.mp3" })));
    const view = render(<SpeechButton post={post} />); click(); await waitFor(() => expect(players).toHaveLength(1));
    view.rerender(<SpeechButton post={{ ...post, description: "Corretto" }} />); expect(players[0]?.pause).toHaveBeenCalled();
    click(); await waitFor(() => expect(players).toHaveLength(2)); view.unmount(); expect(players[1]?.pause).toHaveBeenCalled();
  });
  it("supports natural audio even when browser speech is missing", async () => {
    Reflect.deleteProperty(window, "speechSynthesis");
    vi.stubGlobal("fetch", vi.fn(async () => Response.json({ mode: "natural", url: "https://audio.example/note.mp3" })));
    render(<SpeechButton post={post} />); click(); await waitFor(() => expect(players).toHaveLength(1));
    expect(screen.getByRole("button")).not.toBeDisabled();
  });
});
