"use strict";
function exposeLanguage(electron) {
  const args = process.argv.findLast((s) => s.startsWith("--kilo-i18n="));
  if (!args || !process.isMainFrame) return;
  const [active, selected, system] = args
    .slice("--kilo-i18n=".length)
    .split(",");
  electron.contextBridge.exposeInMainWorld("kiloLanguage", {
    active,
    selected,
    system,
    select: (id) => electron.ipcRenderer.invoke("kilo-l10n:select", id),
    restart: () => electron.ipcRenderer.invoke("kilo-l10n:restart"),
  });
}
module.exports = exposeLanguage;
