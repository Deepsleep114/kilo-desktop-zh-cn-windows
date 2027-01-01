"use strict";

// Shared, pure code. The build injects these functions into the two app bundles.
function systemLanguage(requested, languages) {
  const tag = String(requested || "")
    .toLowerCase()
    .replaceAll("_", "-");
  if (/^zh(?:-|$)/.test(tag)) {
    if (tag.includes("-hans")) return "zh-CN";
    return /-(tw|hk|mo|hant)(-|$)/.test(tag) ? "zh-TW" : "zh-CN";
  }
  return (
    Object.keys(languages).find(
      (id) => id.split("-")[0] === tag.split("-")[0],
    ) || "en-US"
  );
}

function translator(catalog, locale) {
  const records = catalog.messages[locale];
  const ph = "${…}";
  const rules = new Intl.PluralRules(locale);
  return function translate(key, ...values) {
    const original = key.includes("\u0004") ? key.split("\u0004")[1] : key;
    let text = records && Object.hasOwn(records, key) ? records[key] : original;
    if (typeof text === "object" && text) {
      const value = Number(values[0]);
      text =
        (Number.isFinite(value) && text[rules.select(value)]) || text.other;
    }
    if (
      typeof text !== "string" ||
      !text ||
      text.split(ph).length !== values.length + 1
    )
      text = original;
    let i = 0;
    return values.length ? text.replaceAll(ph, () => values[i++]) : text;
  };
}

function manifest(source, tr) {
  const object = JSON.parse(source);
  function visit(item) {
    if (!item || typeof item !== "object") return;
    for (const [k, v] of Object.entries(item)) {
      if (
        typeof v === "string" &&
        /^(title|label|description|category|tooltip|placeholder|heading|subtitle|displayName|aria-label|ariaLabel|helpText|hint|detail|buttonLabel|shortLabel)$/.test(
          k,
        )
      ) {
        if (!v.includes("${…}")) item[k] = tr(v);
      } else visit(v);
    }
  }
  visit(object);
  return object;
}

module.exports = { systemLanguage, translator, manifest };
