"use strict";

// No paths or general IPC primitives are accepted from the UI.
function languageState(app, ipc, dialog, fs, path, catalog, resolve) {
  const { languages } = catalog;
  const valid = (s) =>
    typeof s === "string" && (s === "auto" || Object.hasOwn(languages, s));
  const read = (file) => {
    try {
      const id = fs.readFileSync(file, "utf8").trim();
      return valid(id) ? id : null;
    } catch {
      return null;
    }
  };
  const profile =
    app.commandLine.getSwitchValue("user-data-dir") ||
    path.join(app.getPath("appData"), "Kilo Desktop Intl");
  const config = path.join(profile, "interface-language.txt");
  const seed = path.join(
    path.dirname(process.execPath),
    "initial-language.txt",
  );
  let selected = read(config) || read(seed) || "auto";
  let preferred;
  try {
    preferred = app.getPreferredSystemLanguages()[0];
  } catch {}
  if (!preferred) {
    try {
      preferred = app.getSystemLocale();
    } catch {}
  }
  const system = resolve(
    preferred || Intl.DateTimeFormat().resolvedOptions().locale,
    languages,
  );
  const active = selected === "auto" ? system : selected;
  const authorized = ({ sender, senderFrame }) => {
    if (
      !senderFrame ||
      senderFrame !== sender.mainFrame ||
      sender.getType() !== "window"
    )
      return false;
    try {
      const u = new URL(senderFrame.url);
      return (
        u.protocol === "kilo-desktop:" &&
        u.host === "app" &&
        (u.pathname === "/" ||
          u.pathname === "/index.html" ||
          u.pathname === "")
      );
    } catch {
      return false;
    }
  };
  ipc.handle("kilo-l10n:select", (event, id) => {
    if (!authorized(event) || !valid(id) || asking || pending) return false;
    const tmp = config + "." + process.pid + "." + Date.now() + ".tmp";
    let created = false;
    try {
      fs.mkdirSync(profile, { recursive: true });
      fs.writeFileSync(tmp, id + "\n", { encoding: "utf8", flag: "wx" });
      created = true;
      fs.renameSync(tmp, config);
      selected = id;
      return true;
    } catch {
      if (created)
        try {
          fs.unlinkSync(tmp);
        } catch {}
      return false;
    }
  });
  let asking = false;
  let pending = false;
  function relaunch() {
    pending = false;
    app.relaunch();
  }
  function cancelRestart() {
    app.removeListener("quit", relaunch);
    pending = false;
  }
  ipc.handle("kilo-l10n:restart", async (event) => {
    if (!authorized(event) || asking || pending) return false;
    const id = selected === "auto" ? system : selected;
    if (id === active) return false;
    asking = true;
    try {
      const ui = languages[id];
      const answer = await dialog.showMessageBox({
        type: "question",
        title: "Kilo Desktop",
        message: ui[7],
        buttons: [ui[8], ui[6]],
        defaultId: 0,
        cancelId: 0,
        noLink: true,
      });
      if (answer.response !== 1 || !authorized(event)) return false;
      // The normal Kilo shutdown flow still decides whether it is safe to quit.
      // A user veto in that flow cancels the queued relaunch.
      pending = true;
      app.once("quit", relaunch);
      try {
        app.quit();
      } catch (error) {
        cancelRestart();
        throw error;
      }
      return true;
    } finally {
      asking = false;
    }
  });
  return {
    active,
    cancelRestart,
    get args() {
      return "--kilo-i18n=" + [active, selected, system].join(",");
    },
  };
}
module.exports = languageState;
