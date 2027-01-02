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
  write(".cache/current-1.0.4-intl.2.txt", "build-OLD222");
  write("dist/r2/SHA256SUMS.txt", "previous release");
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
test("R3 ignores R1 and R2 pointers and keeps its build and checksums separate", (t) => {
  const { root, seal } = fixture(t);
  assert.throws(() => plan(root), /npm run build/);
  seal();
  const p = plan(root);
  assert.equal(p.version, version);
  assert.equal(p.dest, path.join("dist", revision));
  assert.equal(p.filename, filename);
  assert.notEqual(p.dest, path.join("dist", "r2"));
  assert.equal(
    fs.readFileSync(path.join(root, "dist/r2/SHA256SUMS.txt"), "utf8"),
    "previous release",
  );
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

test("installer identity, default directory and locked package use the current revision", () => {
  const upstream = require("../tools/version.cjs").version;
  const lock = require("../package-lock.json");
  assert.equal(lock.version, version);
  assert.equal(lock.packages[""].version, version);
  const windowsVersion = upstream + "." + revision.slice(1);
  const read = (file) => fs.readFileSync(path.join(__dirname, "../installer", file), "utf8");
  const program = read("Program.cs");
  for (const attr of ["AssemblyVersion", "AssemblyFileVersion"])
    assert.ok(program.includes(attr + '("' + windowsVersion + '")'), attr);
  assert.ok(read("app.manifest").includes('<assemblyIdentity version="' + windowsVersion + '"'));
  assert.ok(read("Engine.cs").includes('"Kilo-Intl-' + upstream + "-" + revision + '"'));
  assert.equal(pointer, "current-" + version + ".txt");
  assert.equal(filename, "Kilo-Desktop-Multilingual-" + upstream + "-" + revision + "-win-x64-Setup.exe");
});
