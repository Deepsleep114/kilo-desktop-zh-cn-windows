"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const { collect, validate } = require("../tools/catalog.cjs");
const { translator } = require("../runtime/language.cjs");

const catalog = collect();
test("German chat and Conda actions use the terms shown in the UI", () => {
  const de = translator(catalog, "de-DE");
  assert.equal(de("Composer"), "Nachrichteneingabe");
  assert.equal(de("Add attachment"), de("Attachment") + " hinzufügen");
  assert.equal(de("Bookmarked chat · ${…}", "Git"), de("Bookmarked chat") + " · Git");
  assert.equal(de("Conda Environments"), de("Conda environments"));
  for (const verb of ["Create", "Clone", "Delete"]) {
    assert.match(de(verb + " a conda environment"), /^Eine Conda-Umgebung /);
  }
  assert.equal(
    de("Create a new environment with the same packages as ") + "py3",
    "Neue Umgebung mit denselben Paketen erstellen wie in py3",
  );
});
test("Russian deletion warnings read correctly for both file and folder", () => {
  const ru = translator(catalog, "ru-RU");
  const tail = ru(" will be moved to the trash. You can restore it from there.");
  for (const [key, subject] of [
    ["The file", "Этот файл"],
    ["The folder and everything in it", "Папка со всем содержимым"],
  ]) {
    assert.equal(
      ru(key) + tail,
      subject + " попадёт в корзину. Оттуда можно восстановить удалённые данные.",
    );
  }
});
test("Korean bookmark actions and French and Spanish pull states name the operation", () => {
  const ko = translator(catalog, "ko-KR");
  for (const label of ["Bookmark chat", "Remove bookmark", "Bookmarked chat"])
    assert.match(ko(label), /북마크/u);
  assert.equal(ko("Bookmarked chat · ${…}", "A"), ko("Bookmarked chat") + " · A");
  assert.match(translator(catalog, "fr-FR")("Pulling..."), /Récupération des modifications/u);
  assert.match(translator(catalog, "es-ES")("Pulling..."), /Trayendo cambios/u);
});
test("The script guard covers extended characters and keeps locale exceptions", () => {
  const check = (lang, text) => validate(lang, { Settings: text }, false);
  for (const [char, allowed] of [
    ["㐀", "zh-CN"], // CJK extension A
    ["𠀀", "zh-TW"], // CJK extension B
    ["ㇰ", "ja-JP"], // Katakana phonetic extensions
    ["・", "ja-JP"], // Kana block punctuation, Unicode Common
    ["ᄀ", "ko-KR"], // Hangul jamo
    ["Ӏ", "ru-RU"], // Cyrillic beyond the Russian alphabet
  ]) {
    assert.throws(() => check("de-DE", "Kilo " + char), /mixed/);
    assert.doesNotThrow(() => check(allowed, "Kilo " + char));
  }
  assert.doesNotThrow(() => check("de-DE", "Kilo Desktop · Git · 1.0.4"));
});
