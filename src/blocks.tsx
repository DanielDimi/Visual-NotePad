import { useEffect, useState, type CSSProperties } from "react";
import type { ThemedToken } from "shiki";
import type { Code } from "mdast";
import type { EditorView } from "codemirror";
const languages = [
  "php",
  "javascript",
  "js",
  "java",
  "html",
  "css",
  "json",
  "xml",
  "typescript",
  "ts",
  "python",
  "bash",
];
export function Image({
  url,
  id,
  alt,
}: {
  url: string;
  id: string;
  alt: string;
}) {
  const [src, set] = useState("");
  useEffect(() => {
    let live = true;
    set("");
    window.notes.image(id, url).then((value) => {
      if (live) set(value);
    });
    return () => {
      live = false;
    };
  }, [id, url]);
  return src ? (
    <img src={src} alt={alt} />
  ) : (
    <span title={url}>[{alt || "Imagen bloqueada"}]</span>
  );
}
export function Block({
  node,
  source,
  view,
}: {
  node: Code;
  source: string;
  view: EditorView;
}) {
  const [highlighted, set] = useState<{
    code: string;
    lang: string;
    tokens: ThemedToken[][];
  }>();
  const [copy, label] = useState("Copiar");
  const lang = node.lang ?? "",
    code = node.value;
  const start = node.position!.start.offset!;
  const raw = source.slice(start, node.position!.end.offset);
  const fence = raw.match(/^(`{3,}|~{3,})[ \t]*/);
  const body = fence ? start + raw.indexOf("\n") + 1 : start;
  useEffect(() => {
    if (!languages.includes(lang.toLowerCase()) || code.length > 50000) return;
    let live = true;
    import("./highlight")
      .then((m) => m.highlight(code, lang.toLowerCase()))
      .then((tokens) => {
        if (live && tokens) set({ code, lang, tokens });
      })
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [code, lang]);
  function choose(value: string) {
    if (!fence || view.state.doc.toString() !== source) return;
    const from = start + fence[0].length;
    const to =
      from + (raw.slice(fence[0].length).match(/^\S+/)?.[0].length ?? 0);
    view.dispatch({
      changes: { from, to, insert: value || (node.meta ? "text" : "") },
    });
  }
  const tokens =
    highlighted?.code === code && highlighted.lang === lang
      ? highlighted.tokens
      : null;
  return (
    <div className="snippet">
      <div contentEditable={false} className="tools">
        {fence ? (
          <select
            aria-label="Lenguaje del bloque"
            value={lang}
            onChange={(e) => choose(e.target.value)}
          >
            <option value="">Texto plano</option>
            {lang && !languages.includes(lang) && <option>{lang}</option>}
            {languages.map((key) => (
              <option key={key}>{key}</option>
            ))}
          </select>
        ) : (
          <span>Texto plano</span>
        )}
        <button
          type="button"
          onClick={async () => {
            try {
              await window.notes.copy(code);
              label("Copiado");
            } catch {
              label("Error al copiar");
            }
            setTimeout(() => label("Copiar"), 1500);
          }}
        >
          {copy}
        </button>
      </div>
      <pre>
        <code
          data-offset={
            fence &&
            raw.includes("\n") &&
            raw.slice(body - start).startsWith(code)
              ? body
              : undefined
          }
          contentEditable={
            fence && raw.slice(body - start).startsWith(code)
              ? undefined
              : false
          }
        >
          {tokens
            ? tokens.map((line, i) => (
                <span key={i}>
                  {i > 0 ? "\n" : ""}
                  {line.map((token, j) => (
                    <span
                      key={j}
                      style={
                        {
                          "--light": token.color,
                          "--dark": token.htmlStyle?.["--shiki-dark"],
                        } as CSSProperties
                      }
                    >
                      {token.content}
                    </span>
                  ))}
                </span>
              ))
            : code || <br />}
        </code>
      </pre>
    </div>
  );
}
