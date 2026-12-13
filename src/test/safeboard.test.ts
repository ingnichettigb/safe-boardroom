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

import { findBannedWords, timerRemainingMs, formatClock } from "@/lib/safeboard";
describe("banned words and timer", () => {
  it("flags Italian swear words as whole words only", () => {
    expect(findBannedWords("Che CAZZO di compito")).toEqual(["cazzo"]);
    expect(findBannedWords("Il prof è uno stronzo, merda")).toEqual(["stronzo", "merda"]);
    expect(findBannedWords("Lavoro di gruppo complicato")).toEqual([]);
  });
  it("computes remaining time running and paused", () => {
    expect(timerRemainingMs({ timer_ends_at: new Date(10_000).toISOString(), timer_remaining_ms: null }, 4_000)).toBe(6_000);
    expect(timerRemainingMs({ timer_ends_at: null, timer_remaining_ms: 90_000 }, 0)).toBe(90_000);
    expect(formatClock(125_000)).toBe("2:05");
  });
});

import { canSubmitPost } from "@/lib/safeboard";
describe("Classroom submission permissions", () => {
  it("allows the first contribution and blocks further ones by default", () => {
    expect(canSubmitPost(false, false, 0)).toBe(true);
    expect(canSubmitPost(false, false, 1)).toBe(false);
    expect(canSubmitPost(false, false, 30)).toBe(false);
  });
  it("the trainer can enable multiple submissions and disable them again", () => {
    expect(canSubmitPost(false, true, 1)).toBe(true);
    expect(canSubmitPost(false, false, 2)).toBe(false);
  });
  it("the general lock overrides multiple submissions", () => {
    expect(canSubmitPost(true, true, 0)).toBe(false);
    expect(canSubmitPost(true, true, 2)).toBe(false);
  });
});
