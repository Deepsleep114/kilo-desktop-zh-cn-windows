"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const { validate, collect } = require("../tools/catalog.cjs");
const { transform } = require("../tools/localize.cjs");
const { translator } = require("../runtime/language.cjs");
const pad = " ".repeat(230000);
function render(s, strict = false) {
  return transform(pad + s, false, { requireTargets: strict }).slice(
    pad.length,
  );
}
const labels = ["Tight", "Normal", "Loose", "Narrow", "Medium", "Wide"];
const state = [
  ["pull", "Pulling..."],
  ["push", "Pushing..."],
  ["commit", "Committing..."],
];
const catalog = collect();
const sample = (str) => "`" + str + "`";
const call = (str) => "__kl(" + JSON.stringify(str) + ")";
const reading = (variable, setting, words, quote = sample) =>
  "const " +
  variable +
  "=[" +
  words.map(quote).join(",") +
  "];function render" +
  variable +
  "(i){return jsx(Option,{selected:prefs." +
  setting +
  "===i,label:" +
  variable +
  "[i],onSelect:()=>save({" +
  setting +
  ":i})})}";
const progress = (action, text, quote = sample) =>
  "async function do_" +
  action +
  "(show){show(" +
  quote(text) +
  "," +
  quote(action) +
  "),await service().methods." +
  action +
  "({directory:path})}";
const all = (quote = sample) =>
  reading("rowOptions", "lineSpacing", labels.slice(0, 3), quote) +
  reading("columnOptions", "columnWidth", labels.slice(3), quote) +
  state.map(([id, s]) => progress(id, s, quote)).join("");
test("Russian word-level checks catch all four previous spellings and either script order", () => {
  for (const [key, value] of Object.entries({
    Billing: "Бilling",
    Tight: "Тight",
    "Mirror of ${…}": "Мirror ${…}",
    "Pulling...": "Пulling...",
    Settings: "Latинский",
  })) {
    assert.throws(
      () => validate("ru-RU", { [key]: value }, false),
      (error) =>
        error.message.includes(key) &&
        error.message.includes("mixed Cyrillic/Latin"),
    );
  }
});
test("Russian product names, file types, version numbers and punctuation are accepted", () => {
  for (const label of [
    "Открыть Kilo Desktop",
    "Git-репозиторий",
    "Ключ API",
    "Kilo 1.0.4",
    "Сохранить .json",
    "Зеркало ${…}",
  ]) {
    const k = label.includes("${…}") ? "Mirror of ${…}" : "Settings";
    assert.doesNotThrow(() => validate("ru-RU", { [k]: label }, false));
  }
});
test("Every plural form gets its own mixed-script diagnostic", () => {
  for (const form of ["one", "few", "many", "other"]) {
    const v = {
      one: "${…} файл",
      few: "${…} файла",
      many: "${…} файлов",
      other: "${…} файлов",
    };
    v[form] = "${…} фaйлов";
    assert.throws(
      () => validate("ru-RU", { "${…} files": v }, false),
      (err) =>
        err.message.includes("[" + form + "]") && err.message.includes("фa"),
    );
  }
});
test("Line spacing, width and Git progress use the UI context, regardless of minified symbol names", () => {
  for (const quote of [sample, JSON.stringify]) {
    const out = render(all(quote), true);
    assert.equal(out.split("__kl(").length - 1, 9);
    for (const text of labels) assert(out.includes(call(text)), text);
    for (const [action, text] of state) {
      assert(out.includes("show(" + call(text) + "," + quote(action) + ")"));
      assert(out.includes(".methods." + action + "({directory:path})"));
    }
    assert(out.includes("selected:prefs.lineSpacing===i"));
    assert(out.includes("columnWidth:i"));
  }
});
test("Non-UI arrays, protocol constants, telemetry and misleading pairs remain byte-identical", () => {
  const data = [
    "const schema=[`Tight`,`Normal`,`Loose`];use(schema);",
    "const schema=[`Narrow`,`Medium`,`Wide`];send({value:schema[0]});",
    "audit(`Committing...`,`commit`);metrics.record(`Pulling...`,`pull`);",
    "async function log(a){a(`Pulling...`,`pull`),await svc().methods.push({directory:root})}",
    "async function log(a){a(`Pushing...`,`pull`),await svc().methods.pull({directory:root})}",
    "async function log(a){a(`Pulling...`,`pull`);await unrelated()}",
    "async function log(a){stats.record(`Pulling...`,`pull`),await svc().methods.pull({directory:root})}",
    "const x=[`Tight`,`Normal`,`Loose`];jsx(Option,{selected:x===i,label:x[i]});",
    "const x=[`Tight`,`Normal`,`Loose`];jsx(Option,{selected:p.columnWidth===i,label:x[i],onSelect:()=>set({columnWidth:i})});",
  ];
  for (const s of data) assert.equal(render(s), s, s);
});
test("Missing or duplicated integration points fail closed in a real build", () => {
  assert.throws(
    () => render(all().replace("`Loose`", "`Extra`"), true),
    /lineSpacing|Tight|Loose/,
  );
  assert.throws(
    () =>
      render(
        all() + progress("pull", "Pulling...").replace("do_pull", "again"),
        true,
      ),
    /pull/i,
  );
  assert.throws(
    () => render(all().replace(".methods.push(", ".methods.send("), true),
    /push/i,
  );
});
test("French file and folder warnings are complete and preserve the leading separator", () => {
  const tr = translator(catalog, "fr-FR"),
    tail = tr(" will be moved to the trash. You can restore it from there.");
  for (const [key, noun] of [
    ["The file", "Ce fichier"],
    ["The folder and everything in it", "Ce dossier (avec tout son contenu)"],
  ]) {
    assert.equal(
      tr(key) + tail,
      noun + " sera placé dans la corbeille, d’où vous pourrez le restaurer.",
    );
  }
  assert.equal(
    tr("Could not discard changes to ${…}.", "src/main.ts"),
    "Impossible d’annuler les modifications apportées à src/main.ts.",
  );
});
test("French and Russian retain Git and irreversible action semantics, including unsaved changes", () => {
  const fr = translator(catalog, "fr-FR"),
    ru = translator(catalog, "ru-RU");
  const commit = "Commit local changes before creating a pull request.",
    close = "Closing this tab will discard your unsaved changes.";
  assert.match(fr(commit), /^Validez .*pull request/);
  assert.match(ru(commit), /коммит .*пул-реквест/u);
  assert.match(fr(close), /cet onglet, .*non enregistrées .*perdues/);
  assert.match(ru(close), /этой вкладки .*несохранённые .*потеряны/u);
  assert.match(
    ru("Could not revert the conversation."),
    /предыдущему состоянию/u,
  );
  assert.equal(ru("Mirror of ${…}", "Kilo/Agent:42"), "Зеркало Kilo/Agent:42");
  assert.equal(ru("Billing"), "Оплата");
  for (const id of Object.keys(catalog.messages)) {
    const tr = translator(catalog, id);
    assert.equal(
      new Set(state.map(([, text]) => tr(text))).size,
      3,
      id + " Git progress",
    );
    assert.equal(
      new Set(labels.slice(0, 3).map((k) => tr(k))).size,
      3,
      id + " line spacing",
    );
  }
});
