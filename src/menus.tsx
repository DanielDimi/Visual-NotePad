import { available, choose, selected } from "../desktop-src/themes";
import { useEffect, useRef, useState } from "react";
import { EditorView } from "codemirror";
import {
  undo,
  redo,
  undoDepth,
  redoDepth,
  selectAll,
} from "@codemirror/commands";
import { openSearchPanel } from "@codemirror/search";
import type { Command, Session } from "../desktop-src/model";
import {
  groups,
  replace,
  type Mode,
  type Workspace,
} from "../desktop-src/workspace";
import { language } from "./editor";
const labels = ["File", "Edit", "View", "Help"];
type Item = [string, () => void, string?, boolean?, boolean?];
type Props = {
  advanced: () => void;
  session: Session;
  update: (ws: Workspace) => void;
  run: (cmd: Command, id?: string) => Promise<void>;
};
export function Menus({ session, update, run, advanced }: Props) {
  const bar = useRef<HTMLDivElement>(null);
  const [index, open] = useState(-1);
  const [more, expand] = useState("");
  const [cursor, highlight] = useState(-1);
  const ws = session.workspace!;
  const group = groups(ws.root).find((g) => g.id === ws.focus)!;
  const doc = session.docs.find((d) => d.id === session.active);
  const md = !!doc && (!doc.path || language(doc.name) === "md");
  const mode = md ? (group.mode ?? "code") : "code";
  function switchTo(i: number) {
    open(i);
    expand("");
    highlight(-1);
  }
  function selectMode(m: Mode) {
    update({ ...ws, root: replace(ws.root, group.id, { ...group, mode: m }) });
  }
  function sidebar(selector: string) {
    if (ws.hidden) update({ ...ws, hidden: false });
    if (selector.startsWith(".library"))
      document
        .querySelector<HTMLButtonElement>(
          '.library button[aria-expanded="false"]',
        )
        ?.click();
    requestAnimationFrame(() =>
      document.querySelector<HTMLElement>("aside " + selector)?.focus(),
    );
  }
  const system = (cmd: Command) => () => void window.notes.run(cmd);
  const recent = session.recent ?? [];
  function items(): Item[] {
    if (more === "recent")
      return recent.map((path) => [path, () => run("recent", path)]);
    if (more === "theme")
      return [
        ...available(ws).map((theme): Item => [
          theme.name,
          () => update(choose(ws, theme)),
          selected(ws).name === theme.name ? "✓" : "",
          selected(ws).name === theme.name,
        ]),
        ["Advanced…", advanced, "", false, true],
      ];
    if (more === "keys")
      return [
        ...[0, 1, 2]
          .flatMap((i) => list(i))
          .filter((row) => row[2] && row[2] !== "›"),
        ["Next / previous tab", () => {}, "Ctrl+(Shift)+Tab"],
        ["Next / previous group", () => {}, "(Shift)+F6"],
        ["Menu bar", () => {}, "F10"],
      ];
    return list(index);
  }
  function list(n: number): Item[] {
    const systemItem = (label: string, cmd: Command, key?: string): Item => [
      label,
      system(cmd),
      key,
    ];
    if (n === 0)
      return [
        ["New File", () => run("new"), "Ctrl+N"],
        ["Open File…", () => run("open"), "Ctrl+O"],
        ["Open Folder…", () => run("folder"), "Ctrl+Shift+O"],
        ["Open Recent", () => expand("recent"), "›", !recent.length],
        ["Save", () => run("save"), "Ctrl+S", !doc, true],
        ["Save As…", () => run("saveAs"), "Ctrl+Shift+S", !doc],
        [
          "Save All",
          () => run("saveAll"),
          "",
          !session.docs.some((d) => d.dirty && !d.closed),
        ],
        ["Close Editor", () => run("close"), "Ctrl+W", !doc, true],
        systemItem("Exit", "exit", "Alt+F4"),
      ];
    if (n === 2)
      return [
        [
          "Explorer",
          () => update({ ...ws, hidden: !ws.hidden }),
          "Ctrl+Shift+E",
        ],
        ["Library", () => sidebar(".library button")],
        [
          "Recovered Drafts",
          () => sidebar(".draft"),
          "",
          !session.docs.some((d) => d.closed),
        ],
        [
          "Markdown Source",
          () => selectMode("code"),
          "",
          !md || mode === "code",
          true,
        ],
        [
          "Markdown Visual",
          () => selectMode("visual"),
          "",
          !md || mode === "visual",
        ],
        [
          "Markdown Split",
          () => selectMode("split"),
          "",
          !md || mode === "split",
        ],
        ["Themes", () => expand("theme"), "›", false, true],
        systemItem("Zoom In", "zoomIn", "Ctrl++"),
        systemItem("Zoom Out", "zoomOut", "Ctrl+-"),
        systemItem("Reset Zoom", "resetZoom", "Ctrl+0"),
        systemItem("Full Screen", "fullscreen", "F11"),
      ];
    if (n === 3)
      return [
        ["Keyboard Shortcuts", () => expand("keys"), "›"],
        systemItem("GitHub Repository", "github"),
        systemItem("About Visual NotePad", "about"),
      ];
    const node = document.querySelector<HTMLElement>(
      "section.active .cm-content",
    );
    const view = node && EditorView.findFromDOM(node);
    const prose = document.querySelector<HTMLElement>("section.active .prose");
    const visual = mode === "visual" || prose === document.activeElement;
    const selected = visual
      ? !!getSelection()?.toString()
      : view && !view.state.selection.main.empty;
    function focus() {
      if (visual) prose?.focus();
      else view?.focus();
    }
    function history(key: "undo" | "redo") {
      focus();
      if (visual) prose?.dispatchEvent(new Event("vnp-" + key));
      else if (view) (key === "undo" ? undo : redo)(view);
    }
    function search(replace: boolean) {
      if (!view) return;
      if (mode === "visual") selectMode("split");
      requestAnimationFrame(() => {
        view.focus();
        openSearchPanel(view);
        if (replace)
          view.dom
            .querySelector<HTMLInputElement>('input[name="replace"]')
            ?.focus();
      });
    }
    return [
      [
        "Undo",
        () => history("undo"),
        "Ctrl+Z",
        !view || !undoDepth(view.state),
      ],
      [
        "Redo",
        () => history("redo"),
        "Ctrl+Y",
        !view || !redoDepth(view.state),
      ],
      [
        "Cut",
        () => {
          focus();
          document.execCommand("cut");
        },
        "Ctrl+X",
        !selected,
        true,
      ],
      [
        "Copy",
        () => {
          focus();
          document.execCommand("copy");
        },
        "Ctrl+C",
        !selected,
      ],
      [
        "Paste",
        () => {
          focus();
          system("paste")();
        },
        "Ctrl+V",
        !doc,
      ],
      [
        "Select All",
        () => {
          focus();
          if (visual && prose) getSelection()?.selectAllChildren(prose);
          else if (view) selectAll(view);
        },
        "Ctrl+A",
        !doc,
        true,
      ],
      ["Find", () => search(false), "Ctrl+F", !doc, true],
      ["Replace", () => search(true), "Ctrl+H", !doc],
      [
        "Find in Library",
        () => sidebar(".library input"),
        "Ctrl+Shift+F",
        !session.libraryRoot,
      ],
      [
        "Format Markdown",
        () => {
          focus();
          prose?.dispatchEvent(new Event("vnp-format"));
        },
        "",
        !md || mode === "code" || !prose,
        true,
      ],
    ];
  }
  const rows = index < 0 ? [] : items();
  function activate(row: Item) {
    if (row[3]) return;
    if (row[2] !== "›") switchTo(-1);
    else highlight(-1);
    row[1]();
  }
  useEffect(() => {
    function outside(e: Event) {
      if (index >= 0 && !bar.current?.contains(e.target as Node)) switchTo(-1);
    }
    function key(e: KeyboardEvent) {
      if (
        document.querySelector("dialog[open]") ||
        e.altKey ||
        e.isComposing ||
        document.getElementById("root")?.inert
      )
        return;
      const k = e.key;
      if (k === "F10" && !e.shiftKey) {
        switchTo(index < 0 ? 0 : -1);
      } else if (index >= 0) {
        if (k === "Escape" || k === "Tab") {
          switchTo(-1);
        } else if (k === "ArrowLeft" && more) {
          switchTo(index);
        } else if (k === "ArrowRight" && rows[cursor]?.[2] === "›")
          activate(rows[cursor]);
        else if (k === "ArrowLeft" || k === "ArrowRight")
          switchTo((index + (k === "ArrowRight" ? 1 : 3)) % 4);
        else if (k === "ArrowDown" || k === "ArrowUp") {
          const step = k === "ArrowDown" ? 1 : -1;
          let i = cursor < 0 && step < 0 ? 0 : cursor;
          for (let j = 0; j < rows.length; j++) {
            i = (i + step + rows.length) % rows.length;
            if (!rows[i][3] || more === "keys") break;
          }
          highlight(i);
          requestAnimationFrame(() =>
            bar.current
              ?.querySelector(".highlight")
              ?.scrollIntoView({ block: "nearest" }),
          );
        } else if (k === "Enter" && rows[cursor] && more !== "keys")
          activate(rows[cursor]);
        else {
          switchTo(-1);
          return;
        }
      } else if (k === "F11") system("fullscreen")();
      else if (e.ctrlKey && ["=", "+", "-", "0"].includes(k))
        system(k === "0" ? "resetZoom" : k === "-" ? "zoomOut" : "zoomIn")();
      else if (
        e.ctrlKey &&
        ["f", "h"].includes(k.toLowerCase()) &&
        !(e.target instanceof HTMLInputElement)
      ) {
        activate(list(1)[e.shiftKey ? 8 : k.toLowerCase() === "h" ? 7 : 6]);
      } else return;
      e.preventDefault();
      e.stopImmediatePropagation();
    }
    window.addEventListener("keydown", key, true);
    document.addEventListener("mousedown", outside, true);
    return () => {
      window.removeEventListener("keydown", key, true);
      document.removeEventListener("mousedown", outside, true);
    };
  });
  return (
    <div
      ref={bar}
      className="menubar"
      role="menubar"
      onMouseDown={(e) => e.preventDefault()}
    >
      {labels.map((label, i) => (
        <div key={label} className="menuAnchor">
          <button
            role="menuitem"
            aria-haspopup="menu"
            aria-expanded={index === i}
            onMouseEnter={() => {
              if (index >= 0 && i !== index) switchTo(i);
            }}
            onClick={() => switchTo(index === i ? -1 : i)}
          >
            {label}
          </button>
          {index === i && (
            <div id="menu" role="menu" aria-label={label}>
              {more && (
                <button role="menuitem" onClick={() => switchTo(index)}>
                  ‹ {label}
                </button>
              )}
              {rows.map(([name, , shortcut, disabled, divider], j) => (
                <button
                  key={j}
                  role="menuitem"
                  title={name}
                  disabled={disabled || more === "keys"}
                  className={
                    (divider ? "divider " : "") +
                    (cursor === j ? "highlight " : "") +
                    (more === "keys" ? "shortcut" : "")
                  }
                  onMouseEnter={() => highlight(j)}
                  onClick={() => activate(rows[j])}
                >
                  <span>{name}</span>
                  <kbd>{shortcut}</kbd>
                </button>
              ))}
            </div>
          )}
        </div>
      ))}
    </div>
  );
}
