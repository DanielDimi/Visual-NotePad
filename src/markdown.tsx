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
import { Format, place, selection, type Popup, type Change } from "./format";
import "./markdown.css";
const parser = unified().use(remarkParse).use(gfm);
type Props = { source: string; id: string; view: EditorView; visual: boolean };
export default function Markdown({ source, id, view, visual }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const caret = useRef<number | null>(null);
  const [popup, show] = useState<Popup>();
  const tree = useMemo(() => parser.parse(source), [source]);
  const definitions = new Map<string, Definition>();
  for (const node of tree.children)
    if (node.type === "definition") definitions.set(node.identifier, node);
  const change: Change = (from, to, insert, target = from + insert.length) => {
    if (view.state.doc.toString() !== source) return;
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
    caret.current = target;
    view.dispatch({
      changes: { from, to, insert },
      selection: { anchor: target },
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
    if (caret.current !== null) {
      root.focus({ preventScroll: true });
      place(root, caret.current);
      caret.current = null;
    }
    function input(e: InputEvent) {
      e.preventDefault();
      const range = selection(root);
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
      change(from, to, text);
    }
    root.addEventListener("beforeinput", input);
    return () => root.removeEventListener("beforeinput", input);
  }, [source, visual, view]);
  function render(n: RootContent): ReactNode {
    const start = n.position?.start.offset ?? 0;
    const raw = source.slice(start, n.position?.end.offset);
    const children =
      "children" in n && n.type !== "table"
        ? n.children.map((c, i) => <Fragment key={i}>{render(c)}</Fragment>)
        : null;
    switch (n.type) {
      case "heading":
        return createElement(
          "h" + n.depth,
          null,
          n.children.length ? (
            children
          ) : (
            <span data-offset={start + raw.length}>
              <br />
            </span>
          ),
        );
      case "paragraph":
        return <p>{children}</p>;
      case "text": {
        // GFM trims trailing spaces while the caret may still be after them.
        const trailing =
          source.slice(start + raw.length).match(/^[ \t]+(?=\n|$)/)?.[0] ?? "";
        return (
          <span data-offset={start}>{visual ? raw + trailing : n.value}</span>
        );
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
            {visual ? raw.replace(/^`+|`+$/g, "") : n.value}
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
            {box && n.checked != null && (
              <input
                type="checkbox"
                checked={n.checked}
                disabled={!visual}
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
      case "linkReference":
        return (
          <a
            title={
              n.type === "link" ? n.url : definitions.get(n.identifier)?.url
            }
          >
            {children}
          </a>
        );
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
        contentEditable={visual ? "plaintext-only" : false}
        suppressContentEditableWarning
        spellCheck={false}
        onMouseDown={() => show(undefined)}
        onScroll={() => show(undefined)}
        onKeyDown={(e) => {
          if (e.key === "Escape") show(undefined);
          if (e.ctrlKey && ["z", "y"].includes(e.key.toLowerCase())) {
            e.preventDefault();
            if (e.key.toLowerCase() === "y" || e.shiftKey) redo(view);
            else undo(view);
            caret.current = view.state.selection.main.head;
          }
        }}
        onPaste={(e) => {
          e.preventDefault();
          const range = selection(ref.current!);
          if (visual && range)
            change(
              range.from,
              range.to,
              e.clipboardData.getData("text/plain").replace(/\r\n?/g, "\n"),
            );
        }}
        onContextMenu={(e) => {
          if (!visual) return;
          e.preventDefault();
          const selected = selection(ref.current!);
          if (selected && selected.from !== selected.to)
            show({
              ...selected,
              x: Math.max(4, Math.min(innerWidth - 300, e.clientX)),
              y: Math.max(38, e.clientY - 45),
            });
        }}
      >
        {tree.children.map((node, i) => {
          const previous = tree.children[i - 1]?.position?.end.offset ?? 0;
          const start = node.position?.start.offset ?? 0;
          const blanks = visual
            ? source.slice(previous, start).split("\n").length - (i ? 3 : 1)
            : 0;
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
        {visual &&
          (!tree.children.length ||
            (source.endsWith("\n") && last < source.length)) && (
            <p data-offset={source.length}>
              <br />
            </p>
          )}
      </div>
      {visual && popup && (
        <Format
          range={popup}
          source={source}
          change={change}
          close={() => show(undefined)}
        />
      )}
    </>
  );
}
