"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const vm = require("node:vm");
const { EventEmitter } = require("node:events");
const expose = require("../runtime/preload.cjs");
const makePicker = require("../runtime/renderer.cjs");
const languages = require("../locales/languages.json");

function preload(isMainFrame, argv = ["--kilo-i18n=en-US,en-US,zh-CN"]) {
  const ipc = new EventEmitter(), calls = [];
  ipc.send = (...args) => calls.push(args);
  ipc.invoke = async (...args) => {
    calls.push(args);
    return true;
  };
  let bridge;
  const contextBridge = {
    exposeInMainWorld(key, api) {
      assert.equal(key, "kiloLanguage");
      bridge = api;
    },
  };
  // Match the build's standalone injection without modifying Node's process.
  vm.runInNewContext("(" + expose + ")(electron)", {
    process: { argv, isMainFrame },
    electron: { ipcRenderer: ipc, contextBridge },
  });
  return { ipc, bridge, calls };
}

test("The language bridge requires the main frame and the language argument", () => {
  assert.equal(preload(false).bridge, undefined);
  assert.equal(preload(true, ["--other"]).bridge, undefined);
});

test("The preload exposes fixed channels, no event objects and one removable subscription", async () => {
  const { ipc, bridge, calls } = preload(true);
  const values = [];
  const unwatch = bridge.watchSelection((...args) => values.push(args));
  ipc.emit("kilo-l10n:pending", { sender: ipc }, "de-DE");
  const second = bridge.watchSelection((...args) => values.push(args));
  assert.equal(ipc.listenerCount("kilo-l10n:pending"), 1);
  unwatch();
  unwatch();
  ipc.emit("kilo-l10n:pending", { sender: ipc }, "auto");
  second();
  assert.deepEqual(values, [["de-DE"], ["de-DE"], ["auto"]]);
  assert.equal(ipc.listenerCount("kilo-l10n:pending"), 0);
  await bridge.select("fr-FR");
  await bridge.restart();
  assert.deepEqual(calls, [
    ["kilo-l10n:watch", true],
    ["kilo-l10n:watch", false],
    ["kilo-l10n:select", "fr-FR"],
    ["kilo-l10n:restart"],
  ]);
});

test("Two mounted pickers in one window agree on the pending choice until restart", async () => {
  const { ipc, bridge } = preload(true);
  let current, idx;
  const react = {
    useState(value) {
      const state = current, i = idx++;
      if (!(i in state)) state[i] = value;
      return [state[i], (next) => { state[i] = next; }];
    },
    useEffect(effect) {
      if (!current.stop) current.stop = effect();
    },
  };
  const h = (type, props) => ({ type, props });
  const picker = makePicker(react, { jsx: h, jsxs: h }, { languages }, bridge);
  const welcome = [], settings = [];
  function render(state) {
    current = state;
    idx = 0;
    const controls = picker({ compact: state === welcome }).props.children[2];
    return controls.props.children[1].props;
  }
  const first = render(welcome);
  render(settings);
  await first.onChange({ currentTarget: { value: "de-DE" } });
  ipc.emit("kilo-l10n:pending", {}, "de-DE");
  assert.equal(render(welcome).value, "de-DE");
  assert.equal(render(settings).value, "de-DE");
  assert.equal(bridge.active, "en-US");
  welcome.stop();
  settings.stop();
  assert.equal(ipc.listenerCount("kilo-l10n:pending"), 0);
});
