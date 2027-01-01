"use strict";
// Read-only candidate extraction. This script never executes the input app
// and never updates an existing locale, even when reviewing a newer release.
const fs = require("node:fs"),
  path = require("node:path"),
  assert = require("node:assert/strict");
const parser = require("@babel/parser");
const asar = require("@electron/asar");
const { sha, official } = require("./source.cjs");
const version = require("./version.cjs");
const dictionary = require("../locales/zh-CN.json");
const visible =
  /^(?:children|title|description|heading|placeholder|aria-label|ariaLabel|label|message|detail|tooltip|hint|subtitle|displayName|buttonLabel|statusLabel|helpText|category|searchPlaceholder|emptyMessage|accessibleTitle)$/;
function candidates(code, file) {
  const result = [],
    stack = [];
  function visit(node) {
    if (!node || !node.type) return;
    if (node.type === "StringLiteral" || node.type === "TemplateLiteral") {
      const p = stack.at(-1);
      const key = p?.type === "ArrayExpression" ? stack.at(-2)?.key : p?.key;
      const attr = key?.name || key?.value;
      const s =
        node.type === "StringLiteral"
          ? node.value
          : node.quasis.map((q) => q.value.cooked).join("${…}");
      if (
        visible.test(attr) &&
        node !== key &&
        s &&
        s.length < 650 &&
        /[A-Za-z]{2}/.test(s) &&
        !Object.hasOwn(dictionary, s)
      )
        result.push({ text: s, attr, file, offset: node.start });
    }
    stack.push(node);
    for (const [k, v] of Object.entries(node)) {
      if (k === "loc" || k === "extra" || k.endsWith("Comments")) continue;
      if (Array.isArray(v)) v.forEach(visit);
      else if (v?.type) visit(v);
    }
    stack.pop();
  }
  visit(parser.parse(code, { sourceType: "module" }).program);
  return result;
}
if (require.main === module) {
  const dir = process.argv[2] ? path.resolve(process.argv[2]) : official();
  const input = path.join(dir, "resources", "app.asar");
  const digest = sha(fs.readFileSync(input));
  const read = (name) =>
    asar.extractFile(input, path.normalize(name)).toString("utf8");
  const entry = read(version.html).match(/assets\/(index-[\w-]+\.js)/)?.[1];
  assert(entry, "No supported main window bundle");
  const files = [version.main, ".vite/renderer/main_window/assets/" + entry];
  const missing = files.flatMap((f) => candidates(read(f), f));
  const out = path.join(__dirname, "../.cache");
  fs.mkdirSync(out, { recursive: true });
  const dest = path.join(out, "candidates-" + digest.slice(0, 12) + ".json");
  const meta = {
    version: JSON.parse(read("package.json")).version,
    sha256: digest,
    canBuild: digest === version.archiveSHA256,
    files,
    distinctCandidates: new Set(missing.map((r) => r.text)).size,
  };
  fs.writeFileSync(dest, JSON.stringify({ ...meta, missing }, null, 2));
  console.log(
    meta,
    "Review product names, protocol data and developer diagnostics by hand.",
    dest,
  );
}
module.exports = { candidates };
