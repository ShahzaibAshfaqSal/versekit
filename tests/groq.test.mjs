import assert from "node:assert/strict";
import test from "node:test";
import { requestLyrics } from "../src/lib/groq.ts";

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
