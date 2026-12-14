import { describe, expect, it } from "vitest";
import { speechAccess, speechText } from "@/lib/post-speech";

describe("Speech access and replay", () => {
  it("only the owner can generate audio and spend credits", () => {
    expect(speechAccess(true, false, false, null)).toBe("generate");
    expect(speechAccess(false, true, true, null)).toBe("standard");
  });
  it("never exposes pending audio to public projectors", () => {
    expect(speechAccess(false, false, true, "ready")).toBe("denied");
  });
  it("respects hidden projector speech", () => {
    expect(speechAccess(false, true, false, "ready")).toBe("denied");
  });
  it("replays already generated approved audio without another call", () => {
    expect(speechAccess(false, true, true, "ready")).toBe("replay");
    expect(speechAccess(true, true, true, "ready")).toBe("replay");
  });
  it("does not regenerate concurrent or failed calls", () => {
    expect(speechAccess(true, true, true, "generating")).toBe("pending");
    expect(speechAccess(true, true, true, "failed")).toBe("standard");
  });
  it("reads the three fields with sentence pauses and no repeated punctuation", () => {
    expect(speechText({ title: "Titolo.", subtitle: "Sottotitolo!", description: "Descrizione." })).toBe("Titolo. Sottotitolo. Descrizione.");
  });
});
