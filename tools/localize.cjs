const parser = require("@babel/parser");
const dict = require("../locales/zh-CN.json");
const base = require("../locales/main.zh-CN.json");
for (let [k, v] of Object.entries(base)) dict[k] ??= v;
for (let i = 1; i < 10; i++) {
  dict["Go to session " + i] = "转到会话 " + i;
  dict["Go to tab " + i] = "转到标签页 " + i;
}
const ui =
  /^(title|heading|description|subtitle|name|label|category|aria-label|tooltip|displayName|placeholder|helpText|unavailableHint|detail|hint|message|ariaLabel|toolsLabel|titleText|buttonLabel|help|pendingLabel|emptyLabel|labelText|accessibleTitle|accessibleAction|liveVerb|doneVerb|featureName|statusLabel|statusNote|listTitle|fitLabel|shortLabel|subline|searchPlaceholder|inputAriaLabel|errorTitle|alt|children)$/;
const ph = "$" + "{…}";
const report = [];
const missed = new Set();
function get(dict, key) {
  return Object.hasOwn(dict, key) ? dict[key] : null;
}
function localizeJson(str) {
  let ob;
  try {
    ob = JSON.parse(str);
  } catch {
    return str;
  }
  function walk(node) {
    if (!node || typeof node !== "object") return;
    for (const [k, v] of Object.entries(node)) {
      if (typeof v === "string" && ui.test(k) && get(dict, v)) {
        node[k] = dict[v];
        report.push(["manifest", v, dict[v]]);
      } else walk(v);
    }
  }
  walk(ob);
  return JSON.stringify(ob);
}
function transform(s, main = false) {
  const src = parser.parse(s, { sourceType: "module" }),
    changes = [],
    stack = [];
  function change(n, zh) {
    if (n.type === "StringLiteral")
      changes.push([n.start, n.end, JSON.stringify(zh)]);
    else {
      let texts = zh.split(ph);
      if (texts.length !== n.quasis.length) throw Error(zh);
      for (let i = 0; i < texts.length; i++)
        changes.push([
          n.quasis[i].start,
          n.quasis[i].end,
          texts[i]
            .replaceAll("\\", "\\\\")
            .replaceAll("\x60", "\\\x60")
            .replaceAll("$" + "{", "\\$" + "{"),
        ]);
    }
  }
  function translate(n) {
    let tpl = n.type === "TemplateLiteral";
    let pos = n.start;
    const par = stack.at(-1),
      kind = par.type;
    let str = tpl ? n.quasis.map((q) => q.value.cooked).join(ph) : n.value;
    if (!str || str.length < 2) return;
    let ctx = s.slice(Math.max(0, pos - 85), pos),
      key = kind === "ObjectProperty" ? par.key.name || par.key.value : "";
    if (ctx.endsWith("JSON.parse(") && str.startsWith('{"extensions":')) {
      change(n, localizeJson(str));
      return;
    }
    if (
      str.length > 550 ||
      kind === "TaggedTemplateExpression" ||
      par.key === n ||
      /^(SwitchCase|ImportDeclaration|ExportNamedDeclaration|MemberExpression|ObjectMethod)$/.test(
        kind,
      )
    )
      return;
    const inChildren =
      kind === "ArrayExpression" && stack.at(-2)?.key?.name === "children";
    const menu = ctx.endsWith("=r(") && pos > 5148000 && pos < 5151000;
    const labels = ui.test(key);
    if (main) {
      let tr = get(base, str) || get(dict, str);
      if (
        tr &&
        !tpl &&
        ((labels && key !== "name") ||
          /buttons: \[[^\]]*$|filters: \[\{ name: $|^.+(?:message|buttons|detail): [^;]{1,50} ?[?:] $/.test(
            ctx,
          ))
      ) {
        change(n, tr);
        report.push(["main", str, tr]);
      }
      return;
    }
    let tr = get(dict, str);
    if (!tpl && !labels && !str.includes("text-sm")) return;
    if (
      (pos < 178000 && !(pos >= 155300 && pos < 157000 && labels)) ||
      /^\s*(?:className|id|action|type|method|role|status|mode|key|protocol|command|event|kind|scope|testId|api|code|language|content|prompt|model|url|href|path|icon|shortcut|example|input|defaultValue|keybinding|channel|format|valueFrom|variant|data-.*|reason)$/i.test(
        key,
      )
    )
      return;
    if (str === "View" && [2086895, 5149808, 5478569, 5479984].includes(pos))
      tr = menu ? "视图" : "查看";
    if (str === "Read" && key === "doneVerb") tr = "已读取";
    if (str === "Reading" && key === "liveVerb") tr = "正在读取";
    if (
      (str === "Command" && key === "name") ||
      str === "No message is being spoken" ||
      (str === "Error" && pos < 3000000) ||
      (str === "Location" && kind === "CallExpression") ||
      (str === "Skill" && kind === "CallExpression")
    )
      return;
    if (
      key === "name" &&
      !/^(Blue|Purple|Pink|Red|Orange|Green|Theme|Low|Med|High)$/.test(str)
    )
      return;
    if (
      key === "value" &&
      !["Free", "All workspaces", ph + " tokens"].includes(str)
    )
      return;
    if (str === "Archived" && kind === "BinaryExpression")
      tr = get(dict, "Archived");
    if (!tr) {
      if (
        (labels || inChildren) &&
        /^[A-Z][a-z]+(?: [A-Za-z]{2,})/.test(str) &&
        str.length < 180
      )
        missed.add(str);
      return;
    }
    if (
      kind === "BinaryExpression" &&
      !["Commit & push", "Archived", "Back to reference "].includes(str)
    )
      return;
    if (
      kind === "ArrayExpression" &&
      !inChildren &&
      !/xqn=\[|Vbe=\[|Hbe=\[/.test(ctx) &&
      !str.includes(" ")
    )
      return;
    if (
      kind === "CallExpression" ||
      kind === "OptionalCallExpression" ||
      kind === "NewExpression"
    ) {
      if (
        /(?:\.includes|\.startsWith|\.endsWith|\.indexOf|\.has|\.get|\.set|\.push|\.replace|\.notify|\.split|\.match|\.warn|\.info|\.log|\.debug|\.track|\.filter|\.startsWith|\.emit)\($/.test(
          ctx,
        ) &&
        str !== "this channel"
      )
        return;
      if (
        !menu &&
        !/(?:GL|Vh|Error|\.error|\.success|\.warning|\.message)\($/.test(ctx) &&
        !str.includes(" ")
      )
        return;
    }
    if (!labels && !inChildren && !menu && pos >= 1700000 && pos < 1985000)
      return;
    if (
      !labels &&
      !inChildren &&
      key &&
      /^(?:graph|gitGraph|.*Diagram.*|pie|packet.*|sankey.*|flowchart|quadrantChart|mindmap|architecture.*|xychart.*|block.*|journey|kanban|timeline|object|snapshots-disabled)$/.test(
        key,
      )
    )
      return;
    if (
      [
        "contribution",
        "breadcrumb",
        "contributes",
        "event",
        "session",
        "default",
        "proxy",
        "days",
        "or",
        "here",
      ].includes(str) &&
      !labels &&
      !inChildren
    )
      return;
    if (str === "View" && menu) tr = "视图";
    if (str === "Commit & push") tr = "提交并推送";
    change(n, tr);
    report.push([pos, str, tr]);
  }
  function visit(n) {
    if (!n || !n.type) return;
    if (n.type === "TemplateLiteral" || n.type === "StringLiteral")
      translate(n);
    stack.push(n);
    for (let k in n) {
      if (k === "loc" || k === "extra" || k.endsWith("Comments")) continue;
      let v = n[k];
      if (!v || typeof v !== "object") continue;
      if (Array.isArray(v)) {
        for (let e of v) if (e?.type) visit(e);
      } else if (v.type) visit(v);
    }
    stack.pop();
  }
  visit(src.program);
  changes.sort((a, b) => a[0] - b[0]);
  let out = [],
    last = 0;
  for (let [i, j, z] of changes) {
    if (i < last) throw Error("overlap");
    out.push(s.slice(last, i), z);
    last = j;
  }
  out.push(s.slice(last));
  s = out.join("");
  if (!main) {
    s = s
      .replace(
        "今天想做些什么 · \x60,(0,$.jsx)(\x60span\x60,{children:i.name}),\x60?",
        "今天想在 \x60,(0,$.jsx)(\x60span\x60,{children:i.name}),\x60 做些什么？",
      )
      .replace(
        "\x60$" +
          "{n} tool $" +
          "{n===1?\x60step\x60:\x60steps\x60} hidden\x60",
        "\x60已隐藏 $" + "{n} 个工具步骤\x60",
      )
      .replace(
        "You’re signed in. The agent can use \x60,n,\x60 again.",
        "已登录。智能体可再次使用 \x60,n,\x60。",
      )
      .replace(
        "You chose not to sign in, so the agent won’t use \x60,n,\x60 until you do.",
        "你选择了暂不登录，登录前智能体不会使用 \x60,n,\x60。",
      );
  } else {
    function edit(a, b) {
      if (s.split(a).length !== 2) throw Error("Version guard " + a);
      s = s.replace(a, () => b);
    }
    edit('stable: "Kilo Desktop"', 'stable: "Kilo Desktop ZH"');
    edit('stable: "Kilo"', 'stable: "Kilo 中文版"');
    edit(
      "windowsAppUserModelId: \x60com.squirrel.$" + "{i}.$" + "{r}\x60",
      'windowsAppUserModelId: "Local.Kilo.ZH.103"',
    );
    edit(
      "this.#e.setAsDefaultProtocolClient(t);",
      "/* standalone build: preserve the official client URL association */",
    );
    edit(
      "let t = this.#b(e.track);",
      'let t = "本地中文构建不自动更新。请单独更新官方原版。";',
    );
  }
  parser.parse(s, { sourceType: "module" });
  return s;
}

module.exports = { transform, report, missed };
