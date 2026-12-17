import { useLayoutEffect, useRef } from "react";
import { basicSetup, EditorView } from "codemirror";
import { Compartment, EditorState } from "@codemirror/state";
import type { Doc, Edit } from "../desktop-src/model";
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
}: {
  doc: Doc;
  change: (changes: Edit[]) => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const state =
      cache.get(doc.id) ??
      EditorState.create({
        doc: doc.text,
        extensions: [
          basicSetup,
          syntax.of([]),
          EditorView.updateListener.of((u) => {
            if (!u.docChanged) return;
            const edits: Edit[] = [];
            u.changes.iterChanges((from, to, _a, _b, inserted) => {
              edits.push({ from, to, insert: inserted.toString() });
            });
            change(edits);
          }),
        ],
      });
    cache.delete(doc.id);
    const view = new EditorView({ state, parent: ref.current! });
    const key = language(doc.name);
    let disposed = false;
    view.dispatch({ effects: syntax.reconfigure([]) });
    if (key)
      loaders[key]().then((lang) => {
        if (!disposed) view.dispatch({ effects: syntax.reconfigure(lang) });
      });
    view.focus();
    return () => {
      disposed = true;
      cache.set(doc.id, view.state);
      view.destroy();
    };
  }, [doc.id, doc.name]);
  return <div className="editor" ref={ref} />;
}
