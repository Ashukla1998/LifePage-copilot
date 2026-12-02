// Regression tests for the bug-fix pass: request time limits, error handling, the
// fire-and-forget tracking, the duel request helpers, login parsing and career videos.
// The backend is faked by replacing globalThis.fetch per test.
import { afterEach, beforeEach, describe, test } from "node:test";
import assert from "node:assert/strict";
import { API_BASE, apiJson, trackUserEvent } from "../src/lib/api.ts";
import { fetchNextCareer, fetchOpeningCareers, fetchRandomPair } from "../src/lib/careerDuel.ts";
import { fetchProfileArticle } from "../src/lib/articleApi.ts";
import { extractLoginUser } from "../src/lib/loginUser.ts";
import { getRandomCareerVideos } from "../src/lib/careerVideos.ts";

type Call = { url: string; init: RequestInit; body: any };
type Handler = (call: Call) => Response | Promise<Response>;

const realFetch = globalThis.fetch;
const realConsoleError = console.error;
const realConsoleWarn = console.warn;
let calls: Call[] = [];

/** Replaces fetch with `handler`, recording every call */
function mockFetch(handler: Handler) {
  globalThis.fetch = (async (input: RequestInfo | URL, init: RequestInit = {}) => {
    const call: Call = {
      url: String(input),
      init,
      body: typeof init.body === "string" ? JSON.parse(init.body) : init.body,
    };
    calls.push(call);
    return handler(call);
  }) as typeof fetch;
}

const json = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { "Content-Type": "application/json" } });

/** A fetch that never answers until its AbortSignal fires (like a stalled backend) */
const hangUntilAborted: Handler = ({ init }) =>
  new Promise((_, reject) => {
    init.signal?.addEventListener("abort", () => reject(init.signal!.reason));
  });

const career = (id: string, topic: string, questions: any[] = []) => ({
  session: { sessionid: id, topic, division: "D", subdivision: "S" },
  questions,
});

beforeEach(() => {
  calls = [];
  console.error = () => {};
  console.warn = () => {};
});

afterEach(() => {
  globalThis.fetch = realFetch;
  console.error = realConsoleError;
  console.warn = realConsoleWarn;
});

// ---------------------------------------------------------------- apiJson (#2, #6)

describe("apiJson", () => {
  test("posts JSON to the backend and returns the parsed response", async () => {
    mockFetch(() => json({ success: 1, data: [1] }));
    const result = await apiJson("thing", { method: "POST", body: { a: 1 } });

    assert.deepEqual(result, { success: 1, data: [1] });
    assert.equal(calls[0].url, `${API_BASE}/thing`);
    assert.equal(calls[0].init.method, "POST");
    assert.deepEqual(calls[0].body, { a: 1 });
    assert.equal((calls[0].init.headers as Record<string, string>)["Content-Type"], "application/json");
  });

  test("throws on an HTTP error instead of trying to read it as data", async () => {
    mockFetch(() => new Response("<html>Bad gateway</html>", { status: 502 }));
    await assert.rejects(apiJson("thing"), /thing failed with 502/);
  });

  test("gives up on a stalled backend after the time limit (no endless loading)", async () => {
    mockFetch(hangUntilAborted);
    // AbortSignal.timeout's timer doesn't keep Node's event loop alive on its own
    // (browsers/servers have other work running); hold it open while we wait
    const keepAlive = setInterval(() => {}, 1000);
    try {
      const started = Date.now();
      await assert.rejects(apiJson("slow", { timeoutMs: 50 }), { name: "TimeoutError" });
      assert.ok(Date.now() - started < 2000, "should fail fast, not hang");
    } finally {
      clearInterval(keepAlive);
    }
  });

  test("passes network errors through so the page can show its error state", async () => {
    mockFetch(() => {
      throw new TypeError("Failed to fetch");
    });
    await assert.rejects(apiJson("thing"), /Failed to fetch/);
  });
});

// ---------------------------------------------------------------- trackUserEvent (#5, #11)

describe("trackUserEvent", () => {
  test("sends a keepalive PUT (survives page navigation; endpoint is PUT, not a POST beacon)", () => {
    mockFetch(() => json({ success: 1 }));
    trackUserEvent({ userid: "u1", end_time: "t" });

    assert.equal(calls.length, 1);
    assert.equal(calls[0].url, `${API_BASE}/update_user_event`);
    assert.equal(calls[0].init.method, "PUT");
    assert.equal(calls[0].init.keepalive, true);
    assert.deepEqual(calls[0].body, { userid: "u1", end_time: "t" });
  });

  test("returns immediately even when the tracking API never answers (buttons don't wait)", () => {
    mockFetch(() => new Promise<Response>(() => {})); // never settles
    const result = trackUserEvent({ userid: "u1" });
    assert.equal(result, undefined, "returns synchronously, nothing to await");
  });

  test("a failing tracking call doesn't throw or cause an unhandled rejection", async () => {
    mockFetch(() => Promise.reject(new TypeError("Failed to fetch")));
    assert.doesNotThrow(() => trackUserEvent({ userid: "u1" }));
    await new Promise((r) => setTimeout(r, 10)); // let the rejection settle
  });
});

// ---------------------------------------------------------------- Career Duels / Compare (#2, #4)

describe("fetchOpeningCareers", () => {
  test("returns the opening careers", async () => {
    mockFetch(() => json({ success: 1, data: [career("a", "A"), career("b", "B")] }));
    const result = await fetchOpeningCareers();
    assert.deepEqual(result.map((c) => c.session.sessionid), ["a", "b"]);
    assert.equal(calls[0].init.method, "GET");
  });

  test("throws (so the page shows 'Try again') when fewer than 2 careers come back", async () => {
    mockFetch(() => json({ success: 1, data: [career("a", "A")] }));
    await assert.rejects(fetchOpeningCareers(), /Not enough careers/);
  });

  test("throws when the backend reports failure", async () => {
    mockFetch(() => json({ success: 0, message: "No record found" }));
    await assert.rejects(fetchOpeningCareers());
  });

  test("throws when the backend is down", async () => {
    mockFetch(() => new Response("oops", { status: 500 }));
    await assert.rejects(fetchOpeningCareers());
  });
});

describe("fetchRandomPair", () => {
  test("returns two careers and sends the exclusions", async () => {
    mockFetch(() => json({ success: 1, data: [career("a", "A"), career("b", "B"), career("c", "C")] }));
    const pair = await fetchRandomPair(["x"], ["X"]);

    assert.deepEqual(pair?.map((c) => c.session.sessionid), ["a", "b"]);
    assert.deepEqual(calls[0].body, { exclude: ["x"], names: ["X"] });
  });

  test("returns null (page shows a message) when there aren't two careers left", async () => {
    mockFetch(() => json({ success: 1, data: [career("a", "A")] }));
    assert.equal(await fetchRandomPair([], []), null);
  });
});

describe("fetchNextCareer", () => {
  const base = career("base", "Baking", [
    { question: "Patience", que_category: "Skills", percentage: 9 },
    { question: "Tiny", que_category: "Skills", percentage: 2 },
    { question: "Chemistry", que_category: "Education", percentage: 5 },
    { question: "Creativity", que_category: "Positives", percentage: 3 },
    { question: "Early hours", que_category: "Challenges", percentage: 4 },
  ]);

  test("asks for a similar career using only the significant (>=3%) answers", async () => {
    mockFetch(() => json({ success: 1, data: [career("sim", "Pastry")] }));
    const next = await fetchNextCareer(base, ["base"], ["Baking"]);

    assert.equal(next?.session.sessionid, "sim");
    assert.equal(calls.length, 1, "no fallback needed");
    assert.ok(calls[0].url.endsWith("/getCareerByQuestion"));
    assert.deepEqual(calls[0].body.skills, ["Patience"]);
    assert.deepEqual(calls[0].body.education, ["Chemistry"]);
    assert.deepEqual(calls[0].body.positives, ["Creativity"]);
    assert.deepEqual(calls[0].body.challenges, ["Early hours"]);
    assert.deepEqual(calls[0].body.exclude, ["base"]);
  });

  test("falls back to a random career when no similar one is found", async () => {
    mockFetch(({ url }) =>
      url.endsWith("/getCareerByQuestion") ? json({ success: 1, data: [] }) : json({ success: 1, data: [career("rnd", "Random")] })
    );
    const next = await fetchNextCareer(base, [], []);
    assert.equal(next?.session.sessionid, "rnd");
    assert.ok(calls[1].url.endsWith("/randomCareer"));
  });

  test("falls back to a random career when the similar search errors", async () => {
    mockFetch(({ url }) =>
      url.endsWith("/getCareerByQuestion") ? new Response("err", { status: 500 }) : json({ success: 1, data: [career("rnd", "Random")] })
    );
    assert.equal((await fetchNextCareer(base, [], []))?.session.sessionid, "rnd");
  });

  test("returns null (not an exception) when both requests fail", async () => {
    mockFetch(() => new Response("err", { status: 500 }));
    assert.equal(await fetchNextCareer(base, [], []), null);
  });
});

// ---------------------------------------------------------------- Article page (#6)

describe("fetchProfileArticle", () => {
  test("always has a time limit, so a stalled backend can't hang the server-rendered page", async () => {
    mockFetch(() => json({ success: 1, data: [{ content: "# Hi", videofile: "x.mp4" }] }));
    const article = await fetchProfileArticle("123");

    assert.deepEqual(article, { markdown: "# Hi", videofile: "x.mp4" });
    assert.ok(calls[0].init.signal instanceof AbortSignal, "request must carry an AbortSignal");
  });

  test("a caller-supplied signal is kept", async () => {
    mockFetch(() => json({ success: 1, data: [{ content: "# Hi" }] }));
    const controller = new AbortController();
    await fetchProfileArticle("123", { signal: controller.signal });
    assert.equal(calls[0].init.signal, controller.signal);
  });

  test("returns null for a missing article (page then shows 'not available')", async () => {
    mockFetch(() => json({ success: 0, message: "No record found" }));
    assert.equal(await fetchProfileArticle("missing"), null);
  });
});

// ---------------------------------------------------------------- Login (#8)

describe("extractLoginUser", () => {
  const user = { memberid: "m1", name: "Asha" };

  test("accepts the user as an object", () => {
    assert.deepEqual(extractLoginUser({ success: 1, data: user }), user);
  });

  test("accepts the user as a one-row array", () => {
    assert.deepEqual(extractLoginUser({ success: 1, data: [user] }), user);
  });

  test("accepts the user under `user`", () => {
    assert.deepEqual(extractLoginUser({ success: 1, user }), user);
  });

  test("rejects a success response with no user (used to crash on .memberid)", () => {
    assert.equal(extractLoginUser({ success: 1 }), null);
    assert.equal(extractLoginUser({ success: 1, data: [] }), null);
    assert.equal(extractLoginUser({ success: 1, data: null }), null);
  });

  test("rejects a user without a memberid (would store 'undefined' as the user id)", () => {
    assert.equal(extractLoginUser({ success: 1, data: { name: "No id" } }), null);
    assert.equal(extractLoginUser({ success: 1, data: { memberid: "  " } }), null);
  });

  test("rejects failed logins and junk", () => {
    assert.equal(extractLoginUser({ success: 0, data: user }), null);
    assert.equal(extractLoginUser(null), null);
    assert.equal(extractLoginUser("oops"), null);
  });
});

// ---------------------------------------------------------------- Home page career videos

describe("getRandomCareerVideos", () => {
  const row = (id: string, topic: string, extra: Record<string, unknown> = {}) => ({
    sessionid: id,
    topic,
    name: `Speaker ${id}`,
    designation: "Pro",
    lang: "hindi",
    from_ts: "1350345600",
    to_ts: "1597397647",
    thumbfile: `${id}.JPG`,
    videofile: `${id}.mp4`,
    ...extra,
  });

  test("maps backend rows (speaker, language, experience, URLs)", async () => {
    mockFetch(() => json({ success: 1, data: [row("s1", "Dancing")] }));
    const [video] = await getRandomCareerVideos(1);

    assert.equal(video.speaker, "Speaker s1");
    assert.equal(video.lang, "Hindi");
    assert.equal(video.experienceYears, 8); // 2012 -> 2020
    assert.ok(video.videoUrl.endsWith("/s1/s1.mp4"));
    assert.ok(video.dashUrl.endsWith("/s1/video/stream.mpd"));
  });

  test("tops up past the backend's 12-per-call cap, excluding careers already shown", async () => {
    let n = 0;
    mockFetch(({ body }) => {
      const count = body.count as number;
      const rows = Array.from({ length: count }, () => row(`id${n}`, `Topic ${n++}`));
      return json({ success: 1, data: rows });
    });

    const videos = await getRandomCareerVideos(16);
    assert.equal(videos.length, 16);
    assert.equal(new Set(videos.map((v) => v.sessionId)).size, 16, "no duplicates");
    assert.equal(calls.length, 2);
    assert.equal(calls[0].body.count, 12);
    assert.equal(calls[1].body.count, 4);
    assert.equal(calls[1].body.exclude.length, 12, "second call excludes the first 12");
  });

  test("skips YouTube-only sessions and duplicate careers", async () => {
    mockFetch(() =>
      json({
        success: 1,
        data: [
          row("a", "Dancing"),
          row("b", "Dancing"),
          row("c", "Acting", { videofile: "https://youtube.com/watch?v=abcdefghijk" }),
          row("d", "Law"),
        ],
      })
    );
    const videos = await getRandomCareerVideos(3);
    assert.deepEqual(videos.map((v) => v.sessionId), ["a", "d"]);
  });

  test("falls back to the older endpoints when RandomCareerVideos fails", async () => {
    mockFetch(({ url, body }) => {
      if (url.endsWith("/RandomCareerVideos")) return new Response("down", { status: 500 });
      if (url.endsWith("/randomCareer")) return json({ success: 1, data: [{ session: { sessionid: "f1", topic: "Farming" } }] });
      if (url.endsWith("/SearchByName")) return json({ success: 1, data: [row("f1", body.name)] });
      return new Response("unexpected", { status: 404 });
    });
    const videos = await getRandomCareerVideos(1);
    assert.equal(videos[0]?.sessionId, "f1");
  });
});
