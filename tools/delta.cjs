#!/usr/bin/env node
"use strict";

// Generate a KZH1 stream for the Windows installer. No external dependencies.
// COPY takes an absolute source offset and length, DATA takes a length and
// literal bytes. Every integer following an opcode is an unsigned LE uint32.
const fs = require("node:fs");
const { resolve } = require("node:path");
const assert = require("node:assert/strict");

const COPY = 1;
const DATA = 2;
const MAGIC = Buffer.from("KZH1");
const ANCHOR = 16;
const MAX_RESYNC = 16 * 1024;
const MAX_INSERTED = 2 * 1024 * 1024;
const CATALOG = require("./version.cjs").catalog;
const MAX_CATALOG = 5 * 1024 * 1024;
const UI_ASSETS =
  /^\.vite\/(?:build\/(?:app\.js|preload\.cjs)|renderer\/main_window\/(?:index\.html|assets\/index-[a-zA-Z0-9_-]+\.js))$/;

function archive(bytes) {
  assert(
    bytes.length >= 16 && bytes.length <= 0xffffffff,
    "Unsupported archive length",
  );
  const start = 8 + bytes.readUInt32LE(4);
  const jsonEnd = 16 + bytes.readUInt32LE(12);
  assert(
    bytes.readUInt32LE(0) === 4 && jsonEnd <= start && start <= bytes.length,
    "Invalid ASAR header",
  );
  const entries = new Map();
  function walk(directory, parent) {
    for (const [name, entry] of Object.entries(directory.files)) {
      const path = parent + name;
      if (entry.files) {
        walk(entry, path + "/");
      } else if (!entry.unpacked && !entry.link) {
        const offset = start + Number(entry.offset);
        const size = entry.size;
        assert(
          Number.isSafeInteger(offset) &&
            offset >= start &&
            Number.isSafeInteger(size) &&
            size >= 0 &&
            offset + size <= bytes.length,
          "Invalid ASAR file range: " + path,
        );
        assert(!entries.has(path), "Duplicate file: " + path);
        entries.set(path, { offset, size });
      }
    }
  }
  walk(JSON.parse(bytes.toString("utf8", 16, jsonEnd)), "");
  return { start, entries };
}

// Search only around the current edit. The short keys are just a prefilter:
// always compare the complete anchor before copying anything.
function align(a, b, x, y, endA, endB) {
  const left = new Map(),
    right = new Map();
  const tailA = endA - x;
  const tailB = endB - y;
  const limit = Math.min(MAX_RESYNC, Math.max(tailA, tailB) - ANCHOR);
  const key = (bytes, pos) =>
    bytes.readUInt32LE(pos) ^ bytes.readUInt32LE(pos + 12);
  for (let i = 0; i <= limit; i++) {
    const u = x + i,
      v = y + i;
    if (u + ANCHOR <= endA) {
      const k = key(a, u);
      const j = right.get(k);
      if (j !== undefined && !a.compare(b, j, j + ANCHOR, u, u + ANCHOR))
        return [u, j];
      left.set(k, u);
    }
    if (v + ANCHOR <= endB) {
      const k = key(b, v);
      const j = left.get(k);
      if (j !== undefined && !a.compare(b, v, v + ANCHOR, j, j + ANCHOR))
        return [j, v];
      right.set(k, v);
    }
  }
  assert(
    tailA <= MAX_RESYNC && tailB <= MAX_RESYNC,
    "Unexpected large change in UI bytes",
  );
  return [endA, endB];
}

function generate(source, target, catalog) {
  const before = archive(source),
    after = archive(target);
  const ops = [],
    changed = [];
  let inserted = 0,
    catalogSize = 0;
  if (catalog) {
    assert(
      Buffer.isBuffer(catalog) &&
        !before.entries.has(CATALOG) &&
        after.entries.has(CATALOG),
    );
    const js = catalog.toString("utf8");
    assert(js.startsWith("export default ") && js.endsWith(";\n"));
    const parsed = JSON.parse(js.slice("export default ".length, -2));
    assert(parsed.languages && parsed.messages);
    assert(catalog.length > 0 && catalog.length <= MAX_CATALOG);
    catalogSize = catalog.length;
  }
  function emit(type, pos, length, isCatalog = false) {
    if (!length) return;
    if (type === DATA) {
      inserted += length;
      assert(inserted <= MAX_INSERTED + catalogSize, "Literal budget exceeded");
    }
    const prev = ops.at(-1);
    if (
      !isCatalog &&
      prev &&
      !prev.isCatalog &&
      prev.type === type &&
      prev.pos + prev.length === pos
    ) {
      prev.length += length;
    } else {
      ops.push({ type, pos, length, isCatalog });
    }
    if (type === DATA && !isCatalog)
      assert(ops.at(-1).length <= MAX_RESYNC, "Oversized literal");
  }

  function diff(x, y, endA, endB) {
    while (y < endB) {
      const pos = x;
      while (x < endA && y < endB && source[x] === target[y]) {
        x++;
        y++;
      }
      emit(COPY, pos, x - pos);
      if (y === endB) break;
      const [nextX, nextY] = align(source, target, x, y, endA, endB);
      emit(DATA, y, nextY - y);
      x = nextX;
      y = nextY;
    }
  }

  diff(0, 0, before.start, after.start);
  const metadataBytes = inserted;
  assert.equal(
    before.entries.size + (catalog ? 1 : 0),
    after.entries.size,
    "Packed file count changed",
  );
  // A repack may reorder files or share identical file ranges. Check every
  // path, but emit a shared byte range only once, in its destination order.
  const ranges = new Map();
  for (const [name, dest] of after.entries) {
    if (name === CATALOG && catalog) {
      assert(
        !ranges.has(dest.offset) &&
          dest.size === catalogSize &&
          target.subarray(dest.offset, dest.offset + dest.size).equals(catalog),
        "Catalog mismatch",
      );
      ranges.set(dest.offset, { dest, isCatalog: true });
      changed.push(name);
      continue;
    }
    const src = before.entries.get(name);
    assert(src, "Unexpected target file: " + name);
    const same =
      src.size === dest.size &&
      !source.compare(
        target,
        dest.offset,
        dest.offset + dest.size,
        src.offset,
        src.offset + src.size,
      );
    if (!same) {
      assert(
        UI_ASSETS.test(name),
        "Unexpected change outside UI assets: " + name,
      );
      changed.push(name);
    }
    if (!dest.size) continue;
    const previous = ranges.get(dest.offset);
    assert(!previous?.isCatalog, "Catalog alias");
    if (previous)
      assert.equal(
        previous.dest.size,
        dest.size,
        "Overlapping ASAR file ranges",
      );
    if (!previous || same) ranges.set(dest.offset, { src, dest, same });
  }
  let next = after.start;
  for (const { src, dest, same, isCatalog } of [...ranges.values()].sort(
    (a, b) => a.dest.offset - b.dest.offset,
  )) {
    assert.equal(dest.offset, next, "Unaccounted bytes in localized archive");
    if (isCatalog) emit(DATA, dest.offset, dest.size, true);
    else if (same) emit(COPY, src.offset, src.size);
    else
      diff(
        src.offset,
        dest.offset,
        src.offset + src.size,
        dest.offset + dest.size,
      );
    next += dest.size;
  }
  assert.equal(next, target.length, "Unexpected ASAR trailer");

  const copyCount = ops.filter((o) => o.type === COPY).length;
  const dataCount = ops.length - copyCount;
  const delta = Buffer.alloc(5 + 9 * copyCount + 5 * dataCount + inserted);
  let p = MAGIC.copy(delta);
  let longestLiteral = 0;
  for (const op of ops) {
    delta[p++] = op.type;
    if (op.type === COPY) p = delta.writeUInt32LE(op.pos, p);
    p = delta.writeUInt32LE(op.length, p);
    if (op.type === DATA) {
      p += target.copy(delta, p, op.pos, op.pos + op.length);
      longestLiteral = Math.max(longestLiteral, op.length);
    }
  }
  delta[p++] = 0;
  assert.equal(p, delta.length);
  return {
    delta,
    stats: {
      sourceBytes: source.length,
      targetBytes: target.length,
      deltaBytes: delta.length,
      copyCount,
      dataCount,
      copiedBytes: target.length - inserted,
      metadataBytes,
      uiLiteralBytes: inserted - metadataBytes - catalogSize,
      catalogBytes: catalogSize,
      longestLiteral,
      changed,
    },
  };
}

// Replay the actual wire format, comparing every output byte with the local
// build without allocating a second copy of the entire target archive.
function verify(source, target, delta) {
  assert(delta.subarray(0, 4).equals(MAGIC), "Invalid KZH1 signature");
  let p = MAGIC.length,
    out = 0;
  while (p < delta.length) {
    const op = delta[p++];
    if (op === 0) {
      assert.equal(p, delta.length, "Trailing delta bytes");
      assert.equal(out, target.length, "Incorrect reconstructed size");
      return;
    }
    assert(op === COPY || op === DATA, "Invalid opcode");
    const bytes = op === COPY ? source : delta;
    const from = op === COPY ? delta.readUInt32LE(p) : p + 4;
    if (op === COPY) p += 4;
    const length = delta.readUInt32LE(p);
    p += 4;
    assert(
      length && from + length <= bytes.length && out + length <= target.length,
      "Invalid delta range",
    );
    assert.equal(
      bytes.compare(target, out, out + length, from, from + length),
      0,
      "Reconstruction mismatch at byte " + out,
    );
    out += length;
    if (op === DATA) p += length;
  }
  throw new Error("Missing terminator");
}

if (require.main === module) {
  const paths = process.argv.slice(2).map((p) => resolve(p));
  assert(
    paths.length === 3,
    "Usage: node tools/delta.cjs original.asar localized.asar output.delta",
  );
  const [original, localized, output] = paths;
  const source = fs.readFileSync(original),
    target = fs.readFileSync(localized);
  const { delta, stats } = generate(source, target);
  verify(source, target, delta);
  // Refuse to clobber either input, a symlink, or an existing artifact.
  fs.writeFileSync(output, delta, { flag: "wx" });
  console.log(JSON.stringify({ ...stats, verified: true }, null, 2));
}

module.exports = { generate, verify };
