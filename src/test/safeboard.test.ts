import { describe, expect, it } from "vitest";
import { countWords, wordCountState, generateSessionCode, isValidSubmission, classCourseLabel, cleanClassCourse, numberedApprovedPosts, sessionFileName, nextFeaturedPostId, type Post } from "@/lib/safeboard";

describe("publication numbering", () => {
  const post = (id: string, status: string, approved_at: string | null): Post => ({
    id, status, approved_at, session_id: "session", title: id, subtitle: "S", description: "D",
    color: "yellow", created_at: "2026-12-14T07:00:00Z", discussed: false, read_seconds: null,
  });
  it("starts at 1 and follows approval order, not incoming order", () => {
    const posts = [post("second", "approved", "2026-12-14T07:02:00Z"), post("first", "approved", "2026-12-14T07:01:00Z")];
    expect(numberedApprovedPosts(posts).map((p) => [p.id, p.publication_number])).toEqual([["first", 1], ["second", 2]]);
    expect(posts[0]?.id).toBe("second");
  });
  it("does not number pending posts or use them in the count", () => {
    expect(numberedApprovedPosts([post("pending", "pending", null), post("published", "approved", "2026-12-14T07:01:00Z")])
      .map((p) => [p.id, p.publication_number])).toEqual([["published", 1]]);
    expect(numberedApprovedPosts([])).toEqual([]);
  });
  it("keeps numbers consistent when clients receive tied approvals in different order", () => {
    const posts = [post("b", "approved", "2026-12-14T07:01:00Z"), post("a", "approved", "2026-12-14T07:01:00Z")];
    expect(numberedApprovedPosts(posts)).toEqual(numberedApprovedPosts([...posts].reverse()));
  });
});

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

import { canSubmitPost, signatureMissing } from "@/lib/safeboard";
describe("Firma alunno", () => {
  it("blocks a post-it without surname and name while the signature is required", () => {
    expect(signatureMissing(true, "")).toBe(true);
    expect(signatureMissing(true, "   ")).toBe(true);
    expect(signatureMissing(true, "Rossi Mario")).toBe(false);
  });
  it("keeps submissions anonymous when the signature is off", () => {
    expect(signatureMissing(false, "")).toBe(false);
  });
});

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

describe("saved session file name", () => {
  it("is code, first 16 characters of the title, then AAMMGGhh", () => {
    expect(sessionFileName("DKNHX2", "Sicurezza sul lavoro in cantiere", new Date(2026, 11, 16, 8, 45))).toBe("DKNHX2_Sicurezza-sul-la_26121608");
  });
  it("keeps a usable name without title or with characters files cannot have", () => {
    expect(sessionFileName("ABC234", null, new Date(2027, 0, 5, 14, 0))).toBe("ABC234_Senza-titolo_27010514");
    expect(sessionFileName("ABC234", "3B: a/b?", new Date(2027, 0, 5, 14, 0))).toBe("ABC234_3B-ab_27010514");
  });
});

describe("shared zoom", () => {
  it("features a post on every screen and returns to the grid when picked again", () => {
    expect(nextFeaturedPostId(null, "a")).toBe("a");
    expect(nextFeaturedPostId("a", "b")).toBe("b");
    expect(nextFeaturedPostId("a", "a")).toBeNull();
  });
});

import { timerRing, partitionSessions } from "@/lib/safeboard";
describe("student timer ring", () => {
  it("is green until less than one minute is left, then red", () => {
    expect(timerRing(120_000, 180_000).urgent).toBe(false);
    expect(timerRing(60_000, 180_000).urgent).toBe(false);
    expect(timerRing(59_999, 180_000).urgent).toBe(true);
    expect(timerRing(0, 180_000).urgent).toBe(true);
  });
  it("empties in proportion to the time left", () => {
    expect(timerRing(180_000, 180_000).fraction).toBe(1);
    expect(timerRing(90_000, 180_000).fraction).toBe(0.5);
    expect(timerRing(0, 180_000).fraction).toBe(0);
    expect(timerRing(90_000, null).fraction).toBe(1);
  });
});
describe("session trash", () => {
  it("keeps trashed sessions out of the active list until restored", () => {
    const a = { id: "a", deleted_at: null };
    const b = { id: "b", deleted_at: "2026-12-18T07:00:00Z" };
    expect(partitionSessions([a, b])).toEqual({ active: [a], trashed: [b] });
    expect(partitionSessions([a, { ...b, deleted_at: null }]).trashed).toEqual([]);
  });
});

describe("carosello della LIM", () => {
  const ids = (n: number) => Array.from({ length: n }, (_, i) => `p${i + 1}`);
  it("places six post-its on two rows along the snake with the first one in the centre", async () => {
    const { carouselLayout } = await import("@/lib/safeboard");
    const { slots, queue } = carouselLayout(ids(11), ["p8", "p9", "p10", "p11"]);
    // p1 is being read in A2; p2..p5 arrive through A1, B1, B2, B3; p11 has just passed.
    expect(slots).toEqual({ A2: "p1", A1: "p2", B1: "p3", B2: "p4", B3: "p5", A3: "p11" });
    expect(queue).toEqual(["p6", "p7", "p8", "p9", "p10"]);
    expect(carouselLayout(["solo"], []).slots).toEqual({ A2: "solo" });
    expect(carouselLayout([], []).slots).toEqual({});
  });
  it("a post-it not yet read never sits on the way out: it waits below and comes in from B3", async () => {
    const { carouselLayout } = await import("@/lib/safeboard");
    const fresh = carouselLayout(ids(11), []);
    expect(fresh.slots).toEqual({ A2: "p1", A1: "p2", B1: "p3", B2: "p4", B3: "p5" });
    expect(fresh.queue).toEqual(["p6", "p7", "p8", "p9", "p10", "p11"]);
    // with few post-its all already read, the ring still shows who comes next
    expect(carouselLayout(["a", "b", "c"], ["a", "b", "c"]).slots).toEqual({ A2: "a", A1: "b", A3: "c" });
  });
  it("each step moves the centre post-it on and brings the next one in", async () => {
    const { advanceCarousel, carouselLayout } = await import("@/lib/safeboard");
    const next = advanceCarousel({ order: ids(11), seen: [] });
    expect(next.order[0]).toBe("p2");
    expect(carouselLayout(next.order, next.seen).slots.A3).toBe("p1");
    expect(next.seen).toEqual(["p1"]);
  });
  it("a new post-it waits for the step, then is first in line ahead of the ones already seen", async () => {
    const { tickCarousel, reconcileCarousel } = await import("@/lib/safeboard");
    const seenAll = { order: ["p1", "p2", "p3"], seen: ["p2", "p3"] };
    const after = tickCarousel(seenAll, ["p1", "p2", "p3", "p4"]);
    expect(after.order).toEqual(["p2", "p4", "p3", "p1"]); // p2 reaches the centre as expected, p4 is next
    // more approvals queue behind it by number, still ahead of the seen ones
    expect(reconcileCarousel(after, ["p1", "p2", "p3", "p4", "p5", "p6"]).order).toEqual(["p2", "p4", "p5", "p6", "p3", "p1"]);
  });
  it("a post-it picked in Regia jumps to the centre and then keeps turning", async () => {
    const { centerCarouselPost, advanceCarousel } = await import("@/lib/safeboard");
    const picked = centerCarouselPost({ order: ["p1", "p2", "p3", "p4"], seen: [] }, "p3");
    expect(picked.order).toEqual(["p3", "p2", "p4", "p1"]);
    expect(advanceCarousel(picked).order).toEqual(["p2", "p4", "p1", "p3"]);
  });
  it("removed post-its leave the carousel", async () => {
    const { tickCarousel, carouselOrder } = await import("@/lib/safeboard");
    expect(tickCarousel({ order: ["p1", "p2", "p3"], seen: ["p3"] }, ["p1", "p3"]).order).toEqual(["p3", "p1"]);
    expect(carouselOrder({ carousel_order: [], carousel_seen: [] }, ["p1", "p2"])).toEqual(["p1", "p2"]);
  });
  it("steps every 10 or 15 seconds and never while blocked", async () => {
    const { carouselTickDue, CAROUSEL_SECONDS } = await import("@/lib/safeboard");
    expect(CAROUSEL_SECONDS).toEqual([10, 15]);
    const at = "2026-12-18T08:00:00.000Z"; const t0 = Date.parse(at);
    expect(carouselTickDue({ carousel_seconds: 10, carousel_tick_at: at }, t0 + 9_999)).toBe(false);
    expect(carouselTickDue({ carousel_seconds: 10, carousel_tick_at: at }, t0 + 10_000)).toBe(true);
    expect(carouselTickDue({ carousel_seconds: 15, carousel_tick_at: at }, t0 + 14_999)).toBe(false);
    expect(carouselTickDue({ carousel_seconds: 15, carousel_tick_at: at }, t0 + 15_000)).toBe(true);
    expect(carouselTickDue({ carousel_seconds: null, carousel_tick_at: at }, t0 + 60_000)).toBe(false);
  });
  it("reading time covers the whole post-it at a natural pace, plus 3 seconds", async () => {
    const { readingSeconds } = await import("@/lib/safeboard");
    const words = (n: number) => Array.from({ length: n }, () => "parola").join(" ");
    // 3 + 5 + 18 = 26 words at 130 words a minute = 12 s, plus 3 s of margin
    expect(readingSeconds({ title: words(3), subtitle: words(5), description: words(18) })).toBe(15);
    // the title and subtitle count too: 65 words = 30 s, plus 3
    expect(readingSeconds({ title: words(8), subtitle: words(12), description: words(45) })).toBe(33);
    expect(readingSeconds({ title: "Uno", subtitle: "Due", description: "Tre" })).toBe(5);
  });
  it("on Auto the centre post-it stays for the time sent by the student's phone", async () => {
    const { carouselStepSeconds, carouselTickDue, carouselPace, carouselPacePatch } = await import("@/lib/safeboard");
    const post = { title: "Uno", subtitle: "Due", description: "Tre", read_seconds: 24 };
    const auto = carouselPacePatch("auto");
    expect(carouselPace(auto)).toBe("auto");
    expect(carouselStepSeconds(auto, post)).toBe(24);
    // a post-it sent before this rule has no saved time: it is worked out from its text
    expect(carouselStepSeconds(auto, { ...post, read_seconds: null })).toBe(5);
    // fixed paces ignore the reading time; blocked never steps
    expect(carouselStepSeconds(carouselPacePatch(10), post)).toBe(10);
    expect(carouselStepSeconds(carouselPacePatch(null), post)).toBeNull();
    expect(carouselPace(carouselPacePatch(null))).toBeNull();
    const at = "2026-12-18T08:00:00.000Z"; const t0 = Date.parse(at);
    const s = { ...auto, carousel_tick_at: at };
    expect(carouselTickDue(s, t0 + 23_999, 0, carouselStepSeconds(s, post))).toBe(false);
    expect(carouselTickDue(s, t0 + 24_000, 0, carouselStepSeconds(s, post))).toBe(true);
  });
  it("counts a round each time every post-it has been through the centre", async () => {
    const { countCarouselRound } = await import("@/lib/safeboard");
    const ring = ["p1", "p2", "p3"];
    let round = { rounds: 0, passed: [] as string[] };
    round = countCarouselRound(round, "p1", ring);
    round = countCarouselRound(round, "p2", ring);
    expect(round).toEqual({ rounds: 0, passed: ["p1", "p2"] });
    round = countCarouselRound(round, "p3", ring);
    expect(round).toEqual({ rounds: 1, passed: [] });
    // a post-it approved meanwhile must pass too before the round counts
    round = countCarouselRound(round, "p1", [...ring, "p4"]);
    round = countCarouselRound(round, "p2", [...ring, "p4"]);
    round = countCarouselRound(round, "p3", [...ring, "p4"]);
    expect(round.rounds).toBe(1);
    expect(countCarouselRound(round, "p4", [...ring, "p4"])).toEqual({ rounds: 2, passed: [] });
    // the same post-it passing twice does not count for two
    expect(countCarouselRound({ rounds: 0, passed: ["p1"] }, "p1", ring)).toEqual({ rounds: 0, passed: ["p1"] });
  });
});

describe("class and course code of a session", () => {
  it("requires both, trims them and never keeps the # separator", () => {
    expect(cleanClassCourse("  4C   LI ", " 25#-014 ")).toEqual({ class_name: "4C LI", course_code: "25-014" });
    expect(cleanClassCourse("", "25-014")).toBeNull();
    expect(cleanClassCourse("4C LI", " # ")).toBeNull();
  });
  it("shows only the parts that exist", () => {
    expect(classCourseLabel({ class_name: "4C LI", course_code: "25-014" })).toBe("4C LI · 25-014");
    expect(classCourseLabel({ class_name: null, course_code: null })).toBe("");
  });
});
