"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { generate, verify } = require("../tools/delta.cjs");

const MAIN = ".vite/build/app.js";
const PAGE = ".vite/renderer/main_window/index.html";
const UI = ".vite/renderer/main_window/assets/index-A_b-0.js";

// Minimal packed ASAR fixtures. The array form makes byte ordering explicit.
// An alias reuses a previous file's range without adding a second copy.
function asar(files) {
  const root = { files: {} },
    ranges = new Map(),
    data = [];
  let length = 0;
  for (const [name, value] of files) {
    const keys = name.split("/");
    const key = keys.pop();
    let node = root;
    for (const part of keys) node = node.files[part] ??= { files: {} };
    if (value.alias) {
      assert(ranges.has(value.alias));
      node.files[key] = ranges.get(value.alias);
    } else {
      const bytes = Buffer.from(value);
      node.files[key] = { size: bytes.length, offset: String(length) };
      data.push(bytes);
      length += bytes.length;
    }
    ranges.set(name, node.files[key]);
  }
  const json = Buffer.from(JSON.stringify(root));
  const header = Buffer.alloc(16 + Math.ceil(json.length / 4) * 4);
  header.writeUInt32LE(4, 0);
  header.writeUInt32LE(header.length - 8, 4);
  header.writeUInt32LE(header.length - 12, 8);
  header.writeUInt32LE(json.length, 12);
  json.copy(header, 16);
  return Buffer.concat([header, ...data]);
}

// A second reader checks the installer wire format, independent of verify().
function replay(original, stream) {
  assert.equal(stream.toString("ascii", 0, 4), "KZH1");
  const parts = [];
  let i = 4;
  while (stream[i] !== 0) {
    const opcode = stream[i++];
    if (opcode === 1) {
      const offset = stream.readUInt32LE(i),
        size = stream.readUInt32LE(i + 4);
      parts.push(original.subarray(offset, offset + size));
      i += 8;
    } else {
      assert.equal(opcode, 2);
      const size = stream.readUInt32LE(i);
      i += 4;
      parts.push(stream.subarray(i, i + size));
      i += size;
    }
  }
  assert.equal(i + 1, stream.length);
  return Buffer.concat(parts);
}

test("identical archives consist of one COPY and an end marker", () => {
  const src = asar([
    ["zero", ""],
    ["test", "abc"],
  ]);
  const { delta, stats } = generate(src, src);
  assert.equal(stats.copyCount, 1);
  assert.equal(stats.dataCount, 0);
  assert.deepEqual(stats.changed, []);
  assert.equal(delta.length, 14);
  assert.deepEqual(replay(src, delta), src);
  verify(src, src, delta);
});

test("Chinese replacements, file moves and shared ranges round-trip deterministically", () => {
  const binary = Buffer.from(Array.from({ length: 8192 }, (_, n) => n & 255));
  const common = "abcdefghijklmnopqrstuvwxyz".repeat(100);
  const src = asar([
    [MAIN, "one"],
    ["a", binary],
    [UI, "open" + common + "exit"],
    ["b", binary],
    [PAGE, "<div/>"],
    ["empty", ""],
  ]);
  const dest = asar([
    [PAGE, "<main>你好</main>"],
    ["b", binary],
    ["a", { alias: "b" }],
    ["empty", ""],
    [MAIN, "一"],
    [UI, "打开" + common + "退出"],
  ]);
  const { delta, stats } = generate(src, dest);
  assert.deepEqual(delta, generate(src, dest).delta);
  assert.deepEqual(replay(src, delta), dest);
  verify(src, dest, delta);
  assert.deepEqual([...stats.changed].sort(), [PAGE, MAIN, UI].sort());
  assert.equal(
    stats.copiedBytes + stats.metadataBytes + stats.uiLiteralBytes,
    dest.length,
  );
  assert(stats.uiLiteralBytes > 0 && stats.uiLiteralBytes < 128);
  assert(delta.length < binary.length);
});

test("inserting and removing a whole UI file body also works for zero-length files", () => {
  const a = asar([
    [MAIN, ""],
    [PAGE, "原文"],
  ]);
  const b = asar([
    [MAIN, "新内容"],
    [PAGE, ""],
  ]);
  for (const [original, localized] of [
    [a, b],
    [b, a],
  ]) {
    const { delta } = generate(original, localized);
    assert.deepEqual(replay(original, delta), localized);
    verify(original, localized, delta);
  }
});

test("disallow added, removed, renamed and modified non-UI files", () => {
  const src = asar([
    [MAIN, "hello"],
    ["lib/a.js", "a"],
  ]);
  assert.throws(() => generate(src, asar([[MAIN, "hello"]])), /file count/);
  assert.throws(
    () =>
      generate(
        src,
        asar([
          [MAIN, "hello"],
          ["lib/a.js", "a"],
          ["b", "b"],
        ]),
      ),
    /file count/,
  );
  assert.throws(
    () =>
      generate(
        src,
        asar([
          [MAIN, "hello"],
          ["lib/b.js", "a"],
        ]),
      ),
    /Unexpected target file/,
  );
  assert.throws(
    () =>
      generate(
        src,
        asar([
          [MAIN, "hello"],
          ["lib/a.js", "b"],
        ]),
      ),
    /outside UI/,
  );
  assert.throws(
    () =>
      generate(
        src,
        asar([
          [MAIN, "hello"],
          ["lib/a.js", { alias: MAIN }],
        ]),
      ),
    /outside UI/,
  );
});

test("reject a large unaligned edit even inside an allowed UI asset", () => {
  const src = asar([[MAIN, "a".repeat(20000)]]);
  const dest = asar([[MAIN, "b".repeat(20000)]]);
  assert.throws(() => generate(src, dest), /large change/);
});

test("reject invalid or incomplete archive layouts and extra data", () => {
  const good = asar([[MAIN, "hello"]]);
  assert.throws(() => generate(Buffer.alloc(3), good), /archive length/);
  assert.throws(() => generate(good, Buffer.alloc(32)), /header/);
  assert.throws(() => generate(good, good.subarray(0, -1)), /range/);
  assert.throws(
    () => generate(good, Buffer.concat([good, Buffer.from([0])])),
    /trailer/,
  );
});

test("detect corrupted data, wrong sources, invalid opcodes and broken framing", () => {
  const src = asar([[MAIN, "abc"]]),
    dest = asar([[MAIN, "xyz"]]);
  const { delta } = generate(src, dest);
  const mutate = (pos, value) => {
    const broken = Buffer.from(delta);
    broken[pos] = value;
    return broken;
  };
  assert.throws(() => verify(src, dest, mutate(0, 0)), /signature/);
  assert.throws(() => verify(src, dest, mutate(4, 3)), /opcode/);
  assert.throws(() => verify(src, dest, mutate(4, 0)), /Trailing/);
  assert.throws(
    () => verify(src, dest, mutate(delta.length - 2, 0)),
    /mismatch/,
  );
  assert.throws(() => verify(src, dest, delta.subarray(0, -1)), /terminator/);
  assert.throws(() => verify(src, dest, delta.subarray(0, -2)), /range/);
  assert.throws(
    () => verify(src, dest, Buffer.concat([delta, Buffer.from([1])])),
    /Trailing/,
  );
  assert.throws(
    () => verify(Buffer.alloc(src.length), dest, delta),
    /mismatch/,
  );
  assert.throws(() => verify(src, dest, Buffer.from("KZH1\0")), /size/);
});

test("reject out-of-bounds and empty COPY or DATA instructions", () => {
  const src = asar([[MAIN, "abc"]]);
  for (const bytes of [
    [1, 255, 255, 255, 255, 1, 0, 0, 0, 0],
    [1, 0, 0, 0, 0, 0, 0, 0, 0, 0],
    [2, 255, 255, 255, 255, 0],
    [2, 0, 0, 0, 0, 0],
  ]) {
    const bad = Buffer.concat([Buffer.from("KZH1"), Buffer.from(bytes)]);
    assert.throws(() => verify(src, src, bad), /range/);
  }
});

test("Only an explicitly supplied, data-only locale module may be added to the archive", () => {
  const name = require("../tools/version.cjs").catalog;
  const { serialize } = require("../tools/catalog.cjs");
  const catalog = serialize({
    languages: { "en-US": ["English"] },
    messages: { "fr-FR": { Confirm: "Confirmer" } },
  });
  const source = asar([[MAIN, "source"]]),
    target = asar([
      [MAIN, "source"],
      [name, catalog],
    ]);
  const { delta, stats } = generate(source, target, catalog);
  assert.deepEqual(stats.changed, [name]);
  assert.equal(stats.catalogBytes, catalog.length);
  verify(source, target, delta);
  assert.throws(() => generate(source, target));
  assert.throws(() =>
    generate(source, target, Buffer.from("export default {bad};\\n")),
  );
  assert.throws(() =>
    generate(source, target, serialize({ languages: {}, messages: {} })),
  );
  assert.throws(() =>
    generate(
      source,
      asar([
        [MAIN, "source"],
        ["evil.js", catalog],
      ]),
      catalog,
    ),
  );
});
