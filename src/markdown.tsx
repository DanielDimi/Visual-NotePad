import {
  createElement,
  Fragment,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { unified } from "unified";
import remarkParse from "remark-parse";
import gfm from "remark-gfm";
import type { RootContent, Definition } from "mdast";
import type { EditorView } from "codemirror";
import { undo, redo } from "@codemirror/commands";
import { Block, Image } from "./blocks";
import {
  Format,
  place,
  selection,
  marked,
  type Pending,
  type Popup,
  type Change,
} from "./format";
import "./markdown.css";
const parser = unified().use(remarkParse).use(gfm);
type Props = { source: string; id: string; view: EditorView; visual: boolean };
export default function Markdown({ source, id, view, visual }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const caret = useRef<[number, number] | null>(null);
  const pending = useRef<Pending | undefined>(undefined);
  const logical = useRef<number | undefined>(undefined);
  function current() {
    const root = ref.current!;
    const r = selection(root);
    const at = logical.current;
    if (at !== undefined && r && r.from === r.to) return { from: at, to: at };
    return r;
  }
  function restore(range: Popup) {
    const root = ref.current!;
    if (range.code) {
      view.focus();
      view.dispatch({ selection: { anchor: range.from, head: range.to } });
    } else {
      root.focus({ preventScroll: true });
      place(root, range.from, range.to);
    }
    show(undefined);
  }
  function open(code: boolean, x: number, y: number) {
    let r = code ? view.state.selection.main : current();
    if (!r && !code) {
      const at = view.state.selection.main.head;
      r = { from: at, to: at };
    }
    if (r && view.state.doc.toString() === source)
      show({ from: r.from, to: r.to, x, y, code });
  }

  const [popup, show] = useState<Popup>();
  const tree = useMemo(() => parser.parse(source), [source]);
  const definitions = new Map<string, Definition>();
  for (const node of tree.children)
    if (node.type === "definition") definitions.set(node.identifier, node);
  const change: Change = (
    from,
    to,
    insert,
    target = from + insert.length,
    head = target,
    code = false,
  ) => {
    if (view.state.doc.toString() !== source) return;
    if (source.slice(from, to) === insert) {
      restore({ from: target, to: head, code, x: 0, y: 0 });
      return;
    }
    if (
      tree.children.some(
        (n) =>
          (n.type === "definition" ||
            n.type === "html" ||
            n.type === "footnoteDefinition") &&
          from < n.position!.end.offset! &&
          to > n.position!.start.offset!,
      )
    ) {
      show(undefined);
      setNotice("La selección incluye contenido protegido. Edítalo en Código.");
      return;
    }
    show(undefined);
    logical.current = undefined;
    pending.current = undefined;
    if (code) view.focus();
    else caret.current = [target, head];
    view.dispatch({
      changes: { from, to, insert },
      selection: { anchor: target, head },
      userEvent: "input",
    });
  };
  const [notice, setNotice] = useState("");
  useLayoutEffect(() => {
    show(undefined);
    const root = ref.current!;
    if (!visual) {
      let lock = false;
      const scroller = view.scrollDOM;
      const sync = (a: HTMLElement, b: HTMLElement) => () => {
        if (lock) return;
        lock = true;
        b.scrollTop =
          (a.scrollTop / Math.max(1, a.scrollHeight - a.clientHeight)) *
          (b.scrollHeight - b.clientHeight);
        requestAnimationFrame(() => {
          lock = false;
        });
      };
      const forward = sync(scroller, root),
        backward = sync(root, scroller);
      scroller.addEventListener("scroll", forward);
      root.addEventListener("scroll", backward);
      return () => {
        scroller.removeEventListener("scroll", forward);
        root.removeEventListener("scroll", backward);
      };
    }
  }, [visual, view]);
  useLayoutEffect(() => {
    const root = ref.current!;
    show(undefined);
    pending.current = undefined;
    logical.current = undefined;
    if (caret.current !== null) {
      root.focus({ preventScroll: true });
      place(root, ...caret.current);
      if (
        caret.current[0] === caret.current[1] &&
        selection(root)?.from !== caret.current[0]
      )
        logical.current = caret.current[0];
      caret.current = null;
    }

    function typed(code: boolean, from: number, to: number, text: string) {
      const p = pending.current;
      if (
        !p ||
        (!p.marks.length && !p.split) ||
        p.at !== from ||
        from !== to ||
        p.code !== code ||
        !text
      )
        return false;
      const { value, inner } = p.split
        ? { value: p.split + text + p.split, inner: p.split.length }
        : marked(text, p.marks);
      change(
        from,
        to,
        value,
        from + inner + text.length,
        from + inner + text.length,
        code,
      );
      return true;
    }
    function sourceInput(e: InputEvent) {
      const { from, to } = view.state.selection.main;
      if (
        e.inputType === "insertText" &&
        e.data &&
        typed(true, from, to, e.data)
      )
        e.preventDefault();
    }
    function sourceContext(e: MouseEvent) {
      e.preventDefault();
      open(true, e.clientX, e.clientY);
    }
    function outside(e: Event) {
      if (!(e.target as Element).closest(".format")) {
        show(undefined);
        if (e instanceof MouseEvent && e.button === 0) {
          pending.current = undefined;
          logical.current = undefined;
        }
      }
    }
    function format() {
      const b = root.getBoundingClientRect();
      const code = !visual && document.activeElement !== root;
      open(
        code,
        code ? view.dom.getBoundingClientRect().left + 10 : b.left + 10,
        b.top + 55,
      );
    }
    function history(e: Event) {
      logical.current = undefined;
      pending.current = undefined;
      const done = (e.type === "vnp-redo" ? redo : undo)(view);
      if (done)
        caret.current = [
          view.state.selection.main.head,
          view.state.selection.main.head,
        ];
    }
    function closeOnEscape(e: KeyboardEvent) {
      if (e.key.startsWith("Arrow") || e.key === "End" || e.key === "Home")
        pending.current = undefined;
      if (e.key === "Escape") show(undefined);
    }
    view.contentDOM.addEventListener("keydown", closeOnEscape);
    root.addEventListener("vnp-undo", history);
    root.addEventListener("vnp-redo", history);
    root.addEventListener("vnp-format", format);
    view.contentDOM.addEventListener("contextmenu", sourceContext);
    view.contentDOM.addEventListener("beforeinput", sourceInput, true);
    document.addEventListener("mousedown", outside, true);
    function input(e: InputEvent) {
      e.preventDefault();
      const range = current();
      if (!range) return;
      let { from, to } = range;
      const type = e.inputType;
      let text = e.data ?? "";
      if (type.startsWith("delete")) {
        text = "";
        if (from === to) {
          if (type.endsWith("Backward"))
            from = Math.max(
              0,
              from - (/^[\uDC00-\uDFFF]$/.test(source[from - 1]) ? 2 : 1),
            );
          else
            to = Math.min(
              source.length,
              to + (source.codePointAt(to)! > 65535 ? 2 : 1),
            );
        }
      } else if (type === "insertParagraph" || type === "insertLineBreak") {
        text = window.getSelection()?.anchorNode?.parentElement?.closest("pre")
          ? "\n"
          : type === "insertParagraph"
            ? "\n\n"
            : "  \n";
      } else if (type !== "insertText" && type !== "insertReplacementText")
        return;
      if (!typed(false, from, to, text)) change(from, to, text);
    }
    root.addEventListener("beforeinput", input);
    return () => {
      root.removeEventListener("beforeinput", input);
      view.contentDOM.removeEventListener("keydown", closeOnEscape);
      root.removeEventListener("vnp-undo", history);
      root.removeEventListener("vnp-redo", history);
      root.removeEventListener("vnp-format", format);
      view.contentDOM.removeEventListener("contextmenu", sourceContext);
      view.contentDOM.removeEventListener("beforeinput", sourceInput, true);
      document.removeEventListener("mousedown", outside, true);
    };
  }, [source, visual, view]);

  function navigate(url: string) {
    const root = ref.current!;
    let fragment: string;
    try {
      fragment = decodeURIComponent(url.slice(1))
        .toLowerCase()
        .normalize("NFC");
    } catch {
      return;
    }
    if (!fragment) {
      root.scrollTop = 0;
      return;
    }
    const targets = new Map<string, HTMLElement>();
    for (const h of root.querySelectorAll<HTMLElement>("h1,h2,h3,h4,h5,h6")) {
      const text = h.textContent.trim().toLowerCase().normalize("NFC");
      const explicit = text.match(/\{#([^}]+)\}$/)?.[1];
      const base = text
        .replace(/\s*\{#[^}]+\}$/, "")
        .replace(/[^\p{L}\p{M}\p{N}\s_-]/gu, "")
        .replace(/\s/g, "-");
      let slug = base;
      for (let i = 1; targets.has(slug); i++) slug = base + "-" + i;
      targets.set(slug, h);
      if (explicit) targets.set(explicit, h);
    }
    const simplify = (s: string) =>
      s
        .normalize("NFD")
        .replace(/\p{M}/gu, "")
        .replace(/[-\s]+/g, "-");
    const target =
      targets.get(fragment) ??
      Array.from(targets).find(
        ([key]) => simplify(key) === simplify(fragment),
      )?.[1];
    if (target)
      root.scrollTop +=
        target.getBoundingClientRect().top - root.getBoundingClientRect().top;
  }
  function render(n: RootContent): ReactNode {
    const start = n.position?.start.offset ?? 0;
    const raw = source.slice(start, n.position?.end.offset);
    const children =
      "children" in n && n.type !== "table"
        ? n.children.map((c, i) => <Fragment key={i}>{render(c)}</Fragment>)
        : null;
    // GFM drops spaces after inline formatting at the end of a block.
    const tail =
      n.type === "heading" || n.type === "paragraph"
        ? n.children.at(-1)
        : undefined;
    const offset = tail?.position?.end.offset;
    const whitespace =
      offset !== undefined && tail?.type !== "text"
        ? source.slice(offset).match(/^[ \t]+(?=\n|$)/)?.[0]
        : undefined;
    const suffix = whitespace ? (
      <span data-offset={offset}>{whitespace}</span>
    ) : null;
    switch (n.type) {
      case "heading":
        return createElement(
          "h" + n.depth,
          null,
          n.children.length ? (
            <>
              {children}
              {suffix}
            </>
          ) : (
            <span data-offset={start + raw.length}>
              <br />
            </span>
          ),
        );
      case "paragraph":
        return (
          <p>
            {children}
            {suffix}
          </p>
        );
      case "text": {
        // GFM trims trailing spaces while the caret may still be after them.
        const trailing =
          source.slice(start + raw.length).match(/^[ \t]+(?=\n|$)/)?.[0] ?? "";
        return <span data-offset={start}>{raw + trailing}</span>;
      }
      case "strong":
        return <strong>{children}</strong>;
      case "emphasis":
        return <em>{children}</em>;
      case "delete":
        return <del>{children}</del>;
      case "inlineCode":
        return (
          <code data-offset={start + (raw.match(/^`+/)?.[0].length ?? 1)}>
            {raw.replace(/^`+|`+$/g, "")}
          </code>
        );
      case "code":
        return <Block node={n} source={source} view={view} />;
      case "blockquote":
        return <blockquote>{children}</blockquote>;
      case "list":
        return n.ordered ? (
          <ol start={n.start ?? 1}>{children}</ol>
        ) : (
          <ul>{children}</ul>
        );
      case "listItem": {
        const box = raw.match(/^\s*(?:[-+*]|\d+[.)])\s+\[([ xX])\]/);
        return (
          <li>
            {n.children.length === 0 && (
              <span data-offset={start + raw.length}>
                <br />
              </span>
            )}
            {box && n.checked != null && (
              <input
                type="checkbox"
                checked={n.checked}
                onChange={() => {
                  const at = start + box[0].length - 2;
                  change(at, at + 1, n.checked ? " " : "x");
                }}
              />
            )}
            {children}
          </li>
        );
      }
      case "table":
        return (
          <table>
            <thead>
              {n.children.slice(0, 1).map((r, i) => (
                <tr key={i}>
                  {r.children.map((cell, j) => (
                    <th
                      key={j}
                      style={{ textAlign: n.align?.[j] ?? undefined }}
                    >
                      {render(cell)}
                    </th>
                  ))}
                </tr>
              ))}
            </thead>
            <tbody>
              {n.children.slice(1).map((r, i) => (
                <tr key={i}>
                  {r.children.map((cell, j) => (
                    <td
                      key={j}
                      style={{ textAlign: n.align?.[j] ?? undefined }}
                    >
                      {render(cell)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        );
      case "tableCell":
        return children;
      case "link":
      case "linkReference": {
        const url =
          n.type === "link" ? n.url : definitions.get(n.identifier)?.url;
        if (!url?.startsWith("#")) return <a title={url}>{children}</a>;
        return (
          <a
            title={url}
            role="link"
            tabIndex={0}
            onClick={(e) => {
              e.preventDefault();
              navigate(url);
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                navigate(url);
              }
            }}
          >
            {children}
          </a>
        );
      }
      case "image":
      case "imageReference":
        return (
          <Image
            id={id}
            url={
              n.type === "image"
                ? n.url
                : (definitions.get(n.identifier)?.url ?? "")
            }
            alt={n.alt ?? ""}
          />
        );
      case "break":
        return <br />;
      case "thematicBreak":
        return <hr />;
      case "definition":
        return null;
      default:
        return (
          <code contentEditable={false} title="Editar en Código">
            {raw}
          </code>
        );
    }
  }
  const last = tree.children.at(-1)?.position?.end.offset ?? 0;
  return (
    <>
      {notice && (
        <button className="error" onClick={() => setNotice("")}>
          {notice} ×
        </button>
      )}
      <div
        className="prose"
        ref={ref}
        contentEditable="plaintext-only"
        role="textbox"
        aria-multiline="true"
        aria-label="Editor visual Markdown"
        suppressContentEditableWarning
        spellCheck={false}
        onMouseDown={() => show(undefined)}
        onScroll={() => show(undefined)}
        onKeyDown={(e) => {
          if (e.key === "Escape") show(undefined);
          if (
            [
              "Home",
              "End",
              "ArrowLeft",
              "ArrowRight",
              "ArrowUp",
              "ArrowDown",
            ].includes(e.key)
          ) {
            pending.current = undefined;
            logical.current = undefined;
          }
          if (e.ctrlKey && ["z", "y"].includes(e.key.toLowerCase())) {
            e.preventDefault();
            e.currentTarget.dispatchEvent(
              new Event(
                e.key.toLowerCase() === "y" || e.shiftKey
                  ? "vnp-redo"
                  : "vnp-undo",
              ),
            );
          }
        }}
        onCut={(e) => {
          // A native cut must not mutate the projection outside CodeMirror.
          e.preventDefault();
          const range = current();
          if (!range || range.from === range.to) return;
          e.clipboardData.setData(
            "text/plain",
            getSelection()?.toString() ?? "",
          );
          change(range.from, range.to, "");
        }}
        onPaste={(e) => {
          e.preventDefault();
          const range = current();
          if (range)
            change(
              range.from,
              range.to,
              e.clipboardData.getData("text/plain").replace(/\r\n?/g, "\n"),
            );
        }}
        onContextMenu={(e) => {
          e.preventDefault();
          open(false, e.clientX, e.clientY);
        }}
      >
        {tree.children.map((node, i) => {
          const previous = tree.children[i - 1]?.position?.end.offset ?? 0;
          const start = node.position?.start.offset ?? 0;
          const blanks =
            source.slice(previous, start).split("\n").length - (i ? 3 : 1);
          return (
            <Fragment key={i}>
              {Array.from({ length: Math.max(0, blanks) }, (_, j) => (
                <p key={j} data-offset={previous + (i ? 2 : 0) + j}>
                  <br />
                </p>
              ))}
              {render(node)}
            </Fragment>
          );
        })}
        {(!tree.children.length ||
          (source.endsWith("\n") && last < source.length)) && (
          <p data-offset={source.length}>
            <br />
          </p>
        )}
      </div>
      {popup && (
        <Format
          range={popup}
          source={source}
          change={change}
          tree={tree}
          pending={pending.current}
          arm={(p) => {
            pending.current = p;
            if (!p.code && p.at !== popup.from) logical.current = p.at;
            restore({ ...popup, from: p.at, to: p.at });
          }}
          close={() => restore(popup)}
        />
      )}
    </>
  );
}
