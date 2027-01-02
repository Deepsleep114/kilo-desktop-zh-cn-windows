"use strict";
const { execFileSync } = require("node:child_process");
const fs = require("node:fs");
const path = require("node:path");
const assert = require("node:assert/strict");
const { sha } = require("./source.cjs");
const version = require("./version.cjs");
const repo = "Kilo-Org/kilo-desktop";
const download =
  "https://github.com/" +
  repo +
  "/releases/download/v" +
  version.version +
  "/" +
  version.package;
function status(latest) {
  assert(
    latest?.tag_name && Array.isArray(latest.assets),
    "Expected release metadata",
  );
  const current = latest.tag_name === "v" + version.version;
  const asset = latest.assets.find((a) => a.name === version.package);
  const matches =
    !!asset &&
    asset.digest === "sha256:" + version.packageSHA256 &&
    asset.browser_download_url === download;
  return {
    supported: version.version,
    latest: latest.tag_name,
    current,
    verifiedAsset: current && matches,
    next: !current
      ? "Review upstream changes and extract candidates. Existing installers remain pinned."
      : !matches
        ? "Stop: unexpected release metadata."
        : "Compatible x64 package metadata.",
  };
}
function resolveTar(
  sysRoot = process.env.SystemRoot || process.env.WINDIR || "C:\\Windows",
) {
  const sysTar = path.win32.join(sysRoot, "System32", "tar.exe");
  if (!fs.existsSync(sysTar)) {
    throw new Error(
      "System bsdtar not found at " +
        sysTar +
        ". Refusing to fall back to an unknown PATH tar.exe; install Windows bsdtar or extract the verified nupkg manually to .cache/x64.",
    );
  }
  return sysTar;
}
function fetchOriginal() {
  const root = path.resolve(__dirname, "../.cache");
  fs.mkdirSync(root, { recursive: true });
  const archive = path.join(root, version.package),
    destination = path.join(root, "x64");
  if (!fs.existsSync(archive)) {
    const tmp = fs.mkdtempSync(path.join(root, "fetch-")),
      file = path.join(tmp, "package.part");
    try {
      execFileSync(
        "curl.exe",
        [
          "-fsSL",
          "--proto",
          "=https",
          "--proto-redir",
          "=https",
          "--retry",
          "3",
          "--max-time",
          "1800",
          "-o",
          file,
          download,
        ],
        { stdio: "inherit" },
      );
      assert.equal(
        sha(fs.readFileSync(file)),
        version.packageSHA256,
        "Unexpected official package SHA-256",
      );
      fs.copyFileSync(file, archive, fs.constants.COPYFILE_EXCL);
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true, maxRetries: 4 });
    }
  }
  assert.equal(
    sha(fs.readFileSync(archive)),
    version.packageSHA256,
    "Unexpected official package SHA-256",
  );
  if (!fs.existsSync(destination)) {
    const tarExe = resolveTar();
    const tmp = fs.mkdtempSync(path.join(root, "original-"));
    try {
      execFileSync(tarExe, ["-xf", archive, "-C", tmp], { stdio: "inherit" });
      const tmpAsar = path.join(tmp, "lib", "net45", "resources", "app.asar");
      assert(
        fs.existsSync(tmpAsar),
        "Extracted package is missing lib/net45/resources/app.asar",
      );
      assert.equal(
        sha(fs.readFileSync(tmpAsar)),
        version.archiveSHA256,
        "Extracted app.asar SHA-256 mismatch",
      );
      fs.renameSync(tmp, destination);
    } catch (err) {
      fs.rmSync(tmp, { recursive: true, force: true });
      throw err;
    }
  }
  const src = path.join(destination, "lib/net45");
  assert.equal(
    sha(fs.readFileSync(path.join(src, "resources/app.asar"))),
    version.archiveSHA256,
    "Unrecognized local folder. Select a clean source.",
  );
  console.log("Verified package and ASAR", src);
}
if (require.main === module) {
  const args = process.argv.slice(2);
  if (args.length === 1 && args[0] === "--prepare") fetchOriginal();
  else {
    assert.equal(
      args.length,
      0,
      "Use npm run upstream or npm run upstream -- --prepare",
    );
    const info = execFileSync(
      "curl.exe",
      [
        "--proto",
        "=https",
        "--proto-redir",
        "=https",
        "--max-time",
        "45",
        "-fsSL",
        "https://api.github.com/repos/" + repo + "/releases/latest",
      ],
      { encoding: "utf8", maxBuffer: 4 * 1024 * 1024 },
    );
    const result = status(JSON.parse(info));
    console.log(JSON.stringify(result, null, 2));
    if (!result.verifiedAsset) process.exitCode = 2;
  }
}
module.exports = { status, download, resolveTar };
