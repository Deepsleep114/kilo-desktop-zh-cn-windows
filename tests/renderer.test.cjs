"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const createPicker = require("../runtime/renderer.cjs");
const languages = require("../locales/languages.json");
function mount(lang, system = "zh-CN", ok = true, live) {
  let state = [],
    idx = 0,
    count = 0,
    stored,
    mounted = false,
    cleanup;
  const React = {
    useEffect(effect) {
      if (!mounted) cleanup = effect();
      mounted = true;
    },
    useState(value) {
      const i = idx++;
      if (!(i in state)) state[i] = value;
      return [state[i], (v) => (state[i] = v)];
    },
  };
  const h = (type, props, key) => ({ type, props, key });
  const bridge = {
    active: lang,
    selected: lang,
    system,
    select: async (id) => {
      if (ok) stored = id;
      return ok;
    },
    restart: async () => count++,
    ...live,
  };
  const picker = createPicker(
    React,
    { jsx: h, jsxs: h },
    { languages },
    bridge,
  );
  function render(compact = false) {
    idx = 0;
    const tree = picker({ compact }),
      [copy, warning, controls] = tree.props.children;
    const [, select, restart] = controls.props.children;
    return {
      select: select.props,
      restart: restart?.props,
      copy: copy?.props.children.map((e) => e.props.children),
      warning: warning?.props,
      stored,
      count,
    };
  }
  return {
    render,
    unmount: () => cleanup?.(),
    change: (id) => render().select.onChange({ currentTarget: { value: id } }),
  };
}
test("An older save response must not overwrite the latest pending language", async () => {
  const listeners = new Set();
  let confirm;
  const bridge = {
    watchSelection(callback) {
      listeners.add(callback);
      return () => listeners.delete(callback);
    },
    select: () => new Promise((resolve) => { confirm = resolve; }),
  };
  const app = mount("en-US", "zh-CN", true, bridge);
  const saving = app.change("ru-RU");
  for (const id of ["ru-RU", "fr-FR"])
    for (const report of listeners) report(id);
  confirm(true);
  await saving;
  assert.equal(app.render().select.value, "fr-FR");
  assert.equal(app.render().restart.children, languages["fr-FR"][6]);
  for (const report of listeners) report("en-US");
  assert.equal(app.render().restart, undefined);
  app.unmount();
  assert.equal(listeners.size, 0);
});
test("Welcome and Appearance use the same ten choices and translated messaging", async () => {
  for (const [id, ui] of Object.entries(languages)) {
    const app = mount(id),
      s = app.render();
    assert.deepEqual(s.copy, [ui[1], ui[3]]);
    assert.equal(s.select["aria-label"], ui[1]);
    assert.deepEqual(
      s.select.children.map((x) => x.key),
      ["auto", ...Object.keys(languages)],
    );
    assert.equal(s.restart, undefined);
    const other = id === "ru-RU" ? "fr-FR" : "ru-RU";
    await app.change(other);
    assert.equal(app.render().stored, other);
    assert.equal(app.render().copy[1], languages[other][4]);
    assert.equal(app.render(true).restart.children, languages[other][6]);
    assert.equal(app.render().count, 0);
    await app.render().restart.onClick();
    assert.equal(app.render().count, 1);
    await app.change(id);
    assert.equal(app.render().restart, undefined);
  }
});
test("System preferences and a refused save do not give false restart prompts", async () => {
  const app = mount("fr-FR", "fr-FR");
  await app.change("auto");
  assert.equal(app.render().select.value, "auto");
  assert.equal(app.render().restart, undefined);
  const bad = mount("de-DE", "en-US", false);
  await bad.change("ru-RU");
  assert.equal(bad.render().select.value, "de-DE");
  assert.equal(bad.render().copy[1], languages["de-DE"][5]);
  assert.equal(bad.render(true).warning.role, "alert");
  assert.equal(bad.render().restart, undefined);
});
