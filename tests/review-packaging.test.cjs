"use strict";
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { spawnSync } = require("node:child_process");
const { receipt, pointer } = require("../tools/release.cjs");

const windows = { skip: process.platform !== "win32" || process.arch !== "x64" };
function fixture(t) {
  // Resolve build dependencies from the parent project, never its installer or cache.
  const cache = path.resolve(__dirname, "../.cache");
  fs.mkdirSync(cache, { recursive: true });
  const cwd = fs.mkdtempSync(path.join(cache, "stage-test-"));
  t.after(() => fs.rmSync(cwd, { recursive: true, force: true, maxRetries: 4 }));
  for (const name of [
    "tools", "installer", "locales", "licenses", "runtime",
    "package.json", "package-lock.json", "NOTICE.md",
  ]) {
    fs.cpSync(path.resolve(__dirname, "..", name), path.join(cwd, name), {
      recursive: true,
    });
  }
  const stage = path.join(cwd, ".cache/build-ABC123");
  const payload = path.join(stage, "payload");
  fs.mkdirSync(payload, { recursive: true });
  fs.writeFileSync(path.join(payload, "app.delta"), "test");
  fs.writeFileSync(path.join(cwd, ".cache", pointer), path.basename(stage));
  function seal() {
    fs.writeFileSync(
      path.join(stage, "stats.json"),
      JSON.stringify({ release: receipt(cwd, stage), output: "test" }),
    );
  }
  function run(file, args) {
    const result = spawnSync(file, args, {
      cwd, encoding: "utf8", windowsHide: true, timeout: 30000,
      env: { ...process.env, KILO_SOURCE: path.join(cwd, "missing") },
    });
    assert.ifError(result.error);
    return result;
  }
  function pack() {
    return run("powershell.exe", ["-NoProfile", "-File", "tools/package.ps1"]);
  }
  return { cwd, stage, payload, seal, run, pack };
}

test("a failed build preserves the previous stage and pointer", windows, (t) => {
  const { cwd, run } = fixture(t);
  const r = run(process.execPath, ["tools/build.mjs"]);
  assert.notEqual(r.status, 0);
  assert.match(r.stderr, /ENOENT.*app\.asar/);
  const cache = path.join(cwd, ".cache");
  assert.equal(fs.readFileSync(path.join(cache, pointer), "utf8"), "build-ABC123");
  assert.deepEqual(fs.readdirSync(cache).sort(), ["build-ABC123", pointer].sort());
});

test("packaging ignores another writer's part and rejects a stale ZIP", windows, (t) => {
  const { stage, payload, pack, seal } = fixture(t);
  const other = path.join(stage, "payload.zip.part");
  fs.writeFileSync(other, "other");
  seal();
  const first = pack();
  assert.equal(first.status, 0, first.stderr);
  assert.equal(fs.readFileSync(other, "utf8"), "other");
  fs.writeFileSync(path.join(payload, "app.delta"), "changed");
  seal();
  const stale = pack();
  assert.notEqual(stale.status, 0);
  assert.match(stale.stderr, /Stale ZIP content: app\.delta/);
});

test("packaging removes its own partial archive on failure", windows, (t) => {
  const { stage, payload, pack, seal } = fixture(t);
  fs.writeFileSync(path.join(payload, "unexpected.txt"), "bad");
  seal();
  const r = pack();
  assert.notEqual(r.status, 0);
  assert.match(r.stderr, /Unexpected file: unexpected\.txt/);
  assert.deepEqual(fs.readdirSync(stage).sort(), ["payload", "stats.json"]);
});
