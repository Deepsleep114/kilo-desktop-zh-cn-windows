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
import translation from "./localize.cjs";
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
const baseHash =
  "138aefab7be3ff66b72afa785ccc3770aa97c9e3ae78d49c7e20e809a8cb7794";
const resourceHash =
  "f8c8f0b674871eb856c11084e276f17be1465ff945eb8f949a228429114c9aa3";
const cache = path.resolve(".cache");
fs.mkdirSync(cache, { recursive: true });
const build = fs.mkdtempSync(path.join(cache, "build-"));
const payload = path.join(build, "payload");
const raw = fs.readFileSync(input);
assert.equal(
  sha(raw),
  baseHash,
  "Kilo Desktop 1.0.3 Windows x64 original ASAR required",
);
const electronZip = "electron-v45.7.0-win32-x64.zip",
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
      "https://github.com/electron/electron/releases/download/v45.7.0/" +
        electronZip,
    ],
    { stdio: "inherit" },
  );
  assert.equal(
    sha(fs.readFileSync(part)),
    "911cf1d9f6f0af55971f53a3e316b5c22706eaba6c54095f976446932c3cfd82",
  );
  fs.renameSync(part, archive);
}
assert.equal(
  sha(fs.readFileSync(archive)),
  "911cf1d9f6f0af55971f53a3e316b5c22706eaba6c54095f976446932c3cfd82",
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
const renderer = ".vite/renderer/main_window/assets/index-Ch40V1L3.js",
  main = ".vite/build/app.js",
  html = ".vite/renderer/main_window/index.html";
const localized = {};
localized[renderer] = Buffer.from(translation.transform(read(renderer)));
localized[main] = Buffer.from(translation.transform(read(main), true));
// Leave room for minimize/maximize/close in the Windows system titlebar.
const headerStyle =
  'header:has([data-qa-id="onboarding-exit"]){padding-right:calc(150px + 1rem)!important}';
localized[html] = Buffer.from(
  read(html)
    .replace('<html lang="en">', '<html lang="zh-CN">')
    .replace("</head>", "<style>" + headerStyle + "</style></head>"),
);
assert(localized[html].includes(headerStyle));
console.log(
  "Localized entries",
  translation.report.length,
  "Distinct source strings",
  new Set(translation.report.map((r) => r[1])).size,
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
const { delta, stats } = patches.generate(raw, target);
patches.verify(raw, target, delta);
console.log("Exact reconstruction passed", stats);
const [result] = await packager({
  dir: root,
  prebuiltAsar: dest,
  platform: "win32",
  arch: "x64",
  electronVersion: "45.7.0",
  electronZipDir: cache,
  name: "Kilo-ZH",
  executableName: "Kilo-ZH",
  appVersion: "1.0.3",
  tmpdir: path.join(build, "tmp"),
  out: path.join(build, "runtime"),
  overwrite: false,
  win32metadata: {
    CompanyName: "Community localization",
    FileDescription: "Kilo Desktop 简体中文（非官方）",
    ProductName: "Kilo Desktop 中文版",
  },
});
const exe = path.join(result, "Kilo-ZH.exe");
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
      output: sha(target),
      source: baseHash,
      strings: translation.report.length,
    },
    null,
    2,
  ),
);
fs.writeFileSync(path.join(cache, "current.txt"), path.basename(build));
console.log("Installer inputs ready", path.basename(build));
