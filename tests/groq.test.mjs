import assert from "node:assert/strict";
import test from "node:test";
import { requestLyrics, requestPrompt } from "../src/lib/groq.ts";

const input = { idea: "The last train", genre: "Pop", mood: "Calm", language: "English" };
const model = "openai/gpt-oss-120b";
const lines = ["Lights drift by", "Under a violet sky"];
const song = { verse1: lines, verse2: lines, bridge: lines, chorus: lines };

function completion(content, reason = "stop") {
  return Response.json({ choices: [{ finish_reason: reason, message: { content } }] });
}

test("sends only song direction and formats a complete song", async (t) => {
  const fetch = t.mock.method(globalThis, "fetch", async (_, options) => {
    const body = JSON.parse(options.body);
    assert.equal(body.model, model);
    assert.equal(body.response_format.json_schema.strict, true);
    assert.deepEqual(JSON.parse(body.messages[1].content), input);
    return completion(JSON.stringify(song));
  });
  const { output } = await requestLyrics(input, model, "fake");
  assert.match(output, /^\[Verse 1\]/);
  assert.equal(output.match(/\[Chorus\]/g).length, 2);
  assert.equal(fetch.mock.callCount(), 1);
});

for (const [name, respond, expected] of [
  ["rate limit", () => new Response(null, { status: 429 }), "rate_limit"],
  ["outage", () => new Response(null, { status: 503 }), "provider"],
  ["timeout", () => { throw new DOMException("Timed out", "TimeoutError"); }, "timeout"],
  ["cut off", () => completion(JSON.stringify(song), "length"), "invalid_output"],
  ["bad JSON", () => completion("this is not a song"), "invalid_output"],
  ["short chorus", () => completion(JSON.stringify({ ...song, chorus: [" "] })), "invalid_output"],
  ["invisible chorus", () => completion(JSON.stringify({ ...song, chorus: ["\u200b", "\u200b"] })), "invalid_output"],
  ["unpaired surrogate", () => completion(JSON.stringify({ ...song, bridge: ["\ud800", "next"] })), "invalid_output"],
  ["missing sections", () => completion("{}"), "invalid_output"],
]) {
  test(`${name} returns no lyrics and never retries`, async (t) => {
    const fetch = t.mock.method(globalThis, "fetch", respond);
    const result = await requestLyrics(input, model, "fake");
    assert.equal(result.error, expected);
    assert.equal(result.output, undefined);
    assert.equal(fetch.mock.callCount(), 1);
  });
}

const direction = {
  idea: "A rooftop in the rain", mood: "Dreamy", genre: "Indie",
  instruments: "Sitar, electric piano", vocals: "Instrumental", tempo: "Slow",
};
const prompt = {
  style: "Slow indie pulse at 68 BPM, with a dreamy swing.",
  instrumentation: "Lead sitar over electric piano chords, no vocals.",
  arrangement: "Build from soft rain to a full refrain, then fade.",
  production: "Keep the sitar close and the keys wide.",
};

test("a prompt sends the selected settings and returns copyable prose", async (t) => {
  const fetch = t.mock.method(globalThis, "fetch", async (_, options) => {
    const body = JSON.parse(options.body);
    assert.equal(body.response_format.json_schema.name, "music_prompt");
    assert.equal(body.response_format.json_schema.strict, true);
    assert.deepEqual(JSON.parse(body.messages[1].content), direction);
    return completion(JSON.stringify(prompt));
  });
  const result = await requestPrompt(direction, model, "fake");
  assert.equal(result.output, Object.values(prompt).join("\n\n"));
  assert.equal(fetch.mock.callCount(), 1);
});

for (const [name, respond, expected] of [
  ["missing production", () => completion(JSON.stringify({ ...prompt, production: undefined })), "invalid_output"],
  ["empty arrangement", () => completion(JSON.stringify({ ...prompt, arrangement: " " })), "invalid_output"],
  ["invisible style", () => completion(JSON.stringify({ ...prompt, style: "\u200b".repeat(20) })), "invalid_output"],
  ["wrong format", () => completion(JSON.stringify(song)), "invalid_output"],
  ["truncated prompt", () => completion(JSON.stringify(prompt), "length"), "invalid_output"],
  ["rate limited", () => new Response(null, { status: 429 }), "rate_limit"],
]) {
  test(`prompt rejects ${name} without retrying`, async (t) => {
    const fetch = t.mock.method(globalThis, "fetch", respond);
    const result = await requestPrompt(direction, model, "fake");
    assert.equal(result.error, expected);
    assert.equal(result.output, undefined);
    assert.equal(fetch.mock.callCount(), 1);
  });
}

test("valid Unicode lyrics keep their script and emoji", async (t) => {
  const chorus = ["رات کی بارش", "چاندنی کی دھن 🌙"];
  t.mock.method(globalThis, "fetch", () => completion(JSON.stringify({ ...song, chorus })));
  const result = await requestLyrics({ ...input, language: "Urdu" }, model, "fake");
  assert.ok(result.output.includes(chorus.join("\n")));
});
