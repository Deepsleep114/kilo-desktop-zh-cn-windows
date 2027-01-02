"use strict";
const fs = require("node:fs");
const path = require("node:path");
const assert = require("node:assert/strict");
const folder = path.resolve(__dirname, "../locales");
const languages = require("../locales/languages.json");
const source = require("../locales/zh-CN.json");
function validate(id, records, strict = true) {
  if (strict)
    assert.deepEqual(
      Object.keys(records).sort(),
      Object.keys(source).sort(),
      id + " key set differs",
    );
  for (const [key, value] of Object.entries(records)) {
    assert(
      Object.hasOwn(source, key) && key !== "__proto__",
      "Unknown message " + key,
    );
    const entries = typeof value === "string" ? [["", value]] : Object.entries(value);
    if (typeof value !== "string") {
      assert.ok(
        value.other && key.includes("${…}"),
        "Plural needs at least other and a parameter: " + key,
      );
      for (const form of Object.keys(value))
        assert(
          ["zero", "one", "two", "few", "many", "other"].includes(form),
          key,
        );
    }
    for (const [form, text] of entries) {
      const label = form ? id + " " + key + " [" + form + "]" : id + " " + key;
      assert.equal(typeof text, "string", label);
      assert(
        text.trim().length > 0 &&
          !/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f\uFFFD]/u.test(text),
        id + " invalid string: " + (form ? key + " [" + form + "]" : key),
      );
      // Keep the kana block as well as script properties: punctuation like ・ is Common.
      if (!id.startsWith("zh-") && id !== "ja-JP")
        assert(
          !/[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\u3040-\u30ff]/u.test(text),
          label + " mixed scripts",
        );
      if (id !== "ru-RU")
        assert(!/\p{Script=Cyrillic}/u.test(text), label + " mixed Cyrillic");
      if (id !== "ko-KR")
        assert(!/\p{Script=Hangul}/u.test(text), label + " mixed Hangul");
      if (id === "ru-RU") {
        const mixedWord = text.match(/\p{Script=Cyrillic}\p{Script=Latin}|\p{Script=Latin}\p{Script=Cyrillic}/u);
        assert(
          !mixedWord,
          label + " mixed Cyrillic/Latin inside word: " + (mixedWord ? mixedWord[0] : ""),
        );
      }
      assert.equal(
        text.split("${…}").length,
        key.split("${…}").length,
        id + " parameter mismatch " + key,
      );
      assert(
        !/\{\d+\}/.test(text.replaceAll("${…}", "")) || /\{\d+\}/.test(key),
        id + " unresolved parameter " + key,
      );
    }
  }
}
function collect() {
  const catalog = { languages, messages: {} };
  for (const id of Object.keys(languages)) {
    assert.equal(languages[id].length, 9);
    if (id === "en-US") continue;
    const file = path.join(folder, id + ".json");
    const records = JSON.parse(fs.readFileSync(file, "utf8"));
    validate(id, records);
    catalog.messages[id] = records;
  }
  return catalog;
}
function serialize(catalog) {
  return Buffer.from(
    "export default " +
      JSON.stringify(catalog).replaceAll("<", "\\u003c") +
      ";\n",
  );
}
module.exports = { collect, validate, serialize };
if (require.main === module) {
  const catalog = collect();
  console.log(
    "Locales:",
    Object.keys(catalog.languages).length,
    "Messages per translation:",
    Object.keys(source).length,
  );
}
