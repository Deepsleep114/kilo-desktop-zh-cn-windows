// Run from the project root. All intermediate binaries stay in .cache.
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { Readable } from "node:stream";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import * as asar from "@electron/asar";
import { packager } from "@electron/packager";
import { flipFuses, FuseVersion, getCurrentFuseWire } from "@electron/fuses";
import sources from "./source.cjs";
import integration from "./integrate.cjs";
import version from "./version.cjs";
import release from "./release.cjs";
import patches from "./delta.cjs";

const { sha, official, list } = sources,
  root = fileURLToPath(new URL("../", import.meta.url));
process.chdir(root);
assert(
  process.platform === "win32" && process.arch === "x64",
  "This builder requires x64 Windows.",
);
const source = official(),
  input = path.join(source, "resources", "app.asar");
const baseHash = version.archiveSHA256,
  resourceHash = version.resourceSHA256;
const cache = path.resolve(".cache");
fs.mkdirSync(cache, { recursive: true });
const build = fs.mkdtempSync(path.join(cache, "build-"));
try {
  const payload = path.join(build, "payload");
  const raw = fs.readFileSync(input);
  assert.equal(
    raw.length,
    version.archiveSize,
    "Unexpected ASAR version or CPU architecture",
  );
  const pe = fs.openSync(path.join(source, "kilo-desktop.exe"), "r");
  try {
    const block = Buffer.alloc(4096);
    assert.equal(fs.readSync(pe, block, 0, block.length, 0), block.length);
    const nt = block.readUInt32LE(60);
    assert(
      nt <= 4090 &&
        block.readUInt32LE(nt) === 0x4550 &&
        block.readUInt16LE(nt + 4) === 0x8664,
      "Kilo Desktop x64 required",
    );
  } finally {
    fs.closeSync(pe);
  }
  assert.equal(
    sha(raw),
    baseHash,
    "Kilo Desktop " + version.version + " Windows x64 original ASAR required",
  );
  const electronZip = "electron-v" + version.electronVersion + "-win32-x64.zip",
    archive = path.join(cache, electronZip);
  if (!fs.existsSync(archive)) {
    const part = path.join(build, "download.part");
    execFileSync(
      "curl.exe",
      [
        "--proto",
        "=https",
        "--proto-redir",
        "=https",
        "-fsSL",
        "--retry",
        "2",
        "--max-time",
        "600",
        "-o",
        part,
        "https://github.com/electron/electron/releases/download/v" +
          version.electronVersion + "/" +
          electronZip,
      ],
      { stdio: "inherit" },
    );
    assert.equal(sha(fs.readFileSync(part)), version.electronSHA256);
    fs.renameSync(part, archive);
  }
  assert.equal(
    sha(fs.readFileSync(archive)),
    version.electronSHA256,
    "Electron archive mismatch",
  );
  console.log("Checking resources of the local original…");
  const inventory = list(source);
  assert.equal(
    sha(inventory),
    resourceHash,
    "Resource list or content mismatch; use a clean original.",
  );
  const hdr = asar.getRawHeader(input).header,
    offset = raw.readUInt32LE(4) + 8;
  const read = (name) =>
    asar.extractFile(input, path.normalize(name)).toString("utf8");
  const { localized, report, missed, locales } = integration.integrate(read);
  console.log("Translations:", locales.join(", "));
  fs.writeFileSync(
    path.join(build, "coverage.json"),
    JSON.stringify({ report, missed }, null, 2),
  );
  const prefix = path.posix.dirname(version.catalog).split("/");
  const parent = prefix.reduce((v, k) => v.files[k], hdr);
  assert(!parent.files[path.posix.basename(version.catalog)]);
  parent.files[path.posix.basename(version.catalog)] = {
    size: localized[version.catalog].length,
  };
  console.log(
    "Localized entries",
    report.length,
    "Distinct source strings",
    new Set(report.map((r) => r[1])).size,
  );
  const streams = [];
  function collect(tree, prefix = "") {
    for (const [k, v] of Object.entries(tree.files)) {
      const name = prefix + k,
        unpacked = !!v.unpacked;
      if (v.files) {
        streams.push({ path: name, type: "directory", unpacked });
        collect(v, name + "/");
        continue;
      }
      if (v.link) throw Error("unexpected link " + name);
      const content = Object.hasOwn(localized, name) ? localized[name] : null;
      const start = offset + Number(v.offset);
      const streamGenerator = () =>
        unpacked
          ? fs.createReadStream(path.join(input + ".unpacked", name))
          : Readable.from([content || raw.subarray(start, start + v.size)]);
      streams.push({
        path: name,
        type: "file",
        streamGenerator,
        unpacked,
        stat: {
          size: content ? content.length : v.size,
          mode: v.executable ? 0o755 : 0o644,
        },
      });
    }
  }
  collect(hdr);
  const dest = path.join(build, "translated.asar");
  await asar.createPackageFromStreams(dest, streams);
  for (const [name, bytes] of Object.entries(localized))
    assert(
      asar.extractFile(dest, path.normalize(name)).equals(bytes),
      "Repack failed: " + name,
    );
  const target = fs.readFileSync(dest);
  const { delta, stats } = patches.generate(
    raw,
    target,
    localized[version.catalog],
  );
  patches.verify(raw, target, delta);
  console.log("Exact reconstruction passed", stats);
  const [result] = await packager({
    dir: root,
    prebuiltAsar: dest,
    platform: "win32",
    arch: "x64",
    electronVersion: version.electronVersion,
    electronZipDir: cache,
    name: "Kilo-Intl",
    executableName: "Kilo-Intl",
    appVersion: version.version,
    tmpdir: path.join(build, "tmp"),
    out: path.join(build, "runtime"),
    overwrite: false,
    win32metadata: {
      CompanyName: "Community localization",
      FileDescription: "Kilo Desktop Multilingual (Community)",
      ProductName: "Kilo Desktop Multilingual",
    },
  });
  const exe = path.join(result, "Kilo-Intl.exe");
  const orig = await getCurrentFuseWire(path.join(source, "kilo-desktop.exe"));
  const config = { version: FuseVersion.V1, strictlyRequireAllFuses: true };
  for (let i = 0; i < 9; i++) {
    assert([48, 49].includes(orig[i]));
    config[i] = orig[i] === 49;
  }
  assert(
    config[4] && config[5] && !config[0] && !config[2] && !config[3],
    "Unexpected app protection settings",
  );
  await flipFuses(exe, config);
  assert.deepEqual(await getCurrentFuseWire(exe), orig);
  console.log("Electron archive validation and runtime settings retained.");

  // The root of the payload contains ONLY the new runtime, its notices and the patch.
  // The official resources folder and the reconstructed ASAR never leave the build folder.
  fs.mkdirSync(payload);
  const app = path.join(payload, "runtime");
  fs.mkdirSync(app);
  for (const name of fs.readdirSync(result)) {
    if (name === "resources") continue;
    fs.cpSync(path.join(result, name), path.join(app, name), { recursive: true });
  }
  fs.cpSync(path.join(root, "licenses"), path.join(app, "licenses"), {
    recursive: true,
  });
  fs.copyFileSync("NOTICE.md", path.join(app, "NOTICE.md"));
  fs.writeFileSync(path.join(payload, "app.delta"), delta);
  fs.writeFileSync(path.join(payload, "copy.tsv"), inventory);
  fs.writeFileSync(
    path.join(payload, "archive.tsv"),
    [baseHash, sha(target), target.length, sha(delta), resourceHash].join("\t") +
      "\n",
  );
  function rows(dir, prefix = "") {
    const result = [];
    for (const item of fs.readdirSync(dir, { withFileTypes: true })) {
      const f = path.join(dir, item.name),
        rel = prefix + item.name;
      if (item.isDirectory()) result.push(...rows(f, rel + "/"));
      else {
        assert(item.isFile() && !/\.asar|^resources\//i.test(rel));
        result.push(sha(fs.readFileSync(f)) + "\t" + rel);
      }
    }
    return result;
  }
  fs.writeFileSync(
    path.join(payload, "runtime.tsv"),
    rows(app).join("\n") + "\n",
  );
  fs.writeFileSync(
    path.join(build, "stats.json"),
    JSON.stringify(
      {
        ...stats,
        release: release.receipt(root, build),
        output: sha(target),
        source: baseHash,
        strings: report.length,
        distinct: new Set(report.map((r) => r[1])).size,
        locales,
      },
      null,
      2,
    ),
  );
  // Only publish a complete stage. A failed write must not truncate the old pointer.
  const pointer = path.join(build, release.pointer);
  fs.writeFileSync(pointer, path.basename(build), { flag: "wx" });
  fs.renameSync(pointer, path.join(cache, release.pointer));
} catch (error) {
  // This invocation owns only its freshly allocated stage.
  if (
    path.dirname(build) === cache &&
    /^build-[a-zA-Z0-9]{6}$/.test(path.basename(build)) &&
    fs.existsSync(build) && !fs.lstatSync(build).isSymbolicLink() &&
    fs.realpathSync.native(build).toLowerCase() === build.toLowerCase()
  ) {
    fs.rmSync(build, { recursive: true, force: true, maxRetries: 4, retryDelay: 250 });
  }
  throw error;
}
console.log("Installer inputs ready", path.basename(build));
