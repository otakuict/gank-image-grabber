import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import vm from "node:vm";
import test from "node:test";

test("download archive stores every image as a separate valid ZIP entry", async () => {
  const source = await readFile(new URL("../app.js", import.meta.url), "utf8");
  const context = vm.createContext({
    document: { querySelector: () => ({ addEventListener() {} }) },
    TextEncoder,
    Blob,
  });
  vm.runInContext(source, context);
  const archive = vm.runInContext(
    'createZip([{ name: "image-01.jpg", data: new TextEncoder().encode("123456789") }, { name: "image-02.png", data: new Uint8Array([1, 2, 3]) }])',
    context,
  );
  const bytes = new Uint8Array(await archive.arrayBuffer());
  const view = new DataView(bytes.buffer);
  const decoder = new TextDecoder();
  let offset = 0;
  for (const [name, expected] of [
    ["image-01.jpg", new TextEncoder().encode("123456789")],
    ["image-02.png", new Uint8Array([1, 2, 3])],
  ]) {
    assert.equal(view.getUint32(offset, true), 0x04034b50);
    const length = view.getUint32(offset + 18, true);
    const nameLength = view.getUint16(offset + 26, true);
    assert.equal(decoder.decode(bytes.subarray(offset + 30, offset + 30 + nameLength)), name);
    assert.deepEqual(bytes.subarray(offset + 30 + nameLength, offset + 30 + nameLength + length), expected);
    if (name === "image-01.jpg") assert.equal(view.getUint32(offset + 14, true), 0xcbf43926);
    offset += 30 + nameLength + length;
  }
  assert.equal(view.getUint32(offset, true), 0x02014b50);
  assert.equal(view.getUint32(bytes.length - 22, true), 0x06054b50);
  assert.equal(view.getUint16(bytes.length - 22 + 10, true), 2);
});
