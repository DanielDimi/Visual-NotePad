import { createHighlighterCore } from "shiki/core";
import { createJavaScriptRegexEngine } from "shiki/engine/javascript";
const languages = {
  php: () => import("shiki/langs/php.mjs"),
  javascript: () => import("shiki/langs/javascript.mjs"),
  java: () => import("shiki/langs/java.mjs"),
  html: () => import("shiki/langs/html.mjs"),
  css: () => import("shiki/langs/css.mjs"),
  json: () => import("shiki/langs/json.mjs"),
  xml: () => import("shiki/langs/xml.mjs"),
  typescript: () => import("shiki/langs/typescript.mjs"),
  python: () => import("shiki/langs/python.mjs"),
  bash: () => import("shiki/langs/bash.mjs"),
};
const highlighter = createHighlighterCore({
  engine: createJavaScriptRegexEngine(),
  themes: [
    import("shiki/themes/github-light.mjs"),
    import("shiki/themes/github-dark.mjs"),
  ],
  langs: [],
});
export async function highlight(code: string, key: string) {
  const lang = key === "js" ? "javascript" : key === "ts" ? "typescript" : key;
  if (!Object.hasOwn(languages, lang)) return;
  const engine = await highlighter;
  await engine.loadLanguage(languages[lang as keyof typeof languages]());
  return engine.codeToTokens(code, {
    lang,
    themes: { light: "github-light", dark: "github-dark" },
  }).tokens;
}
