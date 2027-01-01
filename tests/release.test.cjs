"use strict";
const test = require("node:test"),
  assert = require("node:assert/strict");
const fs = require("node:fs"),
  path = require("node:path"),
  os = require("node:os");
const {
  receipt,
  plan,
  version,
  pointer,
  revision,
  filename,
} = require("../tools/release.cjs");
function fixture(t) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "intl-release-"));
  t.after(() =>
    fs.rmSync(root, { recursive: true, force: true, maxRetries: 4 }),
  );
  const write = (name, value) => {
    const file = path.join(root, name);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, value);
  };
  for (const name of [
    "package.json",
    "package-lock.json",
    "NOTICE.md",
    "installer/test.cs",
    "licenses/test",
    "locales/test.json",
    "runtime/test",
    "tools/test",
  ])
    write(name, "fixture");
  write(".cache/current.txt", "build-OLD123");
  write("dist/SHA256SUMS.txt", "protected");
  write(".cache/build-ABC123/payload/app.delta", "v2");
  const release = receipt(root, path.join(root, ".cache/build-ABC123"));
  const seal = (meta = release) => {
    write(".cache/" + pointer, "build-ABC123");
    write(
      ".cache/build-ABC123/stats.json",
      JSON.stringify({ release: meta, output: "test" }),
    );
  };
  return { root, write, release, seal };
}
test("R2 ignores the old R1 pointer and keeps its build, installer and sums separate", (t) => {
  const { root, seal } = fixture(t);
  assert.throws(() => plan(root), /npm run build/);
  seal();
  const p = plan(root);
  assert.equal(p.version, version);
  assert.equal(p.dest, path.join("dist", revision));
  assert.equal(p.filename, filename);
  assert.equal(
    fs.readFileSync(path.join(root, "dist/SHA256SUMS.txt"), "utf8"),
    "protected",
  );
});
test("stale stages, changed translations and mismatched deltas stop packaging", (t) => {
  const { root, write, seal, release } = fixture(t);
  seal({ ...release, version: "1.0.3-zh.2" });
  assert.throws(() => plan(root), /Wrong release/);
  seal();
  write("locales/test.json", "changed");
  assert.throws(() => plan(root), /Stale source/);
  write("locales/test.json", "fixture");
  write(".cache/build-ABC123/payload/app.delta", "changed");
  assert.throws(() => plan(root), /Stale payload/);
  write(".cache/" + pointer, "../build-ABC123");
  assert.throws(() => plan(root), /stage name/);
});
