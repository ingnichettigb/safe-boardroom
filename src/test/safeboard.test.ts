import { describe, expect, it } from "vitest";
import { countWords, wordCountState, generateSessionCode, isValidSubmission } from "@/lib/safeboard";

describe("safeboard rules", () => {
  it("counts words", () => { expect(countWords("  uno due\n tre ")).toBe(3); expect(countWords("")).toBe(0); });
  it("word counter is green between 25 and 45", () => {
    expect(wordCountState(24)).toBe("short");
    expect(wordCountState(25)).toBe("good");
    expect(wordCountState(45)).toBe("good");
    expect(wordCountState(46)).toBe("over");
  });
  it("session code is 6 chars", () => { expect(generateSessionCode()).toMatch(/^[A-Z2-9]{6}$/); });
  it("rejects descriptions over 45 words and over-long titles", () => {
    const ok = { title: "T", subtitle: "S", description: "parola ".repeat(45) };
    expect(isValidSubmission(ok)).toBe(true);
    expect(isValidSubmission({ ...ok, description: "parola ".repeat(46) })).toBe(false);
    expect(isValidSubmission({ ...ok, title: "x".repeat(51) })).toBe(false);
    expect(isValidSubmission({ ...ok, subtitle: "x".repeat(81) })).toBe(false);
  });
});
