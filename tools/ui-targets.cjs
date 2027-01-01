"use strict";

// The pinned renderer stores two lists of option labels outside JSX. Bind
// them to the actual selector that reads the array, not just its spelling.
const groups = {
  lineSpacing: ["Tight", "Normal", "Loose"],
  columnWidth: ["Narrow", "Medium", "Wide"],
};
const progress = new Map([
  ["pull", "Pulling..."],
  ["push", "Pushing..."],
  ["commit", "Committing..."],
]);
function literal(n) {
  if (n?.type === "StringLiteral") return n.value;
  if (n?.type === "TemplateLiteral" && n.expressions.length === 0)
    return n.quasis[0].value.cooked;
  return null;
}
function prop(obj, key) {
  if (obj?.type !== "ObjectExpression") return;
  return obj.properties.find(
    (p) =>
      p.type === "ObjectProperty" &&
      !p.computed &&
      (p.key.name ?? p.key.value) === key,
  )?.value;
}
function memberName(expr) {
  return expr?.type === "MemberExpression" && !expr.computed
    ? expr.property.name
    : undefined;
}
function id(n) {
  return n?.type === "Identifier" ? n.name : undefined;
}
function createTargets() {
  const arrays = new Map(),
    used = new Map(),
    git = [];
  function observe(n, parents) {
    if (n.type === "ArrayExpression" && n.elements.length === 3) {
      const decl = parents.at(-1);
      if (
        decl?.type !== "VariableDeclarator" ||
        !id(decl.id) ||
        parents.at(-3)?.type !== "Program"
      )
        return;
      for (const [setting, words] of Object.entries(groups)) {
        if (words.every((word, i) => literal(n.elements[i]) === word))
          arrays.set(decl.id.name, { setting, words, nodes: n.elements });
      }
    } else if (
      n.type === "ObjectProperty" &&
      n.key.name === "label" &&
      n.value.type === "MemberExpression" &&
      n.value.computed
    ) {
      const obj = parents.at(-1),
        call = parents.at(-2);
      if (call?.type !== "CallExpression" || call.arguments[1] !== obj) return;
      const index = id(n.value.property),
        selected = prop(obj, "selected"),
        handler = prop(obj, "onSelect");
      if (
        !index ||
        selected?.type !== "BinaryExpression" ||
        selected.operator !== "===" ||
        id(selected.right) !== index
      )
        return;
      const setting = memberName(selected.left);
      if (
        !Object.hasOwn(groups, setting) ||
        handler?.type !== "ArrowFunctionExpression" ||
        handler.body.type !== "CallExpression"
      )
        return;
      if (id(prop(handler.body.arguments[0], setting)) === index)
        used.set(id(n.value.object), setting);
    } else if (
      n.type === "CallExpression" &&
      n.arguments.length === 2 &&
      id(n.callee)
    ) {
      const action = literal(n.arguments[1]),
        text = progress.get(action);
      if (!text || literal(n.arguments[0]) !== text) return;
      // The callback sets the progress text immediately before the matching
      // awaited Git operation. Do not change calls to analytics or logging.
      const seq = parents.at(-1);
      if (seq?.type !== "SequenceExpression") return;
      const next = seq.expressions[seq.expressions.indexOf(n) + 1];
      if (
        next?.type !== "AwaitExpression" ||
        next.argument.type !== "CallExpression"
      )
        return;
      const method = next.argument.callee;
      if (
        memberName(method) !== action ||
        memberName(method.object) !== "methods"
      )
        return;
      if (!prop(next.argument.arguments[0], "directory")) return;
      const fn = parents.findLast((p) =>
        /^(FunctionExpression|FunctionDeclaration|ArrowFunctionExpression)$/.test(
          p.type,
        ),
      );
      if (!fn?.async || !fn.params.some((p) => id(p) === id(n.callee))) return;
      git.push({ setting: action, words: [text], nodes: [n.arguments[0]] });
    }
  }
  function finish(required, replace) {
    const found = [...arrays]
      .filter(([name, g]) => used.get(name) === g.setting)
      .map(([, g]) => g)
      .concat(git);
    if (required) {
      for (const key of [...Object.keys(groups), ...progress.keys()]) {
        const count = found.filter((g) => g.setting === key).length;
        if (count !== 1)
          throw Error(
            "Version guard: " +
              key +
              " UI anchor count " +
              count +
              " (expected 1)",
          );
      }
    }
    for (const group of found)
      group.nodes.forEach((node, i) => replace(node, group.words[i]));
  }
  return { observe, finish };
}
module.exports = { createTargets };
