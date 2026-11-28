import assert from "node:assert/strict";
import test from "node:test";
import { fetchImageResponse, isAllowedImageUrl } from "../image-source.js";

const source = new URL("https://media.ganknow.com/public/photo.user-content");
const storage = "https://gank-media.4fe7e65332b469840c48e2135068cf78.r2.cloudflarestorage.com/user-assets/photo.user-content?signature=example";

test("follows Gank's signed media redirect to its specific R2 host", async () => {
  const visited = [];
  const response = await fetchImageResponse(source, async (url, options) => {
    visited.push(url.toString());
    assert.equal(options.redirect, "manual");
    return visited.length === 1
      ? new Response(null, { status: 307, headers: { location: storage } })
      : new Response("image", { status: 200 });
  });
  assert.equal(response.status, 200);
  assert.deepEqual(visited, [source.toString(), storage]);
});

test("rejects redirects to other hosts and local addresses", async () => {
  assert.equal(isAllowedImageUrl(new URL("https://media.ganknow.com.evil.test/image")), false);
  assert.equal(isAllowedImageUrl(new URL("http://media.ganknow.com/image")), false);
  for (const destination of ["http://127.0.0.1/private", "https://example.com/image", "https://other.r2.cloudflarestorage.com/image"]) {
    await assert.rejects(
      fetchImageResponse(source, async () => new Response(null, { status: 307, headers: { location: destination } })),
      /unsupported host/,
    );
  }
});
