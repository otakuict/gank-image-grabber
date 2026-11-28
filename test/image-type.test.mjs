import assert from "node:assert/strict";
import test from "node:test";
import { imageTypeFromBytes } from "../image-type.js";

test("detects image formats even when the URL has no image extension", () => {
  const cases = [
    [[0xff, 0xd8, 0xff, 0xe0], "image/jpeg"],
    [[0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a], "image/png"],
    [Buffer.from("GIF89a"), "image/gif"],
    [Buffer.from("RIFFxxxxWEBP"), "image/webp"],
    [Buffer.from("xxxxftypavif"), "image/avif"],
  ];
  for (const [bytes, expected] of cases) {
    assert.equal(imageTypeFromBytes(Buffer.from(bytes)), expected);
  }
  assert.equal(imageTypeFromBytes(Buffer.from("not an image")), null);
});
