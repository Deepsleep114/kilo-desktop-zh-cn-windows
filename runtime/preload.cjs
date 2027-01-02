"use strict";
function exposeLanguage(electron) {
  const args = process.argv.findLast((s) => s.startsWith("--kilo-i18n="));
  if (!args || !process.isMainFrame) return;
  const [active, selected, system] = args
    .slice("--kilo-i18n=".length)
    .split(",");
  const ipc = electron.ipcRenderer;
  const listeners = new Set();
  let current = selected;
  function changed(_event, id) {
    current = id;
    for (const listener of listeners) listener(id);
  }
  electron.contextBridge.exposeInMainWorld("kiloLanguage", {
    active,
    selected,
    system,
    select: (id) => ipc.invoke("kilo-l10n:select", id),
    restart: () => ipc.invoke("kilo-l10n:restart"),
    watchSelection(callback) {
      if (typeof callback !== "function") return;
      // Never pass the Electron event or any sender handles into the page.
      const listener = (id) => callback(id);
      listeners.add(listener);
      if (listeners.size === 1) {
        ipc.on("kilo-l10n:pending", changed);
        ipc.send("kilo-l10n:watch", true);
      } else listener(current);
      return () => {
        if (listeners.delete(listener) && listeners.size === 0) {
          ipc.removeListener("kilo-l10n:pending", changed);
          ipc.send("kilo-l10n:watch", false);
        }
      };
    },
  });
}
module.exports = exposeLanguage;
