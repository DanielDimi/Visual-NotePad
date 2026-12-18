import type { Root, RootContent } from "mdast";
import { Fragment, useState, useRef, useLayoutEffect } from "react";
import {
  Bold,
  Italic,
  Strikethrough,
  Link,
  ChevronDown,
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
  head?: number,
  code?: boolean,
) => void;
export function position(root: HTMLElement, node: Node | null, offset: number) {
  if (!node || !root.contains(node)) return;
  const el = node instanceof HTMLElement ? node : node.parentElement;
  const leaf = el?.closest<HTMLElement>("[data-offset]");
  if (!leaf) {
    if (
      !(node instanceof HTMLElement) ||
      node.closest('[contenteditable="false"]')
    )
      return;
    const next = node.childNodes[offset],
      prev = node.childNodes[offset - 1];
    const edge = (child: ChildNode | undefined, last: boolean) => {
      if (!(child instanceof HTMLElement)) return;
      const target = child.matches("[data-offset]")
        ? child
        : Array.from(child.querySelectorAll<HTMLElement>("[data-offset]")).at(
            last ? -1 : 0,
          );
      if (target)
        return (
          Number(target.dataset.offset) + (last ? target.textContent.length : 0)
        );
    };
    return edge(next, false) ?? edge(prev, true);
  }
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
function point(root: HTMLElement, offset: number): [Node, number] | undefined {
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
  let index = Math.max(
    0,
    Math.min(
      nearest.textContent.length,
      offset - Number(nearest.dataset.offset),
    ),
  );
  const walker = document.createTreeWalker(nearest, NodeFilter.SHOW_TEXT);
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    if (index <= node.textContent!.length) {
      return [node, index];
    }
    index -= node.textContent!.length;
  }
  return [nearest, 0];
}
export function place(root: HTMLElement, anchor: number, head = anchor) {
  const a = point(root, anchor),
    b = head === anchor ? a : point(root, head);
  if (a && b) getSelection()?.setBaseAndExtent(...a, ...b);
}
export type Popup = SelectionRange & { x: number; y: number; code: boolean };
export type Pending = {
  at: number;
  code: boolean;
  marks: string[];
  split?: string;
  off?: string;
};
const tick = String.fromCharCode(96);
export function marked(text: string, marks: string[]) {
  let value = text,
    inner = 0;
  for (const marker of marks) {
    const fence =
      marker === tick
        ? tick.repeat(
            Array.from(value.matchAll(/`+/g)).reduce(
              (n, m) => Math.max(n, m[0].length + 1),
              1,
            ),
          )
        : marker;
    const pad =
      marker === tick && (value.startsWith(tick) || value.endsWith(tick))
        ? " "
        : "";
    value = fence + pad + value + pad + fence;
    inner += fence.length + pad.length;
  }
  return { value, inner };
}
function context(tree: Root, from: number, to: number) {
  const active = new Map<string, RootContent>();
  function visit(node: RootContent) {
    const pos = node.position;
    if (!pos || pos.start.offset! > from || pos.end.offset! < to) return;
    const mark = (
      {
        strong: "**",
        emphasis: "*",
        delete: "~~",
        inlineCode: tick,
        link: "link",
        linkReference: "link",
      } as Record<string, string>
    )[node.type];
    if (mark && from > pos.start.offset! && to < pos.end.offset!)
      active.set(mark, node);
    if ("children" in node) node.children.forEach(visit);
  }
  tree.children.forEach(visit);
  return active;
}
export function Format({
  range,
  source,
  tree,
  change,
  close,
  pending,
  arm,
}: {
  range: Popup;
  source: string;
  tree: Root;
  change: Change;
  close: () => void;
  pending?: Pending;
  arm: (p: Pending) => void;
}) {
  const [panel, set] = useState<"link" | "levels">();
  const levels = useRef<HTMLDivElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const { from, to, x, y, code } = range;
  const value = source.slice(from, to);
  const active = context(tree, from, to);
  const marks =
    pending?.at === from && pending.code === code ? pending.marks : [];
  const off =
    pending?.at === from && pending.code === code ? pending.off : undefined;
  const start = source.slice(0, from).lastIndexOf("\n") + 1;
  const end = source.indexOf("\n", Math.max(from, to - 1));
  const lines = source.slice(start, end < 0 ? undefined : end).split("\n");
  const prefix = /^(#{1,6}|[-+*]|\d+[.)])(?:[ \t]+|$)/;
  const first = lines[0].match(prefix)?.[1] ?? "";
  const level = first.startsWith("#") ? first.length : 0;
  const list = /^\d/.test(first) ? "1." : first && !level ? "-" : "";
  useLayoutEffect(() => {
    const node = box.current!;
    function position() {
      node.style.left =
        Math.max(5, Math.min(x, innerWidth - node.offsetWidth - 5)) + "px";
      node.style.top =
        Math.max(
          37,
          Math.min(
            y - node.offsetHeight - 6 >= 37 ? y - node.offsetHeight - 6 : y + 6,
            innerHeight - node.offsetHeight - 5,
          ),
        ) + "px";
      const list = levels.current;
      if (!list) return;
      const anchor = node
        .querySelector("[aria-expanded]")!
        .getBoundingClientRect();
      const bounds = node.getBoundingClientRect();
      const below = innerHeight - bounds.bottom - 10,
        above = bounds.top - 42;
      const down = below >= list.scrollHeight + 2 || below >= above;
      list.style.maxHeight = Math.max(0, down ? below : above) + "px";
      list.style.left =
        Math.max(5, Math.min(anchor.left, innerWidth - list.offsetWidth - 5)) +
        "px";
      list.style.top =
        (down ? bounds.bottom + 5 : bounds.top - list.offsetHeight - 5) + "px";
    }
    position();
    window.addEventListener("resize", position);
    return () => window.removeEventListener("resize", position);
  }, [x, y, panel]);
  function write(
    a: number,
    b: number,
    text: string,
    anchor: number,
    head = anchor,
  ) {
    change(a, b, text, anchor, head, code);
  }
  function wrap(marker: string) {
    if (marker === off) {
      arm({ at: from, code, marks: [] });
      return;
    }
    const node = active.get(marker);
    if (node) {
      const a = node.position!.start.offset!,
        b = node.position!.end.offset!;
      const length =
        node.type === "inlineCode"
          ? source.slice(a, b).match(/^`+/)![0].length
          : node.type === "delete" && !source.startsWith("~~", a)
            ? 1
            : marker.length;
      if (!value && (from === b - length || from === a + length)) {
        const at = from === b - length ? b : a;
        arm({ at, code, marks: [] });
        return;
      }
      if (!value) {
        const edge = source.slice(a, a + length);
        arm({ at: from, code, marks: [], split: edge, off: marker });
        return;
      }
      write(
        a,
        b,
        source.slice(a + length, b - length),
        from - length,
        to - length,
      );
      return;
    }
    if (!value) {
      const next = marks.includes(marker)
        ? marks.filter((m) => m !== marker)
        : marker === tick
          ? [tick]
          : [...marks.filter((m) => m !== tick), marker];
      arm({ at: from, code, marks: next });
      return;
    }
    const result = marked(value, [marker]);
    write(from, to, result.value, from + result.inner, to + result.inner);
  }
  function block(marker: string) {
    let anchor = from,
      head = to;
    const result = lines
      .map((line, i) => {
        const old = line.match(prefix)?.[0] ?? "";
        const next =
          marker === "1." ? i + 1 + ". " : marker ? marker + " " : "";
        const delta = next.length - old.length;
        if (!i)
          anchor = start + next.length + Math.max(0, from - start - old.length);
        head += delta;
        return next + line.slice(old.length);
      })
      .join("\n");
    write(
      start,
      start + lines.join("\n").length,
      result,
      anchor,
      Math.max(anchor, head),
    );
  }
  const buttons = [
    ["Negrita", Bold, "**"],
    ["Cursiva", Italic, "*"],
    ["Tachado", Strikethrough, "~~"],
    ["Enlace", Link, "link"],
    ["Lista", List, "-"],
    ["Lista numerada", ListOrdered, "1."],
    ["Código en línea", Code, tick],
  ] as const;
  return (
    <div
      ref={box}
      className="format"
      role="toolbar"
      aria-label="Formato Markdown"
      onMouseDown={(e) => {
        if (!(e.target instanceof HTMLInputElement)) e.preventDefault();
      }}
      onKeyDown={(e) => {
        if (e.key === "Escape") close();
      }}
    >
      {panel === "link" ? (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const url = String(new FormData(e.currentTarget).get("url")).trim();
            if (
              url &&
              !/[\s<>]/.test(url) &&
              !/^(?:javascript|data|file|vbscript):/i.test(url)
            )
              write(
                from,
                to,
                "[" + value + "](<" + url + ">)",
                from + 1,
                to + 1,
              );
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
        <>
          <div className="formatRow">
            {buttons.map(([title, Icon, key]) => (
              <Fragment key={title}>
                {key === "-" && (
                  <button
                    title="Encabezados"
                    aria-expanded={panel === "levels"}
                    onClick={() => set(panel ? undefined : "levels")}
                  >
                    {level ? "H" + level : "H"}
                    <ChevronDown />
                  </button>
                )}
                <button
                  title={title}
                  aria-pressed={
                    (active.has(key) && key !== off) ||
                    marks.includes(key) ||
                    key === list
                  }
                  disabled={
                    (key === "link" && (!value || active.has("link"))) ||
                    (active.has(tick) && key !== tick)
                  }
                  onClick={() =>
                    key === "link"
                      ? set("link")
                      : key === "-" || key === "1."
                        ? block(list === key ? "" : key)
                        : wrap(key)
                  }
                >
                  <Icon />
                </button>
              </Fragment>
            ))}
          </div>
          {panel === "levels" && (
            <div
              ref={levels}
              className="levels"
              role="group"
              aria-label="Nivel de encabezado"
            >
              {Array.from({ length: 7 }, (_, i) => (
                <button
                  key={i}
                  aria-pressed={i === level}
                  style={{
                    fontSize: i ? 24 - i * 2 : 14,
                    fontWeight: i ? 650 : 400,
                  }}
                  onClick={() => block("#".repeat(i))}
                >
                  {i ? "Encabezado " + i : "Texto normal"}
                </button>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}
