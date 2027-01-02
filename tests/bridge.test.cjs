"use strict";
const fs = require("node:fs");
const path = require("node:path");
const os = require("node:os");
const { EventEmitter } = require("node:events");
const test = require("node:test");
const assert = require("node:assert/strict");
const languageState = require("../runtime/main.cjs");
const languages = require("../locales/languages.json");
const { systemLanguage } = require("../runtime/language.cjs");
function fixture(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "kilo-intl-test-"));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const state = { quit: 0, relaunch: 0, ask: 0, allow: false };
  const seed = path.join(
    path.dirname(process.execPath),
    "initial-language.txt",
  );
  const io = Object.create(fs);
  io.readFileSync = (p, enc) =>
    p === seed ? "fr-FR" : fs.readFileSync(p, enc);
  const app = Object.assign(new EventEmitter(), {
    commandLine: { getSwitchValue: () => dir },
    getPreferredSystemLanguages: () => ["zh-HK"],
    relaunch() {
      state.relaunch++;
    },
    quit() {
      state.quit++;
      app.emit("quit");
    },
  });
  const handlers = {};
  const register = (channel, fn) => (handlers[channel] = fn);
  const ipc = { handle: register, on: register };
  const dialog = {
    showMessageBox: async (options) => {
      state.ask++;
      assert.equal(options.defaultId, 0);
      assert.equal(options.cancelId, 0);
      return { response: state.allow ? 1 : 0 };
    },
  };
  const load = () =>
    languageState(app, ipc, dialog, io, path, { languages }, systemLanguage);
  const event = (url = "kilo-desktop://app/#/", type = "window") => {
    const received = [];
    const frame = { url, send: (...args) => received.push(args) };
    return {
      senderFrame: frame,
      sender: Object.assign(new EventEmitter(), {
        mainFrame: frame,
        getType: () => type,
      }),
      received,
    };
  };
  return { app, load, dir, state, handlers, event, io };
}
test("Only subscribed app frames receive saved pending choices, in order", (t) => {
  const { load, handlers, event, io } = fixture(t);
  const session = load();
  const watch = handlers["kilo-l10n:watch"];
  const select = handlers["kilo-l10n:select"];
  const one = event(), two = event(), other = event("https://app/");
  const pending = (id) => ["kilo-l10n:pending", id];
  watch(other, true);
  watch(one, true);
  assert.equal(select(one, "ru-RU"), true);
  // A window created before the save but mounted afterwards gets live state.
  watch(two, true);
  assert.deepEqual(two.received, [pending("ru-RU")]);
  assert.equal(select(two, "auto"), true);
  assert.equal(select(one, "invalid"), false);
  assert.deepEqual(one.received, [
    pending("fr-FR"), pending("ru-RU"), pending("auto"),
  ]);
  assert.equal(session.active, "fr-FR");
  assert.equal(session.args, "--kilo-i18n=fr-FR,auto,zh-TW");
  one.senderFrame.url = "https://other.invalid/";
  assert.equal(select(two, "ja-JP"), true);
  assert.deepEqual(other.received, []);
  assert.equal(one.received.length, 3);
  assert.equal(one.sender.listenerCount("destroyed"), 0);
  io.renameSync = () => { throw Error("save failed"); };
  assert.equal(select(two, "de-DE"), false);
  assert.deepEqual(two.received, [
    pending("ru-RU"), pending("auto"), pending("ja-JP"),
  ]);
  watch(two, false);
  assert.equal(two.sender.listenerCount("destroyed"), 0);
});
test("A destroyed, replaced or broken renderer cannot interfere with saves", (t) => {
  const { load, handlers, event } = fixture(t);
  load();
  const watch = handlers["kilo-l10n:watch"];
  const a = event(), b = event(), c = event(), d = event();
  for (const window of [a, b, c, d]) watch(window, true);
  a.sender.emit("destroyed");
  b.sender.mainFrame = event().senderFrame;
  c.senderFrame.send = () => { throw Error("detached"); };
  assert.equal(handlers["kilo-l10n:select"](d, "de-DE"), true);
  for (const window of [a, b, c]) {
    assert.equal(window.received.length, 1);
    assert.equal(window.sender.listenerCount("destroyed"), 0);
  }
  assert.deepEqual(d.received.at(-1), ["kilo-l10n:pending", "de-DE"]);
});
test("Relative profiles stay anchored at startup and unavailable locales default to English", (t) => {
  const { app, io, load, handlers, event } = fixture(t);
  const dir = path.resolve("test-profile");
  app.commandLine.getSwitchValue = () => "test-profile";
  app.getPreferredSystemLanguages = () => [];
  t.mock.method(Intl, "DateTimeFormat", () => { throw Error("locale"); });
  const saved = [];
  io.readFileSync = () => "fr-FR";
  io.mkdirSync = io.writeFileSync = () => {};
  io.renameSync = (_, file) => saved.push(file);
  const session = load();
  assert.equal(handlers["kilo-l10n:select"](event(), "auto"), true);
  assert.deepEqual(saved, [path.join(dir, "interface-language.txt")]);
  assert.equal(session.args, "--kilo-i18n=fr-FR,auto,en-US");
});
test("Only the Kilo top-level app window can save a supported language", (t) => {
  const { load, dir, handlers, event } = fixture(t);
  const first = load(),
    select = handlers["kilo-l10n:select"];
  assert.equal(first.active, "fr-FR");
  for (const fake of [
    event("https://app/"),
    event("kilo-desktop://external/"),
    event("kilo-desktop://app/other"),
    event("kilo-desktop://app/", "webview"),
    { ...event(), senderFrame: null },
    { ...event(), senderFrame: { url: "kilo-desktop://app/" } },
  ])
    assert.equal(select(fake, "ru-RU"), false);
  for (const id of [
    "fr-FR\n",
    "en",
    "../../../tmp",
    null,
    ["ru-RU"],
    "constructor",
    "__proto__",
  ])
    assert.equal(select(event(), id), false);
  assert.deepEqual(fs.readdirSync(dir), []);
  assert.equal(select(event(), "ru-RU"), true);
  assert.equal(first.active, "fr-FR");
  assert.equal(load().active, "ru-RU");
  assert.equal(fs.readdirSync(dir).length, 1);
  assert.equal(select(event(), "auto"), true);
  assert.equal(load().active, "zh-TW");
});
test("Restart requires a saved change and a second, explicit confirmation", async (t) => {
  const { load, state, handlers, event } = fixture(t);
  load();
  const restart = handlers["kilo-l10n:restart"];
  const main = event();
  assert.equal(await restart(main), false);
  assert(handlers["kilo-l10n:select"](main, "ja-JP"));
  assert.equal(await restart(event("https://untrusted.invalid/")), false);
  assert.equal(state.ask, 0);
  assert.equal(await restart(main), false);
  assert.equal(state.quit, 0);
  assert.equal(state.relaunch, 0);
  state.allow = true;
  assert.equal(await restart(main), true);
  assert.equal(state.quit, 1);
  assert.equal(state.relaunch, 1);
});
test("Cancelling Kilo's close prompt cannot restart it after a later normal quit", async (t) => {
  const { app, load, state, handlers, event } = fixture(t);
  const session = load();
  app.quit = () => session.cancelRestart();
  state.allow = true;
  assert(handlers["kilo-l10n:select"](event(), "fr-FR"));
  assert(handlers["kilo-l10n:select"](event(), "de-DE"));
  await handlers["kilo-l10n:restart"](event());
  app.emit("quit");
  assert.equal(state.relaunch, 0);
});
