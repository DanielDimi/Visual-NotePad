import { Handle, tracks } from "./handle";
import { HighlightStyle, syntaxHighlighting } from "@codemirror/language";
import { tags } from "@lezer/highlight";
const coloring = syntaxHighlighting(
  HighlightStyle.define([
    { tag: tags.keyword, color: "var(--keyword)" },
    { tag: [tags.string, tags.regexp], color: "var(--string)" },
    {
      tag: [tags.number, tags.bool, tags.constant(tags.name), tags.atom],
      color: "var(--constant)",
    },
    { tag: tags.comment, color: "var(--comment)" },
    {
      tag: [tags.function(tags.name), tags.typeName, tags.tagName],
      color: "var(--fn)",
    },
    {
      tag: [tags.heading, tags.link],
      color: "var(--accent)",
      fontWeight: "bold",
    },
    { tag: tags.strong, fontWeight: "bold" },
    { tag: tags.emphasis, fontStyle: "italic" },
    { tag: tags.strikethrough, textDecoration: "line-through" },
  ]),
);
import {
  Component,
  lazy,
  memo,
  Suspense,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import type { Mode } from "../desktop-src/workspace";
import { basicSetup, EditorView } from "codemirror";
import { Compartment, EditorState } from "@codemirror/state";
import type { Doc, Edit } from "../desktop-src/model";
class MarkdownBoundary extends Component<{ children: ReactNode }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? (
      <small>
        No se pudo representar este documento. Cambia a Código para editarlo.
      </small>
    ) : (
      this.props.children
    );
  }
}
const Markdown = memo(lazy(() => import("./markdown")));
const loaders = {
  php: () => import("@codemirror/lang-php").then((m) => m.php()),
  js: () => import("@codemirror/lang-javascript").then((m) => m.javascript()),
  java: () => import("@codemirror/lang-java").then((m) => m.java()),
  css: () => import("@codemirror/lang-css").then((m) => m.css()),
  html: () => import("@codemirror/lang-html").then((m) => m.html()),
  md: () => import("@codemirror/lang-markdown").then((m) => m.markdown()),
  json: () => import("@codemirror/lang-json").then((m) => m.json()),
  xml: () => import("@codemirror/lang-xml").then((m) => m.xml()),
};
export function language(name: string) {
  const key = name.split(".").pop()!.toLowerCase();
  return Object.hasOwn(loaders, key)
    ? (key as keyof typeof loaders)
    : undefined;
}
const syntax = new Compartment();
const cache = new Map<string, EditorState>();
export function forget(id: string) {
  cache.delete(id);
}
export function Editor({
  doc,
  change,
  mode,
  setMode,
}: {
  doc: Doc;
  change: (changes: Edit[]) => void;
  mode: Mode;
  setMode: (mode: Mode) => void;
}) {
  const markdown = language(doc.name) === "md" || !doc.path;
  const [ratio, resize] = useState(0.5);
  const current = markdown ? mode : "code";
  const [instance, attach] = useState<EditorView>();
  const [source, refresh] = useState("");
  const ref = useRef<HTMLDivElement>(null);
  const projecting = useRef(false);
  useLayoutEffect(() => {
    const state =
      cache.get(doc.id) ??
      EditorState.create({
        doc: doc.text,
        extensions: [basicSetup, coloring, syntax.of([])],
      });
    cache.delete(doc.id);
    let previewTimer: number | undefined;
    const view = new EditorView({
      state,
      parent: ref.current!,
      dispatchTransactions(transactions, view) {
        view.update(transactions);
        for (const tr of transactions) {
          if (!tr.docChanged) continue;
          const edits: Edit[] = [];
          tr.changes.iterChanges((from, to, _a, _b, inserted) =>
            edits.push({ from, to, insert: inserted.toString() }),
          );
          change(edits);
        }
        if (projecting.current && transactions.some((t) => t.docChanged)) {
          if (
            view.hasFocus &&
            !view.dom.parentElement?.hidden &&
            view.state.doc.length > 50000
          ) {
            previewTimer ??= window.setTimeout(() => {
              previewTimer = undefined;
              if (projecting.current) refresh(view.state.doc.toString());
            }, 120);
          } else refresh(view.state.doc.toString());
        }
      },
    });
    function flushPreview() {
      if (previewTimer !== undefined) {
        clearTimeout(previewTimer);
        previewTimer = undefined;
        if (projecting.current) refresh(view.state.doc.toString());
      }
    }
    view.contentDOM.addEventListener("blur", flushPreview);
    attach(view);
    view.contentDOM.setAttribute("aria-label", doc.name);
    const key = language(doc.name);
    let disposed = false;
    if (key)
      loaders[key]().then((lang) => {
        if (!disposed) view.dispatch({ effects: syntax.reconfigure(lang) });
      });

    return () => {
      disposed = true;
      view.contentDOM.removeEventListener("blur", flushPreview);
      clearTimeout(previewTimer);
      // Retain undo history, release the parser while this tab is inactive.
      cache.set(
        doc.id,
        key
          ? view.state.update({ effects: syntax.reconfigure([]) }).state
          : view.state,
      );
      view.destroy();
    };
  }, [doc.id, doc.name]);
  useLayoutEffect(() => {
    projecting.current = current !== "code";
    refresh(
      instance && projecting.current ? instance.state.doc.toString() : "",
    );
    instance?.requestMeasure();
  }, [instance, current]);
  return (
    <>
      {markdown && (
        <div className="modes">
          {(["code", "visual", "split"] as const).map((m, i) => (
            <button
              key={m}
              aria-pressed={current === m}
              onClick={() => setMode(m)}
            >
              {["Código", "Visual", "Dividido"][i]}
            </button>
          ))}
        </div>
      )}
      <div
        className="surfaces"
        style={
          current === "split"
            ? {
                display: "grid",
                gridTemplateColumns: tracks(ratio, 160, 160),
                gridTemplateRows: "minmax(0, 1fr)",
              }
            : undefined
        }
      >
        <div className="editor" hidden={current === "visual"} ref={ref} />
        {current === "split" && <Handle vertical resize={resize} />}
        {current !== "code" && instance && (
          <MarkdownBoundary>
            <Suspense fallback={<small>Cargando Markdown…</small>}>
              <Markdown
                source={source}
                id={doc.id}
                view={instance}
                visual={current === "visual"}
              />
            </Suspense>
          </MarkdownBoundary>
        )}
      </div>
    </>
  );
}
