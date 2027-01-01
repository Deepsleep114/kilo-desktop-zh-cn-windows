"use strict";
// Isolated fixtures exercise the same --prepare command with real Windows
// bsdtar, small ZIP files and no downloads or writes outside a test folder.
const fs = require("node:fs");
const path = require("node:path");
const os = require("node:os");
const { spawnSync, execFileSync } = require("node:child_process");
const { test } = require("node:test");
const assert = require("node:assert/strict");
const { sha } = require("../tools/source.cjs");
const win = (title, run) =>
  test(title, { skip: process.platform !== "win32" }, run);
function fixture(t) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "Kilo 中文 R2-"));
  t.after(() =>
    fs.rmSync(root, { recursive: true, force: true, maxRetries: 4 }),
  );
  const cache = path.join(root, ".cache");
  const shadow = path.join(root, "other tools");
  const target = path.join(cache, "x64");
  const archive = path.join(cache, "package.zip");
  const data = Buffer.from("synthetic app fixture");
  const entry = path.join("lib", "net45", "resources", "app.asar");
  const tar = path.join(process.env.SystemRoot, "System32", "tar.exe");
  fs.mkdirSync(shadow, { recursive: true });
  fs.mkdirSync(cache);
  fs.mkdirSync(path.join(root, path.dirname(entry)), { recursive: true });
  fs.writeFileSync(path.join(root, entry), data);
  // A non-executable placeholder must never be launched via PATH.
  fs.writeFileSync(path.join(shadow, "tar.exe"), "NOT AN EXECUTABLE");
  execFileSync(tar, ["-a", "-cf", archive, "-C", root, "lib"], {
    windowsHide: true,
  });
  for (const f of ["upstream.cjs", "source.cjs"]) {
    fs.mkdirSync(path.join(root, "tools"), { recursive: true });
    fs.copyFileSync(
      path.join(__dirname, "../tools", f),
      path.join(root, "tools", f),
    );
  }
  function run({
    digest = sha(data),
    pkg = sha(fs.readFileSync(archive)),
  } = {}) {
    const cfg = {
      package: "package.zip",
      packageSHA256: pkg,
      archiveSHA256: digest,
      version: "1.0.4",
    };
    fs.writeFileSync(
      path.join(root, "tools/version.cjs"),
      "module.exports=" + JSON.stringify(cfg),
    );
    const env = Object.fromEntries(
      Object.entries(process.env).filter(([k]) => k.toUpperCase() !== "PATH"),
    );
    const r = spawnSync(process.execPath, ["tools/upstream.cjs", "--prepare"], {
      cwd: root,
      env: { ...env, PATH: shadow },
      encoding: "utf8",
      timeout: 20000,
      windowsHide: true,
    });
    assert.ifError(r.error);
    assert(
      !fs.readdirSync(cache).some((s) => s.startsWith("original-")),
      "staging folder leaked",
    );
    return r;
  }
  return {
    cache,
    archive,
    target,
    shadow,
    dest: path.join(target, entry),
    data,
    run,
  };
}
win(
  "prepare uses System32 bsdtar with a competing PATH entry and Unicode/spaced paths",
  (t) => {
    const f = fixture(t),
      r = f.run();
    assert.equal(r.status, 0, r.stderr);
    assert.deepEqual(fs.readFileSync(f.dest), f.data);
  },
);
win(
  "prepare refuses an unverified existing directory and leaves it intact",
  (t) => {
    const f = fixture(t);
    assert.equal(f.run().status, 0);
    fs.writeFileSync(f.dest, "existing");
    const result = f.run();
    assert.equal(result.status, 1);
    assert.match(result.stderr, /Unrecognized local folder/);
    assert.equal(fs.readFileSync(f.dest, "utf8"), "existing");
  },
);
win(
  "prepare checks package and extracted content before promoting the folder",
  (t) => {
    const f = fixture(t);
    assert.match(f.run({ pkg: "wrong" }).stderr, /Unexpected official package/);
    assert.match(
      f.run({ digest: "wrong" }).stderr,
      /Extracted app.asar SHA-256 mismatch/,
    );
    assert(!fs.existsSync(f.target));
    fs.writeFileSync(f.archive, "not a ZIP archive");
    assert.equal(f.run().status, 1);
    assert(!fs.existsSync(f.target));
  },
);
win("missing system tar does not trigger a PATH fallback", (t) => {
  const { resolveTar } = require("../tools/upstream.cjs");
  const f = fixture(t);
  assert.throws(() => resolveTar(f.shadow), /System bsdtar not found/);
  assert.equal(
    resolveTar(),
    path.join(process.env.SystemRoot, "System32", "tar.exe"),
  );
  assert(!fs.existsSync(f.target));
});
