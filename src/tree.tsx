import { useEffect, useRef, useState } from "react";
import { ChevronRight, Folder } from "lucide-react";
import type { Entry, ExplorerRequest } from "../desktop-src/model";
import { FileIcon } from "./panels";

type Props = {
  entries: Entry[];
  open: (id: string) => void;
  warn: (msg: string) => void;
  manage: (request: ExplorerRequest) => Promise<boolean>;
};
type Action =
  "copy" | "cut" | "paste" | "move" | "delete" | "rename" | "remove";
const actions: [Action, string, string][] = [
  ["cut", "Cortar", "Ctrl+X"],
  ["copy", "Copiar", "Ctrl+C"],
  ["paste", "Pegar", "Ctrl+V"],
  ["move", "Mover a…", ""],
  ["rename", "Renombrar", "F2"],
  ["delete", "Eliminar", "Supr"],
  ["remove", "Quitar del explorador", ""],
];
export function Tree({ entries, open, warn, manage }: Props) {
  const [clipboard, copy] = useState<{ id: string; cut: boolean }>();
  const [renaming, rename] = useState<string>();
  const [menu, show] = useState<{
    entry: Entry;
    parent?: string;
    x: number;
    y: number;
  }>();
  const popup = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!menu) return;
    const el = popup.current!;
    el.style.left =
      Math.max(0, Math.min(menu.x, innerWidth - el.offsetWidth)) + "px";
    el.style.top =
      Math.max(0, Math.min(menu.y, innerHeight - el.offsetHeight)) + "px";
    function outside(e: Event) {
      if (!el.contains(e.target as Node)) show(undefined);
    }
    function escape(e: KeyboardEvent) {
      if (e.key === "Escape") show(undefined);
    }
    document.addEventListener("pointerdown", outside, true);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", outside, true);
      document.removeEventListener("keydown", escape);
    };
  }, [menu]);
  async function act(action: Action, entry: Entry, parent?: string) {
    const { id } = entry;
    show(undefined);
    switch (action) {
      case "cut":
      case "copy":
        copy({ id, cut: action === "cut" });
        break;
      case "rename":
        rename(id);
        break;
      case "paste": {
        const destination = entry.folder ? id : parent;
        if (
          clipboard &&
          destination &&
          (await manage({ action, ...clipboard, destination })) &&
          clipboard.cut
        )
          copy(undefined);
        break;
      }
      default:
        if ((await manage({ action, id })) && clipboard?.id === id)
          copy(undefined);
    }
  }
  const controls = {
    open,
    warn,
    act,
    show,
    renaming,
    rename,
    manage,
    cut: clipboard?.cut ? clipboard.id : undefined,
  };
  return (
    <div className="tree">
      {entries.map((entry) => (
        <Row key={entry.id} entry={entry} controls={controls} />
      ))}
      {menu && (
        <div className="treeMenu" role="menu" ref={popup}>
          {actions.map(([action, label, key]) =>
            action === "remove" && !menu.entry.root ? null : (
              <button
                key={action}
                role="menuitem"
                disabled={action === "paste" && !clipboard}
                onClick={() => act(action, menu.entry, menu.parent)}
              >
                {label}
                <kbd>{key}</kbd>
              </button>
            ),
          )}
        </div>
      )}
    </div>
  );
}
type Controls = Pick<Props, "open" | "warn" | "manage"> & {
  act: (action: Action, entry: Entry, parent?: string) => void;
  show: (
    menu: { x: number; y: number; entry: Entry; parent?: string } | undefined,
  ) => void;
  renaming?: string;
  rename: (id?: string) => void;
  cut?: string;
};
function Row({
  entry: e,
  controls: c,
  parent,
}: {
  entry: Entry;
  controls: Controls;
  parent?: string;
}) {
  const [expanded, toggle] = useState(!!e.root);
  const [children, set] = useState<Entry[]>([]);
  useEffect(() => {
    if (!expanded) return;
    let current = true;
    window.notes.run("list", e.id).then((result) => {
      if (!current) return;
      set(result.entries ?? []);
      if (result.error) c.warn(result.error);
    });
    return () => {
      current = false;
    };
  }, [expanded, e, c.warn]);
  return (
    <>
      {c.renaming === e.id ? (
        <form
          onSubmit={(event) => {
            event.preventDefault();
            const name = String(new FormData(event.currentTarget).get("name"));
            c.rename();
            if (name !== e.name)
              void c.manage({ action: "rename", id: e.id, name });
          }}
        >
          <input
            autoFocus
            name="name"
            aria-label="Nuevo nombre"
            defaultValue={e.name}
            required
            onFocus={(event) =>
              event.target.setSelectionRange(
                0,
                !e.folder && e.name.lastIndexOf(".") > 0
                  ? e.name.lastIndexOf(".")
                  : e.name.length,
              )
            }
            onKeyDown={(event) => {
              if (event.key === "Escape") c.rename();
            }}
            onBlur={() => c.rename()}
          />
        </form>
      ) : (
        <button
          title={e.root ?? e.name}
          className={c.cut === e.id ? "cut" : ""}
          aria-expanded={e.folder ? expanded : undefined}
          draggable={!e.folder}
          onDragStart={(event) => {
            event.dataTransfer.setData("application/x-vnp-file", e.id);
            event.dataTransfer.effectAllowed = "move";
          }}
          onClick={() => (e.folder ? toggle(!expanded) : c.open(e.id))}
          onContextMenu={(event) => {
            event.preventDefault();
            event.currentTarget.focus();
            c.show({ entry: e, parent, x: event.clientX, y: event.clientY });
          }}
          onKeyDown={(event) => {
            const key = event.key.toLowerCase();
            const action = event.ctrlKey
              ? ({ c: "copy", v: "paste", x: "cut" } as const)[
                  key as "c" | "v" | "x"
                ]
              : key === "delete"
                ? "delete"
                : key === "f2"
                  ? "rename"
                  : undefined;
            if (action && !event.altKey && !event.shiftKey) {
              event.preventDefault();
              if (!event.repeat) c.act(action, e, parent);
            }
          }}
        >
          {e.folder ? (
            <>
              <ChevronRight
                style={{ transform: expanded ? "rotate(90deg)" : "" }}
              />
              <Folder />
            </>
          ) : (
            <FileIcon name={e.name} />
          )}
          <span>{e.name}</span>
        </button>
      )}
      {expanded && (
        <div className="branch">
          {children.map((child) => (
            <Row key={child.id} entry={child} controls={c} parent={e.id} />
          ))}
        </div>
      )}
    </>
  );
}
