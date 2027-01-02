const parser = require("@babel/parser");
const { manifest } = require("../runtime/language.cjs");
const { createTargets } = require("./ui-targets.cjs");
const dict = require("../locales/zh-CN.json");
const ui =
  /^(title|heading|description|subtitle|name|label|category|aria-label|tooltip|displayName|placeholder|helpText|unavailableHint|detail|hint|message|ariaLabel|toolsLabel|titleText|buttonLabel|help|pendingLabel|emptyLabel|labelText|accessibleTitle|accessibleAction|liveVerb|doneVerb|featureName|statusLabel|statusNote|listTitle|fitLabel|shortLabel|subline|searchPlaceholder|inputAriaLabel|errorTitle|alt|children)$/;
const ph = "$" + "{…}";
// These messages are assembled as an array, then rendered in the Conda
// permission summary. Other push() calls must keep their original data.
const condaWarnings = new Set([
  "Unknown channel: " + ph,
  "Non-default package source: " + ph,
  "Removes the entire environment and all of its packages. This is irreversible — review carefully before allowing.",
  "Updates all packages in the environment; this can break it.",
  "Takes highest priority over your existing channels.",
]);
function get(dict, key) {
  return Object.hasOwn(dict, key) ? dict[key] : null;
}
function editOnce(s, a, b) {
  if (s.split(a).length !== 2) throw Error("Version guard: " + a);
  return s.replace(a, () => b);
}

function transform(s, main = false, { requireTargets = false, report, missed } = {}) {
  const targets = createTargets();
  const src = parser.parse(s, { sourceType: "module" }),
    changes = [],
    stack = [];
  function change(n, key) {
    const id = JSON.stringify(key);
    if (n.type === "StringLiteral" || !n.expressions.length) {
      changes.push([n.start, n.end, "__kl(" + id + ")"]);
      return;
    }
    // Replace only quasi text, never the expressions themselves. Keep the
    // original left-to-right evaluation, coercion and possible nested labels.
    const q = n.quasis;
    changes.push([n.start, q[0].end, "__kl(" + id + ",`"]);
    for (let j = 1; j < q.length - 1; j++)
      changes.push([q[j].start, q[j].end, "`,`"]);
    changes.push([q.at(-1).start, n.end, "`)"]);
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
      manifest(str, (k) => {
        if (get(dict, k)) report?.push(["manifest", k, dict[k]]);
        return k;
      });
      changes.push([n.start - "JSON.parse(".length, n.start, "__klManifest("]);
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
    const menu = ctx.endsWith("=r(") && pos > 5599300 && pos < 5600300;
    const context =
      str === "View" && (menu || main)
        ? "menu"
        : str === "Read" && key === "doneVerb"
          ? "done"
          : str === "Reading" && key === "liveVerb"
            ? "live"
            : "";
    const msg = context ? context + "\u0004" + str : str;
    const labels = ui.test(key);
    if (main) {
      let tr = get(dict, msg);
      if (
        tr &&
        ((labels && key !== "name") ||
          ((kind === "ConditionalExpression" || kind === "LogicalExpression") &&
            /^(message|detail|title|description|category)$/.test(
              stack.at(-2)?.key?.name,
            )) ||
          /buttons: \[[^\]]*$|filters: \[\{ name: $|^.+(?:message|buttons|detail): [^;]{1,50} ?[?:] $/.test(
            ctx,
          ))
      ) {
        change(n, msg);
        report?.push(["main", msg, tr]);
      }
      return;
    }
    let tr = get(dict, msg);
    if (!tpl && !labels && !str.includes("text-sm")) return;
    if (
      (pos < 178000 && !(pos >= 152500 && pos < 154800 && labels)) ||
      /^\s*(?:className|id|action|type|method|role|status|mode|key|protocol|command|event|kind|scope|testId|api|code|language|content|prompt|model|url|href|path|icon|shortcut|example|input|defaultValue|keybinding|channel|format|valueFrom|variant|data-.*|reason)$/i.test(
        key,
      )
    )
      return;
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
    if (
      str === "Archived" &&
      kind === "BinaryExpression" &&
      !/===|!==/.test(ctx)
    )
      return;
    if (!tr) {
      if (
        (labels || inChildren) &&
        /^[A-Z][a-z]+(?: [A-Za-z]{2,})/.test(str) &&
        str.length < 180
      )
        missed?.add(str);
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
        /(?:\.includes|\.startsWith|\.endsWith|\.indexOf|\.has|\.get|\.set|\.push|\.replace|\.notify|\.split|\.match|\.warn|\.info|\.log|\.debug|\.track|\.filter|\.emit)\($/.test(
          ctx,
        ) &&
        str !== "this channel" &&
        !(
          ctx.endsWith(".push(") &&
          condaWarnings.has(str) &&
          stack.some(
            (p) => p.type === "ObjectProperty" && p.key.name === "PermissionDetail",
          )
        )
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
    change(n, msg);
    report?.push([pos, msg, tr]);
  }
  function visit(n) {
    if (!n || !n.type) return;
    if (!main) targets.observe(n, stack);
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
  if (!main)
    targets.finish(requireTargets, (node, key) => {
      if (!get(dict, key)) throw Error("Missing UI translation key: " + key);
      change(node, key);
      report?.push([node.start, key, dict[key]]);
    });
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
  if (main) {
    s = editOnce(s, 'stable: "Kilo Desktop"', 'stable: "Kilo Desktop Intl"');
    s = editOnce(s, 'stable: "Kilo"', 'stable: "Kilo Multilingual"');
    s = editOnce(
      s,
      "windowsAppUserModelId: `com.squirrel.${i}.${r}`",
      'windowsAppUserModelId: "Local.Kilo.Multilingual"',
    );
    s = editOnce(
      s,
      "this.#e.setAsDefaultProtocolClient(n);",
      "/* Keep the official URL association. */",
    );
    s = editOnce(
      s,
      "let t = this.#C(e.track);",
      'let t = __kl("This community build does not update automatically.");',
    );
    s = editOnce(
      s,
      "additionalArguments: [...n?.webPreferences?.additionalArguments ?? []]",
      "additionalArguments: [...n?.webPreferences?.additionalArguments ?? [], __klState.args]",
    );
  }
  parser.parse(s, { sourceType: "module" });
  return s;
}

module.exports = { transform, editOnce };
