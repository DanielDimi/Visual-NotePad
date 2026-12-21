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
import { Handle, tracks } from "./handle";
export function minimum(panel: Panel): [number, number] {
  if ("tabs" in panel) return [panel.mode === "split" ? 324 : 240, 180];
  const [w, h] = minimum(panel.a),
    [x, y] = minimum(panel.b);
  return panel.axis === "row"
    ? [w + x + 4, Math.max(h, y)]
    : [Math.max(w, x), h + y + 4];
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
    const axis = column ? 1 : 0;
    const template = tracks(
      panel.ratio,
      minimum(panel.a)[axis],
      minimum(panel.b)[axis],
    );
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
                  <FileIcon name={d.name} />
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
