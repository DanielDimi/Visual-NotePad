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
  PanelTopClose,
  BookOpen,
} from "lucide-react";
import type { Doc, Edit } from "../desktop-src/model";
import {
  type Panel,
  type Workspace,
  groups,
  replace,
  remove,
  dock,
  zone,
  type Zone,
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
      tabIndex={0}
      aria-label={vertical ? "Ajustar ancho" : "Ajustar altura"}
      onKeyDown={(e) => {
        const keys = vertical
          ? ["ArrowLeft", "ArrowRight"]
          : ["ArrowUp", "ArrowDown"];
        const index = keys.indexOf(e.key);
        if (index < 0) return;
        e.preventDefault();
        const bounds = e.currentTarget.parentElement!.getBoundingClientRect();
        const handle = e.currentTarget.getBoundingClientRect();
        const size = vertical ? bounds.width : bounds.height;
        const pixels =
          (vertical ? handle.left - bounds.left : handle.top - bounds.top) +
          (index ? 16 : -16);
        resize(Math.min(0.95, Math.max(0.05, pixels / size)), pixels);
      }}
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
  fileDrop: (id: string, target: string, side: Zone, before?: string) => void;
  panel: Panel;
  ws: Workspace;
  docs: Doc[];
  update: (ws: Workspace) => void;
  run: (cmd: "new" | "close" | "open", id?: string) => void;
  edit: (id: string, changes: Edit[]) => void;
};
export function Panels(props: Props) {
  const { panel, ws, docs, update, run, edit } = props;
  const [over, setOver] = useState<Zone>();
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
  function destination(e: React.DragEvent<HTMLElement>): Zone {
    const editor = e.currentTarget;
    const tabs = editor.querySelector("nav")!.getBoundingClientRect();
    const bounds = editor.getBoundingClientRect();
    if (e.clientY < tabs.bottom) return "center";
    return zone(
      (e.clientX - bounds.left) / bounds.width,
      (e.clientY - tabs.bottom) / (bounds.bottom - tabs.bottom),
    );
  }
  return (
    <section
      data-group={panel.id}
      className={active ? "active" : ""}
      onFocusCapture={focus}
      onMouseDown={focus}
      onDragOverCapture={(e) => {
        if (
          e.dataTransfer.types.some(
            (t) => t === "application/x-vnp" || t === "application/x-vnp-file",
          )
        ) {
          e.preventDefault();
          e.stopPropagation();
          e.dataTransfer.dropEffect = "move";
          setOver(destination(e));
        }
      }}
      onDragLeave={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node))
          setOver(undefined);
      }}
      onDropCapture={(e) => {
        e.preventDefault();
        e.stopPropagation();
        setOver(undefined);
        const before = (e.target as HTMLElement).closest<HTMLElement>(
          "[data-tab]",
        )?.dataset.tab;
        const file = e.dataTransfer.getData("application/x-vnp-file");
        const tab = e.dataTransfer.getData("application/x-vnp");
        const side = destination(e);
        if (file) props.fileDrop(file, panel.id, side, before);
        else if (docs.some((d) => d.id === tab && !d.closed))
          update(dock(ws, tab, panel.id, side, before));
      }}
    >
      {over && <div className={"drop " + over} />}{" "}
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
                  aria-pressed={id === panel.selected}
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
                  {d.library ? (
                    <BookOpen className="noteKind" />
                  ) : (
                    <FileIcon name={d.name} />
                  )}
                  <span>{d.name}</span>
                  {d.issue && (
                    <b className="conflict" title={d.issue}>
                      !
                    </b>
                  )}
                  {d.dirty && <b>●</b>}
                </button>
                <button
                  title="Cerrar pestaña"
                  aria-label={"Cerrar " + d.name}
                  onClick={() => run("close", id)}
                >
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
