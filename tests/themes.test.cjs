const { test } = require("node:test");
const assert = require("node:assert/strict");
const {
  validateTheme,
  validatePreferences,
  selected,
  choose,
  presets,
} = require("../desktop/themes");
test("legacy light and dark preferences migrate without rewriting drafts", () => {
  for (const [index, dark] of [true, false].entries())
    assert.equal(selected({ dark }).name, presets[index].name);
  for (const t of presets) {
    validateTheme(t);
    const ws = choose({ dark: true }, t);
    validatePreferences(ws);
    assert.equal(selected(ws), t);
  }
});
test("strict themes reject CSS injection, extra fields, invalid IDs and duplicates", () => {
  const valid = { ...presets[0], name: "Tema 1" };
  for (const t of [
    { ...valid, colors: { ...valid.colors, ink: valid.colors.bg } },
    undefined,
    null,
    {},
    { ...valid, version: 2 },
    { ...valid, base: "x" },
    { ...valid, name: "  " },
    { ...valid, css: "a" },
    ...[
      "url(https://example.com)",
      "#fff",
      "#000000;",
      "var(--ink)",
      ["#123456"],
      null,
    ].map((bg) => ({ ...valid, colors: { ...valid.colors, bg } })),
  ])
    assert.throws(() => validateTheme(t));
  assert.throws(() =>
    validatePreferences({ dark: true, custom: [valid, valid] }),
  );
  assert.throws(() =>
    validatePreferences({ dark: true, custom: [presets[0]] }),
  );
  assert.throws(() => validatePreferences({ dark: true, theme: "missing" }));
});
