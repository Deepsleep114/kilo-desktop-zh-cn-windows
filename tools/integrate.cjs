"use strict";
const fs = require("node:fs");
const path = require("node:path");
const parser = require("@babel/parser");
const {
  systemLanguage,
  translator,
  manifest,
} = require("../runtime/language.cjs");
const main = require("../runtime/main.cjs");
const picker = require("../runtime/renderer.cjs");
const expose = require("../runtime/preload.cjs");
const version = require("./version.cjs");
const { transform, editOnce } = require("./localize.cjs");
const { collect, serialize } = require("./catalog.cjs");

function integrate(read) {
  const report = [];
  const missed = new Set();
  const catalog = collect();
  const moduleName = path.posix.basename(version.catalog);
  const result = {};
  const translate =
    "const __kl = (" +
    translator +
    ")(__klCatalog,__klState.active);\n" +
    "const __klManifest = s => (" +
    manifest +
    ")(s,__kl);\n";
  const searchEntry =
    '{id:"interface-language",title:__klCatalog.languages[__klState.active][1],section:"appearance",keywords:["language","locale","语言","語言","langue","язык","言語","언어","sprache","idioma",...Object.values(__klCatalog.languages).map(row=>row[0])]},';
  let core = transform(read(version.main), true, { report, missed });
  const mainSettings = '"kilo.shell/setting": [\n\t\t\t{\n\t\t\t\tid: "theme"';
  core = editOnce(
    core,
    mainSettings,
    mainSettings.replace("[", "[" + searchEntry),
  );
  const quitCheck = "t.requestQuit().then(async (e) => {";
  core = editOnce(
    core,
    quitCheck,
    quitCheck + "if (!e) __klState.cancelRestart();",
  );
  const header = [
    'import __klCatalog from "../renderer/main_window/assets/' +
      moduleName +
      '";',
    'import __klFS from "node:fs";',
    'import __klPath from "node:path";',
    'import {app as __klApp, ipcMain as __klIPC, dialog as __klDialog} from "electron";',
    "const __klState = (" +
      main +
      ")(__klApp,__klIPC,__klDialog,__klFS,__klPath,__klCatalog,(" +
      systemLanguage +
      "));",
    translate,
  ].join("\n");
  result[version.main] = Buffer.from(header + core);
  let preload = read(version.preload);
  preload = editOnce(
    preload,
    "e.contextBridge.exposeInMainWorld(`kernelBridge`,t);",
    "e.contextBridge.exposeInMainWorld(`kernelBridge`,t);(" + expose + ")(e);",
  );
  result[version.preload] = Buffer.from(preload);
  let ui = transform(read(version.renderer), false, {
    requireTargets: true,
    report,
    missed,
  });
  const uiSettings = '"kilo.shell/setting":[{id:`theme`';
  ui = editOnce(ui, uiSettings, uiSettings.replace("[", "[" + searchEntry));
  const prefix = [
    'import __klCatalog from "./' + moduleName + '";',
    'const __klState = globalThis.kiloLanguage || {active:"en-US"};',
    "document.documentElement.lang = __klState.active;",
    translate,
    'const __klParts=(key,value)=>{const [a,b]=__kl(key,"${…}").split("${…}");return [a,value,b];};',
    "let __klComponent;",
    "function __klPicker(props){return $.jsx(__klComponent??=(" +
      picker +
      ")(Z,$,__klCatalog,globalThis.kiloLanguage),props);}",
    "",
  ].join("\n");
  const replacements = [
    [
      'children:[__kl("By checking this box, I agree to the"),` `,$.jsx(`a`,{href:Hpe',
      'children:__klParts("By checking this box, I agree to the ${…}.",$.jsx(`a`,{href:Hpe',
    ],
    [
      '"data-qa-id":`onboarding-terms-link`,children:__kl("terms of service")}),`.`]',
      '"data-qa-id":`onboarding-terms-link`,children:__kl("terms of service")}))',
    ],
    [
      '"data-qa-id":`appearance-settings`,children:[p,g,I,R]',
      '"data-qa-id":`appearance-settings`,children:[p,$.jsx($I,{setting:"kilo.shell/interface-language",children:$.jsx(__klPicker,{})}),g,I,R]',
    ],
    [
      "$.jsx(`header`,{className:x,children:S})",
      "$.jsxs(`header`,{className:x,children:[$.jsx(__klPicker,{compact:true}),S]})",
    ],
    [
      '[__kl("What should we work on in "),$.jsx(`span`,{children:i.name}),`?`]',
      '__klParts("What should we work on in ${…}?",$.jsx(`span`,{children:i.name}))',
    ],
    [
      '[__kl("You’re signed in. The agent can use "),n,__kl(" again.")]',
      '__klParts("You’re signed in. The agent can use ${…} again.",n)',
    ],
    [
      '[__kl("You chose not to sign in, so the agent won’t use "),n,__kl(" until you do.")]',
      '__klParts("You chose not to sign in, so the agent won’t use ${…} until you do.",n)',
    ],
    [
      "`${n} tool ${n===1?`step`:`steps`} hidden`",
      '__kl(n===1?"${…} tool step hidden":"${…} tool steps hidden",String(n))',
    ],
  ];
  for (const [old, repl] of replacements) ui = editOnce(ui, old, repl);
  result[version.renderer] = Buffer.from(prefix + ui);
  for (const name of [version.renderer, version.main, version.preload]) {
    parser.parse(result[name].toString("utf8"), {
      sourceType: name === version.preload ? "script" : "module",
    });
  }
  const css = fs.readFileSync(
    path.resolve(__dirname, "../runtime/language.css"),
    "utf8",
  );
  result[version.html] = Buffer.from(
    editOnce(
      read(version.html),
      "</head>",
      "<style>" + css + "</style></head>",
    ),
  );
  result[version.catalog] = serialize(catalog);
  return {
    localized: result,
    report,
    missed: [...missed],
    locales: Object.keys(catalog.messages),
  };
}
module.exports = { integrate };
