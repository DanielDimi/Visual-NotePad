import { useState } from "react";
import {
  FileText,
  FileCode2,
  FileJson,
  FileType2,
  Braces,
  Coffee,
  Hash,
  Plus,
  X,
  Columns2,
  Rows2,
  PanelTopClose,
} from "lucide-react";
import type { Doc, Edit } from "../desktop-src/model";
import {
  type Panel,
  type Workspace,
  groups,
  replace,
  remove,
  group,
} from "../desktop-src/workspace";
import { Editor, language } from "./editor";
export function FileIcon({ name }: { name: string }) {
  const key = language(name);
  const Icon = key
    ? {
        php: FileCode2,
        html: FileCode2,
        css: Hash,
        java: Coffee,
        js: Braces,
        md: FileType2,
        json: FileJson,
        xml: FileCode2,
      }[key]
    : FileText;
  return <Icon className={key} />;
}
export function Handle({
  vertical,
  resize,
}: {
  vertical: boolean;
  resize: (fraction: number, pixels: number) => void;
}) {
  return (
    <div
      role="separator"
      aria-orientation={vertical ? "vertical" : "horizontal"}
      className={vertical ? "handle vertical" : "handle horizontal"}
      onPointerDown={(e) => e.currentTarget.setPointerCapture(e.pointerId)}
      onPointerMove={(e) => {
        if (!e.currentTarget.hasPointerCapture(e.pointerId)) return;
        const bounds = e.currentTarget.parentElement!.getBoundingClientRect();
        const pixels = vertical
          ? e.clientX - bounds.left
          : e.clientY - bounds.top;
        resize(
          Math.min(
            0.95,
            Math.max(0.05, pixels / (vertical ? bounds.width : bounds.height)),
          ),
          pixels,
        );
      }}
    />
  );
}
type Props = {
  panel: Panel;
  ws: Workspace;
  docs: Doc[];
  update: (ws: Workspace) => void;
  run: (cmd: "new" | "close" | "open", id?: string) => void;
  edit: (id: string, changes: Edit[]) => void;
};
export function Panels(props: Props) {
  const { panel, ws, docs, update, run, edit } = props;
  const [over, setOver] = useState(false);
  if ("axis" in panel) {
    const column = panel.axis === "column";
    const template =
      "minmax(" +
      (column ? "110px" : "220px") +
      ", " +
      panel.ratio +
      "fr) 4px minmax(" +
      (column ? "110px" : "220px") +
      ", " +
      (1 - panel.ratio) +
      "fr)";
    return (
      <div
        className="split"
        style={
          column
            ? { gridTemplateRows: template }
            : { gridTemplateColumns: template }
        }
      >
        <Panels {...props} panel={panel.a} key={panel.a.id} />
        <Handle
          vertical={!column}
          resize={(ratio) =>
            update({
              ...ws,
              root: replace(ws.root, panel.id, { ...panel, ratio }),
            })
          }
        />
        <Panels {...props} panel={panel.b} key={panel.b.id} />
      </div>
    );
  }
  const active = ws.focus === panel.id;
  const doc = docs.find((d) => d.id === panel.selected);
  function focus() {
    if (!active) update({ ...ws, focus: panel.id });
  }
  function split(axis: "row" | "column") {
    const next = group();
    update({
      ...ws,
      focus: next.id,
      root: replace(ws.root, panel.id, {
        id: crypto.randomUUID(),
        axis,
        ratio: 0.5,
        a: panel,
        b: next,
      }),
    });
  }
  function move(id: string, before?: string) {
    const next = structuredClone(ws);
    const all = groups(next.root);
    const source = all.find((g) => g.tabs.includes(id));
    if (!source || before === id) return;
    source.tabs = source.tabs.filter((t) => t !== id);
    if (source.selected === id) source.selected = source.tabs[0] ?? "";
    const dest = all.find((g) => g.id === panel.id)!;
    dest.tabs.splice(
      before ? dest.tabs.indexOf(before) : dest.tabs.length,
      0,
      id,
    );
    dest.selected = id;
    next.focus = dest.id;
    update(next);
  }
  return (
    <section
      data-group={panel.id}
      className={(active ? "active " : "") + (over ? "over" : "")}
      onFocusCapture={focus}
      onMouseDown={focus}
      onDragOver={(e) => {
        if (e.dataTransfer.types.includes("application/x-vnp")) {
          e.preventDefault();
          setOver(true);
        }
      }}
      onDragLeave={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node)) setOver(false);
      }}
      onDropCapture={(e) => {
        e.preventDefault();
        e.stopPropagation();
        setOver(false);
        move(
          e.dataTransfer.getData("application/x-vnp"),
          (e.target as HTMLElement).closest<HTMLElement>("[data-tab]")?.dataset
            .tab,
        );
      }}
    >
      <nav>
        <div className="tabs">
          {panel.tabs.map((id) => {
            const d = docs.find((d) => d.id === id)!;
            return (
              <div
                key={id}
                data-tab={id}
                className={id === panel.selected ? "selected" : ""}
                draggable
                onDragStart={(e) => {
                  e.dataTransfer.setData("application/x-vnp", id);
                  e.dataTransfer.effectAllowed = "move";
                }}
              >
                <button
                  title={d.path ?? d.name}
                  onClick={() =>
                    update({
                      ...ws,
                      focus: panel.id,
                      root: replace(ws.root, panel.id, {
                        ...panel,
                        selected: id,
                      }),
                    })
                  }
                >
                  <FileIcon name={d.name} />
                  <span>{d.name}</span>
                  {d.dirty && <b>●</b>}
                </button>
                <button title="Cerrar pestaña" onClick={() => run("close", id)}>
                  <X />
                </button>
              </div>
            );
          })}
        </div>
        <button title="Nuevo documento" onClick={() => run("new")}>
          <Plus />
        </button>
        <i />
        <button title="Dividir a la derecha" onClick={() => split("row")}>
          <Columns2 />
        </button>
        <button title="Dividir abajo" onClick={() => split("column")}>
          <Rows2 />
        </button>
        {ws.root !== panel && (
          <button
            title="Unir grupo"
            onClick={() => {
              const root = structuredClone(remove(ws.root, panel.id));
              const dest = groups(root)[0];
              dest.tabs.push(...panel.tabs);
              dest.selected = panel.selected || dest.selected;
              update({ ...ws, root, focus: dest.id });
            }}
          >
            <PanelTopClose />
          </button>
        )}
      </nav>
      {doc ? (
        <Editor
          key={doc.id}
          doc={doc}
          change={(changes) => edit(doc.id, changes)}
          mode={panel.mode ?? "code"}
          setMode={(mode) =>
            update({
              ...ws,
              focus: panel.id,
              root: replace(ws.root, panel.id, { ...panel, mode }),
            })
          }
        />
      ) : (
        <article>
          <button onClick={() => run("new")}>
            <Plus />
            Nuevo documento <kbd>Ctrl N</kbd>
          </button>
          <button onClick={() => run("open")}>
            <FileText />
            Abrir archivo <kbd>Ctrl O</kbd>
          </button>
        </article>
      )}
    </section>
  );
}
