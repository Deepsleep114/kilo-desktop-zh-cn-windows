"use strict";
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { execFileSync } = require("node:child_process");
const version = require("../tools/version.cjs");
const locale = require("../locales/languages.json");
test("Windows installer and desktop agree on version, inputs and language labels", () => {
  const code = fs.readFileSync("installer/Engine.cs", "utf8");
  for (const key of [
    "package",
    "packageSHA256",
    "archiveSHA256",
    "archiveSize",
    "files",
  ])
    assert(code.includes(String(version[key])), key);
  const rows = fs
    .readFileSync("installer/strings.txt", "utf8")
    .trim()
    .split(/\r?\n/)
    .map((r) => r.split("|"));
  assert.deepEqual(rows[0].slice(1), Object.keys(locale));
  assert.deepEqual(
    rows[1].slice(1),
    Object.values(locale).map((row) => row[0]),
  );
  assert.deepEqual(
    rows[2].slice(1),
    Object.values(locale).map((row) => row[2]),
  );
  assert.equal(rows.length, new Set(rows.map((row) => row[0])).size);
  for (const row of rows) assert.equal(row.length, 11, row[0]);
});
test(
  "Windows setup form in all languages, locale routing and path guards",
  { skip: process.platform !== "win32" },
  () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "kilo-setup-"));
    try {
      const exe = path.join(tmp, "SetupTests.exe");
      const compiler = path.join(
        process.env.WINDIR,
        "Microsoft.NET/Framework64/v4.0.30319/csc.exe",
      );
      execFileSync(
        compiler,
        [
          "/nologo",
          "/platform:x64",
          "/codepage:65001",
          "/out:" + exe,
          "/win32manifest:" + path.resolve("installer/app.manifest"),
          "/resource:" + path.resolve("installer/strings.txt") + ",strings.txt",
          ...[
            "System.Drawing",
            "System.Windows.Forms",
            "System.IO.Compression",
            "System.Core",
            "Microsoft.CSharp",
          ].map((x) => "/reference:" + x + ".dll"),
          ...["Engine", "Shortcuts", "Window", "Strings"].map((x) =>
            path.join("installer", x + ".cs"),
          ),
          path.join("tests", "SetupTests.cs"),
        ],
        { stdio: "inherit" },
      );
      execFileSync(
        exe,
        process.env.KILO_SCREENSHOTS
          ? [path.resolve(process.env.KILO_SCREENSHOTS)]
          : [],
        { cwd: tmp, stdio: "inherit", timeout: 60000 },
      );
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  },
);
