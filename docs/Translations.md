# Maintaining translations

Language files are UTF-8 JSON objects in `locales/`. Use the original English text as the key. The English UI uses the original strings. `zh-CN.json` provides the list of reviewed source keys for this release. All other dictionaries must have exactly the same keys.

* Keep `${…}` placeholders, including the count and order. They carry existing values. Never translate user text, code, model identifiers or placeholders. A preposition or suffix may be shared across several screens. Inspect the context before changing it.
* A key may contain a context prefix separated by `\u0004`. For example, `menu\u0004View` is the name of a menu. Plain `View` is an action. The prefix is never shown to users.
* For numeric labels whose first placeholder is a count, a translation may be an object with `one`, `few`, `many` and `other` forms. `other` is required. Use the rules of the destination locale. Prefer a neutral construction when the first value is preformatted.
* Terms such as API keys, permission scopes, destructive actions, Git branches and worktrees need review in context. Automated checks cover key sets, placeholder counts and selected script anomalies. They cannot establish semantic correctness.
* UI picker labels and confirmations are in `locales/languages.json`. Installer text is in `installer/strings.txt`. For a new locale, update both registries, the C# column count, locale routing and the tests together. Use native-language names so users can return to a familiar language.

For maintainers, use `npm run validate`, `npm test` and `npm run extract` before rebuilding. Test the installed executable at typical screen widths. Check both switching to the locale and leaving it. Keep the source references and copyright notices in [NOTICE.md](../NOTICE.md).

## 反馈译文

请说明 Kilo 版本、语言、界面位置、原文和你建议的译法。附图时请遮住账号、密钥、项目路径和私人代码。
