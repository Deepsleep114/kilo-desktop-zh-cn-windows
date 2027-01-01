"use strict";
const fs = require("node:fs");
const path = require("node:path");
const assert = require("node:assert/strict");
const { sha } = require("./source.cjs");
const { version: upstream } = require("./version.cjs");
const { version } = require("../package.json");
const id = version.match(/^(\d+\.\d+\.\d+)-intl\.([1-9]\d*)$/);
assert(id && id[1] === upstream, "Invalid localization version");
const revision = "r" + id[2];
const filename =
  "Kilo-Desktop-Multilingual-" +
  upstream +
  "-" +
  revision +
  "-win-x64-Setup.exe";
const pointer = "current-" + version + ".txt";
function fingerprint(base, names) {
  const parts = [];
  function add(name) {
    const file = path.join(base, name),
      st = fs.lstatSync(file);
    assert(!st.isSymbolicLink(), "Unexpected link: " + name);
    if (st.isDirectory()) {
      for (const child of fs.readdirSync(file).sort()) add(name + "/" + child);
    } else {
      assert(st.isFile(), "Not a regular file: " + name);
      parts.push(JSON.stringify([name, sha(fs.readFileSync(file))]));
    }
  }
  for (const name of names) add(name);
  return sha(parts.join("\n"));
}
function receipt(root, build) {
  return {
    version,
    inputs: fingerprint(root, [
      "package.json",
      "package-lock.json",
      "NOTICE.md",
      "installer",
      "licenses",
      "runtime",
      "locales",
      "tools",
    ]),
    payload: fingerprint(build, ["payload"]),
  };
}
// A legacy pointer may refer to an earlier localization of exactly the
// same Kilo version. Never use it to pick the current release's payload.
function plan(root) {
  const cache = path.join(root, ".cache"),
    file = path.join(cache, pointer);
  assert(
    fs.existsSync(file),
    "Missing " + pointer + " — run npm run build first.",
  );
  const stage = fs.readFileSync(file, "utf8").trim();
  assert(/^build-[a-zA-Z0-9]{6}$/.test(stage), "Unexpected stage name");
  const build = path.join(cache, stage);
  assert(!fs.lstatSync(build).isSymbolicLink(), "Linked build folder");
  const stats = JSON.parse(
    fs.readFileSync(path.join(build, "stats.json"), "utf8"),
  );
  assert.equal(
    stats.release?.version,
    version,
    "Wrong release. Rebuild before packaging.",
  );
  const manifest = receipt(root, build);
  assert.equal(
    manifest.inputs,
    stats.release.inputs,
    "Stale source files. Rebuild before packaging.",
  );
  assert.equal(
    manifest.payload,
    stats.release.payload,
    "Stale payload. Rebuild before packaging.",
  );
  const dest = path.join("dist", revision);
  return { stage, dest, filename, version, expected: stats.output };
}
if (require.main === module)
  console.log(JSON.stringify(plan(path.resolve(__dirname, ".."))));
module.exports = { receipt, plan, version, filename, revision, pointer };
