import assert from "node:assert/strict";
import test from "node:test";
import { getClientIp, readLimitedJson } from "./validate.ts";
import { KEY_REGEX } from "../utils/constants.ts";

const request = (body, headers = {}) =>
  new Request("https://panel.invalid/api/validate", {
    method: "POST",
    headers,
    body,
    ...(body instanceof ReadableStream ? { duplex: "half" } : {}),
  });

test("rejects an oversized declared body before reading it", async () => {
  const body = new ReadableStream({
    pull(controller) {
      controller.enqueue(new Uint8Array(8));
    },
  });
  const req = request(body, { "content-length": "9" });
  assert.equal(await readLimitedJson(req, 8), null);
});

test("bounds streamed bodies by bytes, even when content-length is absent", async () => {
  const oversized = '{"x":"éé"}';
  const fits = '{"x":"é"}';
  assert.ok(new TextEncoder().encode(oversized).byteLength > 10);
  assert.ok(new TextEncoder().encode(fits).byteLength <= 11);
  assert.equal(await readLimitedJson(request(oversized), 10), null);
  assert.deepEqual(await readLimitedJson(request(fits), 11), { x: "é" });
});

test("cancels a chunked body as soon as it exceeds the limit", async () => {
  let cancelled = false;
  const body = new ReadableStream({
    pull(controller) {
      controller.enqueue(new Uint8Array(11));
    },
    cancel() {
      cancelled = true;
    },
  });
  assert.equal(await readLimitedJson(request(body), 10), null);
  assert.equal(cancelled, true);
});

test("rejects invalid UTF-8 and malformed JSON", async () => {
  assert.equal(await readLimitedJson(request(new Uint8Array([0xff])), 8), null);
  assert.equal(await readLimitedJson(request("{"), 8), null);
});

test("accepts default and Owner custom key formats while enforcing uppercase, characters, and length", () => {
  assert.equal(KEY_REGEX.test("XLVP-AB12-CD34"), true);
  assert.equal(KEY_REGEX.test("OPEN-PANEL-01"), true);
  assert.equal(KEY_REGEX.test("ABC123"), true);
  assert.equal(KEY_REGEX.test("short"), false);
  assert.equal(KEY_REGEX.test("lowercase-01"), false);
  assert.equal(KEY_REGEX.test("BAD_KEY-01"), false);
  assert.equal(KEY_REGEX.test("A".repeat(129)), false);
});

test("uses only a valid proxy-supplied x-real-ip, never x-forwarded-for", () => {
  const realIp = request("{}", {
    "x-real-ip": "198.51.100.7",
    "x-forwarded-for": "203.0.113.9, 198.51.100.7",
  });
  assert.equal(getClientIp(realIp), "198.51.100.7");

  const spoofed = request("{}", { "x-forwarded-for": "203.0.113.9" });
  assert.equal(getClientIp(spoofed), "unknown");

  const invalid = request("{}", { "x-real-ip": "not-an-ip", "x-forwarded-for": "203.0.113.9" });
  assert.equal(getClientIp(invalid), "unknown");
});
