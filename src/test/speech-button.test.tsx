import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { SpeechButton } from "@/components/SpeechButton";

const post = { title: "Sicurezza", subtitle: "In aula", description: "Leggiamo il contributo." };
let spoken: SpeechSynthesisUtterance[];
const cancel = vi.fn();
beforeEach(() => {
  spoken = [];
  cancel.mockClear();
  vi.stubGlobal("SpeechSynthesisUtterance", class {
    constructor(public text: string) {}
    lang = "";
    onend: (() => void) | null = null;
    onerror: (() => void) | null = null;
  });
  vi.stubGlobal("speechSynthesis", {
    cancel, getVoices: () => [], speak: (u: SpeechSynthesisUtterance) => spoken.push(u),
  });
});
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

describe("Lettura dei post-it", () => {
  it("marks a post only when speech actually starts, not when interrupted", () => {
    const onRead = vi.fn();
    render(<SpeechButton post={post} onRead={onRead} />);
    fireEvent.click(screen.getByRole("button"));
    expect(onRead).not.toHaveBeenCalled();
    act(() => spoken[0]?.onstart?.({} as SpeechSynthesisEvent));
    expect(onRead).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole("button"));
    act(() => spoken[0]?.onstart?.({} as SpeechSynthesisEvent));
    expect(onRead).toHaveBeenCalledTimes(1);
  });

  it("legge titolo, sottotitolo e descrizione in italiano e si interrompe al secondo clic", () => {
    render(<SpeechButton post={post} />);
    fireEvent.click(screen.getByRole("button", { name: "Leggi post-it: Sicurezza" }));
    expect(spoken[0]?.text).toBe("Sicurezza. In aula. Leggiamo il contributo.");
    expect(spoken[0]?.lang).toBe("it-IT");
    fireEvent.click(screen.getByRole("button", { name: "Interrompi lettura: Sicurezza" }));
    expect(cancel).toHaveBeenCalledTimes(2);
    expect(screen.getByRole("button")).toHaveAttribute("aria-pressed", "false");
  });

  it("passare a un altro post-it interrompe la lettura precedente", () => {
    render(<><SpeechButton post={post} /><SpeechButton post={{ ...post, title: "Altro" }} /></>);
    fireEvent.click(screen.getByRole("button", { name: "Leggi post-it: Sicurezza" }));
    fireEvent.click(screen.getByRole("button", { name: "Leggi post-it: Altro" }));
    expect(cancel).toHaveBeenCalledTimes(2);
    expect(screen.getByRole("button", { name: "Leggi post-it: Sicurezza" })).toHaveAttribute("aria-pressed", "false");
    expect(screen.getByRole("button", { name: "Interrompi lettura: Altro" })).toHaveAttribute("aria-pressed", "true");
  });

  it("ignora gli eventi tardivi di una lettura interrotta", () => {
    render(<SpeechButton post={post} />);
    fireEvent.click(screen.getByRole("button"));
    const old = spoken[0];
    fireEvent.click(screen.getByRole("button"));
    fireEvent.click(screen.getByRole("button"));
    act(() => old?.onend?.({} as SpeechSynthesisEvent));
    expect(screen.getByRole("button")).toHaveAttribute("aria-pressed", "true");
    act(() => spoken[1]?.onend?.({} as SpeechSynthesisEvent));
    expect(screen.getByRole("button")).toHaveAttribute("aria-pressed", "false");
  });

  it("interrompe quando la scheda sparisce o il contenuto cambia", () => {
    const view = render(<SpeechButton post={post} />);
    fireEvent.click(screen.getByRole("button"));
    view.rerender(<SpeechButton post={{ ...post, description: "Testo corretto" }} />);
    expect(cancel).toHaveBeenCalledTimes(2);
    fireEvent.click(screen.getByRole("button"));
    view.unmount();
    expect(cancel).toHaveBeenCalledTimes(4);
  });

  it("se non supportata, mantiene visibile il comando disabilitato", () => {
    Reflect.deleteProperty(window, "speechSynthesis");
    render(<SpeechButton post={post} />);
    expect(screen.getByRole("button")).toBeDisabled();
    expect(screen.getByText("Voce non disponibile")).toBeVisible();
  });
});