"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const { transform } = require("../tools/localize.cjs");
const {
  manifest,
  translator,
  systemLanguage,
} = require("../runtime/language.cjs");
const { collect, serialize, validate } = require("../tools/catalog.cjs");
const catalog = collect();
const tr = translator(catalog, "zh-CN");
function render(code, pos = 180000) {
  return transform(" ".repeat(pos) + code).slice(pos);
}
function evaluate(code, locale = "zh-CN") {
  const fn = translator(catalog, locale);
  return new Function("__kl", "__klManifest", "return " + render(code))(
    fn,
    (s) => manifest(s, fn),
  );
}
test("UI labels change, machine-readable keys, actions, editor prompts, protocol and user values stay intact", () => {
  const item = evaluate(
    "({title:`Settings`,id:`Settings`,role:`Settings`,prompt:`Settings`,method:`Read`,command:`Delete`,protocol:`OpenAI Compatible`,content:`Settings`,href:`Settings`})",
  );
  assert.deepEqual(item, {
    title: "设置",
    id: "Settings",
    role: "Settings",
    prompt: "Settings",
    method: "Read",
    command: "Delete",
    protocol: "OpenAI Compatible",
    content: "Settings",
    href: "Settings",
  });
});
test("The early browser pane and menu labels are localized by context", () => {
  assert(render("({title:`Browser`})", 153070).includes('__kl("Browser")'));
  assert.equal(tr("menu\u0004View"), "视图");
  assert.equal(tr("View"), "查看");
  assert.equal(tr("done\u0004Read"), "已读取");
  assert.equal(tr("live\u0004Reading"), "正在读取");
  assert.equal(translator(catalog, "en-US")("menu\u0004View"), "View");
});
test("Git enum values, keyboard bindings, URLs and HTTP headers are unchanged", () => {
  const code =
    "const item={kind:b([`Copied`,`Renamed`]),keybinding:`Delete`};headers.get(`Location`);line.startsWith(`Local folder`);if(e.key===`Delete`)remove();";
  assert.equal(render(code), code);
});
test("Only transforms in the same build share coverage and missed labels", () => {
  const first = { report: [], missed: new Set() };
  const second = { report: [], missed: new Set() };
  const pad = " ".repeat(180000);
  const source = pad + '({title:"Settings",label:"Unlisted first label"})';
  const other = pad + '({title:"Browser",label:"Unlisted second label"})';
  assert.equal(transform(source, false, first), transform(source));
  transform(other, false, second);
  assert.deepEqual(first.report.map((r) => r[1]), ["Settings"]);
  assert.deepEqual([...first.missed], ["Unlisted first label"]);
  assert.deepEqual(second.report.map((r) => r[1]), ["Browser"]);
  assert.deepEqual([...second.missed], ["Unlisted second label"]);
  transform(other, false, first);
  assert.deepEqual(first.report.map((r) => r[1]), ["Settings", "Browser"]);
  assert.equal(first.missed.size, 2);
  assert.equal(second.report.length, 1);
});
test("Dynamic expressions retain evaluation order, coercion and literal user data", () => {
  const line = "({label:`Remove ${next()} from ${next()}`})";
  const values = ["x$&${…}`", "<button>Save</button>"];
  const result = new Function("__kl", "next", "return " + render(line))(
    tr,
    () => values.shift(),
  );
  assert.equal(
    result.label,
    tr("Remove ${…} from ${…}", "x$&${…}`", "<button>Save</button>"),
  );
  assert.equal(values.length, 0);
  const en = evaluate('({label:`Open ${"Settings"}`})', "en-US");
  assert.equal(en.label, "Open Settings");
});
test("Nested expression context and manifest data stay intact", () => {
  const sample =
    'JSON.parse(`{"extensions":{"a":[{"id":"Local folder","title":"Local folder","protocol":"Settings","role":"Chat"}]}}`)';
  assert.deepEqual(evaluate(sample).extensions.a[0], {
    id: "Local folder",
    title: "本地文件夹",
    protocol: "Settings",
    role: "Chat",
  });
  assert.equal(evaluate(sample, "en-US").extensions.a[0].title, "Local folder");
});
test("All locales and variables pass catalog validation; invalid inputs are rejected", () => {
  assert.equal(Object.keys(catalog.languages).length, 10);
  assert.equal(Object.keys(catalog.messages).length, 9);
  assert.equal(serialize(catalog).toString().includes("<script>"), false);
  for (const messages of Object.values(catalog.messages))
    assert(Object.keys(messages).length >= 3000);
  for (const data of [
    { "Open ${…}": "Broken" },
    { "Unknown key": "Bad" },
    { "Open ${…}": "${…} {1}" },
    { Settings: "" },
    { Settings: 42 },
    { "${…} files": { one: "${…} file" } },
  ])
    assert.throws(() => validate("test", data, false));
});
test("Russian count variants use Intl plural rules and safely render arbitrary data", () => {
  const ru = translator(catalog, "ru-RU");
  for (const [n, noun] of [
    [1, "файл"],
    [2, "файла"],
    [5, "файлов"],
    [11, "файлов"],
    [21, "файл"],
    [22, "файла"],
    [100, "файлов"],
  ])
    assert.equal(ru("${…} files", String(n)), n + " " + noun);
  assert.equal(ru("${…} files", "N"), "N файлов");
  assert.equal(ru("Not translated: ${…}", "My {0}"), "Not translated: My {0}");
  assert.equal(ru("toString"), "toString");
  assert.equal(
    translator({ messages: { xx: { test: "${…}" } } }, "en-US")("test"),
    "test",
  );
});
test("Windows language fallback matches regions and Chinese script names", () => {
  for (const [name, expected] of Object.entries({
    "zh-Hans-HK": "zh-CN",
    zh_TW: "zh-TW",
    "zh-HK": "zh-TW",
    "zh-MO": "zh-TW",
    "zh-Hant": "zh-TW",
    "zh-SG": "zh-CN",
    "fr-CA": "fr-FR",
    "pt-PT": "pt-BR",
    "es-AR": "es-ES",
    "en-GB": "en-US",
    unknown: "en-US",
  }))
    assert.equal(systemLanguage(name, catalog.languages), expected);
});
test("Changed main process source is rejected", () =>
  assert.throws(
    () => transform("const unrelated = 42;", true),
    /Version guard/,
  ));
test("Only Conda permission warnings are localized inside push calls", () => {
  const code =
    "({PermissionDetail:function(channel){" +
    "const list=[];list.push(`Unknown channel: ${channel}`);" +
    "list.push(`Removes the entire environment and all of its packages. This is irreversible — review carefully before allowing.`);" +
    "list.push(`Updates all packages in the environment; this can break it.`);" +
    "list.push(`Takes highest priority over your existing channels.`);" +
    "list.push(`Non-default package source: ${channel}`);" +
    "list.push(`Settings`);return list;}})";
  const value = "local$&${…}";
  const out = evaluate(code).PermissionDetail(value);
  assert.equal(out[0], "未知软件源：" + value);
  assert.match(out[1], /无法撤销/);
  assert.match(out[2], /所有软件包/);
  assert.match(out[3], /优先级/);
  assert.equal(out[4], "非默认软件包来源：" + value);
  assert.equal(out[5], "Settings");
  const other = code.replace("PermissionDetail", "collectLog");
  assert.equal(render(other), other);
});
