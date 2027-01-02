"use strict";
// Runs only on demand after packaging. All writes stay in a unique test
// directory. No desktop shortcuts, protocol changes or application launches.
const fs = require("node:fs");
const path = require("node:path");
const assert = require("node:assert/strict");
const { execFileSync } = require("node:child_process");
const source = require("./source.cjs");
const version = require("./version.cjs");
const base = path.resolve(__dirname, "..");
const cache = path.join(base, ".cache");
const release = require("./release.cjs").plan(base);
const installer = path.join(base, release.dest, release.filename);
const checksum = fs
  .readFileSync(path.join(base, release.dest, "SHA256SUMS.txt"), "utf8")
  .trim();
assert.equal(
  checksum,
  source.sha(fs.readFileSync(installer)) + "  " + release.filename,
  "Installer checksum mismatch",
);
const packageFile = path.join(cache, version.package);
assert.equal(source.sha(fs.readFileSync(packageFile)), version.packageSHA256);
const directory = source.official();
const sourceApp = path.join(directory, "resources/app.asar");
function install(src, dst, id, status = 0) {
  let exit = 0;
  try {
    execFileSync(installer, ["--install", src, dst, id], {
      timeout: 480000,
      windowsHide: true,
    });
  } catch (error) {
    if (!error.status) throw error;
    exit = error.status;
    if (status !== exit) console.error(error.stderr?.toString("utf8"));
  }
  assert.equal(exit, status, id + " exit code");
  if (status === 0) {
    const archive = path.join(dst, "resources/app.asar");
    assert.equal(source.sha(fs.readFileSync(archive)), release.expected);
    assert.equal(
      fs.readFileSync(path.join(dst, "initial-language.txt"), "utf8").trim(),
      id,
    );
    assert(!fs.existsSync(path.join(dst, "source.tmp")));
    assert(fs.existsSync(path.join(dst, "Kilo-Intl.exe")));
    console.log("Verified installation", id, release.expected);
  }
  assert(
    !fs.readdirSync(temp).some((k) => k.startsWith(".kintl-")),
    "Stage not cleaned up",
  );
}
const temp = fs.mkdtempSync(path.join(cache, "qa-"));
try {
  assert.equal(source.sha(fs.readFileSync(sourceApp)), version.archiveSHA256);
  const a = path.join(temp, "应用 A"),
    b = path.join(temp, "Kilo B");
  const wrong = path.join(temp, "wrong.nupkg");
  fs.writeFileSync(wrong, "not a release");
  install(wrong, a, "zh-CN", 1);
  install(packageFile, a, "xx", 2);
  install(directory, path.join(directory, "nested"), "auto", 1);
  assert(!fs.existsSync(a));
  const broken = path.join(temp, "missing");
  fs.mkdirSync(path.join(broken, "resources"), { recursive: true });
  fs.copyFileSync(sourceApp, path.join(broken, "resources/app.asar"));
  install(broken, a, "fr-FR", 1);
  assert(!fs.existsSync(a));
  install(packageFile, a, "zh-CN");
  install(packageFile, a, "de-DE", 1);
  assert.equal(
    fs.readFileSync(path.join(a, "initial-language.txt"), "utf8").trim(),
    "zh-CN",
  );
  install(directory, b, "ru-RU");
  assert.equal(source.sha(fs.readFileSync(sourceApp)), version.archiveSHA256);
  console.log(
    "Package, directory, invalid source, missing resources rollback, nested and existing paths, invalid locale: PASS",
  );
} finally {
  if (
    path.dirname(temp) === cache &&
    /^qa-[a-zA-Z0-9]{6}$/.test(path.basename(temp)) &&
    !fs.lstatSync(temp).isSymbolicLink() &&
    fs.realpathSync.native(temp).toLowerCase() === temp.toLowerCase()
  )
    fs.rmSync(temp, {
      recursive: true,
      force: true,
      maxRetries: 4,
      retryDelay: 250,
    });
}
