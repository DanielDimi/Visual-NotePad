import { useState } from "react";
import {
  Bold,
  Italic,
  Strikethrough,
  Link,
  Heading1,
  Heading2,
  List,
  ListOrdered,
  Code,
} from "lucide-react";
export type SelectionRange = { from: number; to: number };
export type Change = (
  from: number,
  to: number,
  insert: string,
  caret?: number,
) => void;
export function position(root: HTMLElement, node: Node | null, offset: number) {
  if (!node || !root.contains(node)) return;
  const el = node instanceof HTMLElement ? node : node.parentElement;
  const leaf = el?.closest<HTMLElement>("[data-offset]");
  if (!leaf) return;
  const range = document.createRange();
  range.selectNodeContents(leaf);
  range.setEnd(node, offset);
  return Number(leaf.dataset.offset) + range.toString().length;
}
export function selection(root: HTMLElement): SelectionRange | undefined {
  const s = window.getSelection();
  if (!s) return;
  const a = position(root, s.anchorNode, s.anchorOffset),
    b = position(root, s.focusNode, s.focusOffset);
  if (a !== undefined && b !== undefined)
    return { from: Math.min(a, b), to: Math.max(a, b) };
}
export function place(root: HTMLElement, offset: number) {
  let nearest: HTMLElement | undefined;
  for (const el of root.querySelectorAll<HTMLElement>("[data-offset]")) {
    const start = Number(el.dataset.offset);
    if (start > offset) {
      nearest ??= el;
      break;
    }
    nearest = el;
    if (start + el.textContent.length >= offset) break;
  }
  if (!nearest) return;
  let index = Math.max(0, offset - Number(nearest.dataset.offset));
  const walker = document.createTreeWalker(nearest, NodeFilter.SHOW_TEXT);
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    if (index <= node.textContent!.length) {
      window.getSelection()?.collapse(node, index);
      return;
    }
    index -= node.textContent!.length;
  }
  window.getSelection()?.collapse(nearest, nearest.childNodes.length);
}
export type Popup = SelectionRange & { x: number; y: number };
export function Format({
  range,
  source,
  change,
  close,
}: {
  range: Popup;
  source: string;
  change: Change;
  close: () => void;
}) {
  const [link, setLink] = useState(false);
  const { from, to, x, y } = range;
  const value = source.slice(from, to);
  function wrap(marker: string) {
    const end =
      marker === "`"
        ? "`".repeat(
            Math.max(
              1,
              ...Array.from(value.matchAll(/`+/g), (m) => m[0].length + 1),
            ),
          )
        : marker;
    change(from, to, end + value + end, to + end.length);
  }
  function prefix(marker: string) {
    const start = source.lastIndexOf("\n", from - 1) + 1;
    const lines = source.slice(start, to).split("\n");
    change(
      start,
      to,
      lines
        .map(
          (l, i) =>
            (marker === "1. " ? i + 1 + ". " : marker) +
            l.replace(/^(?:#{1,6}|[-*+]|\d+\.) +/, ""),
        )
        .join("\n"),
    );
  }
  const actions = [
    ["Negrita", Bold, () => wrap("**")],
    ["Cursiva", Italic, () => wrap("*")],
    ["Tachado", Strikethrough, () => wrap("~~")],
    ["Enlace", Link, () => setLink(true)],
    ["Título", Heading1, () => prefix("# ")],
    ["Subtítulo", Heading2, () => prefix("## ")],
    ["Lista", List, () => prefix("- ")],
    ["Lista numerada", ListOrdered, () => prefix("1. ")],
    ["Código en línea", Code, () => wrap("`")],
  ] as const;
  return (
    <div
      className="format"
      style={{ left: x, top: y }}
      onKeyDown={(e) => {
        if (e.key === "Escape") close();
      }}
    >
      {link ? (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const url = String(new FormData(e.currentTarget).get("url")).trim();
            if (
              url &&
              !/[\s<>]/.test(url) &&
              !/^(?:javascript|data|file|vbscript):/i.test(url)
            )
              change(from, to, "[" + value + "](<" + url + ">)");
          }}
        >
          <input
            autoFocus
            name="url"
            aria-label="Dirección"
            required
            placeholder="https://"
          />
          <button>Aplicar</button>
        </form>
      ) : (
        actions.map(([title, Icon, click]) => (
          <button
            key={title}
            title={title}
            onMouseDown={(e) => e.preventDefault()}
            onClick={click}
          >
            <Icon />
          </button>
        ))
      )}
    </div>
  );
}
