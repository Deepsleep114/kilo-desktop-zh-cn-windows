"use strict";
const test = require("node:test");
const fs = require("node:fs");
const path = require("node:path");
const os = require("node:os");
const { execFileSync } = require("node:child_process");

test(
  "Windows shortcuts: create, skip, update, protect unrelated links and handle errors",
  {
    skip: process.platform !== "win32",
  },
  () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "kilo-intl-"));
    try {
      const compiler = path.join(
        process.env.WINDIR,
        "Microsoft.NET/Framework64/v4.0.30319/csc.exe",
      );
      const exe = path.join(tmp, "test.exe");
      execFileSync(
        compiler,
        [
          "/nologo",
          "/codepage:65001",
          "/platform:x64",
          "/reference:Microsoft.CSharp.dll",
          "/out:" + exe,
          "/resource:" +
            path.resolve("installer", "strings.txt") +
            ",strings.txt",
          path.join("installer", "Strings.cs"),
          path.join("installer", "Shortcuts.cs"),
          path.join("tests", "ShortcutTests.cs"),
        ],
        { cwd: path.resolve(__dirname, ".."), stdio: "inherit" },
      );
      execFileSync(exe, [], { cwd: tmp, stdio: "inherit" });
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  },
);
