"use strict";

// Render with Kilo's own React instance. No translation of DOM text, code,
// command output, file paths or content supplied by opening a workspace.
function makePicker(React, jsx, catalog, bridge) {
  const { languages } = catalog;
  const active = bridge?.active || "en-US";
  let next = bridge?.selected || active;
  const h = jsx.jsx,
    hs = jsx.jsxs;
  return function LanguagePicker({ compact = false }) {
    const [selected, setSelected] = React.useState(next);
    const [busy, setBusy] = React.useState(false);
    const [failed, setFailed] = React.useState(false);
    React.useEffect(
      () =>
        bridge?.watchSelection?.((code) => {
          next = code;
          setSelected(code);
        }),
      [],
    );
    const id = selected === "auto" ? bridge.system : selected;
    const changed = active !== id;
    const now = languages[active],
      ui = languages[id] || now;
    async function update(event) {
      const code = event.currentTarget.value;
      setBusy(true);
      try {
        if (!(await bridge.select(code))) throw Error();
        setFailed(false);
        // A late save acknowledgement must not replace a newer selection.
        if (!bridge.watchSelection) {
          next = code;
          setSelected(code);
        }
      } catch {
        setFailed(true);
      } finally {
        setBusy(false);
      }
    }
    const select = h("select", {
      "aria-label": now[1],
      "data-qa-id": "kilo-language-select",
      className: "kilo-language-select",
      value: selected,
      disabled: !bridge,
      "aria-busy": busy,
      onChange: update,
      children: ["auto", ...Object.keys(languages)].map((code) =>
        h(
          "option",
          {
            value: code,
            lang: code === "auto" ? active : code,
            children: code === "auto" ? now[2] : languages[code][0],
          },
          code,
        ),
      ),
    });
    const restart = changed
      ? h("button", {
          type: "button",
          className: "kilo-restart",
          "data-qa-id": "kilo-language-restart",
          lang: id,
          disabled: busy,
          onClick: async () => {
            try {
              await bridge.restart();
            } catch {
              setFailed(true);
            }
          },
          children: ui[6],
        })
      : null;
    return hs("div", {
      "data-qa-id": compact ? "onboarding-language" : "appearance-language",
      className: compact ? "kilo-language compact" : "kilo-language",
      children: [
        compact
          ? null
          : hs("div", {
              className: "kilo-language-copy",
              children: [
                h("div", { className: "font-medium", children: now[1] }),
                h("div", {
                  className: "text-muted-foreground",
                  role: "status",
                  lang: changed && !failed ? id : active,
                  children: failed ? now[5] : changed ? ui[4] : now[3],
                }),
              ],
            }),
        compact && failed
          ? h("span", { role: "alert", children: now[5] })
          : null,
        hs("div", {
          className: "kilo-language-actions",
          children: [
            h("svg", {
              "aria-hidden": true,
              width: 16,
              height: 16,
              viewBox: "0 0 24 24",
              fill: "none",
              stroke: "currentColor",
              strokeWidth: 1.7,
              children: h("path", {
                d: "M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0ZM3 12h18M12 3c5 5 5 13 0 18-5-5-5-13 0-18Z",
              }),
            }),
            select,
            restart,
          ],
        }),
      ],
    });
  };
}
module.exports = makePicker;
