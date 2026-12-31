const test = require("node:test");
const assert = require("node:assert/strict");
const { transform } = require("../tools/localize.cjs");
const pad = " ".repeat(180000);
function render(sample) {
  return transform(pad + sample).slice(pad.length);
}

test("Visible labels change while IDs, role, editor prompts and protocol stay intact", () => {
  const sample =
    "const item={title:\x60Settings\x60,id:\x60Settings\x60,role:\x60Settings\x60,prompt:\x60Settings\x60,protocol:\x60OpenAI Compatible\x60};";
  assert.equal(
    render(sample),
    sample.replace("title:\x60Settings\x60", "title:\x60设置\x60"),
  );
});
test("Browser pane label is also covered in the early manifest", () => {
  const prefix = " ".repeat(155500);
  assert.equal(
    transform(prefix + "const item={title:\x60Browser\x60};").slice(
      prefix.length,
    ),
    "const item={title:\x60浏览器\x60};",
  );
});
test("Do not localize Git enum values, keyboard bindings or HTTP headers", () => {
  const code =
    "const item={kind:b([\x60Copied\x60,\x60Renamed\x60]),keybinding:\x60Delete\x60};headers.get(\x60Location\x60);if(e.key===\x60Delete\x60)remove();";
  assert.equal(render(code), code);
});
test("Variable expressions stay in the translated template", () => {
  const code = "const item={label:\x60Open $" + "{path.name}\x60};";
  const result = render(code);
  assert.match(result, /打开/);
  assert.ok(result.includes("$" + "{path.name}"));
});
test("Embedded extension manifest keeps its IDs", () => {
  const s =
    'const m=JSON.parse(\x60{"extensions":{"a":[{"id":"Local folder","title":"Local folder"}]}}\x60);';
  assert.equal(
    render(s),
    s.replace('"title":"Local folder"', '"title":"本地文件夹"'),
  );
});
test("Translations preserve placeholder counts", () => {
  for (const f of ["zh-CN", "main.zh-CN"])
    for (const [k, v] of Object.entries(require("../locales/" + f + ".json"))) {
      assert.ok(v.length > 0);
      assert.equal(k.split("$" + "{…}").length, v.split("$" + "{…}").length, k);
    }
});
test("Reject a changed main-process layout instead of guessing offsets", () => {
  assert.throws(
    () => transform("const unrelated = 42;", true),
    /Version guard/,
  );
});
