import { useEffect, useLayoutEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  Menu,
  PanelLeft,
  FolderOpen,
  ArchiveRestore,
  Sun,
  Moon,
} from "lucide-react";
import type {
  Bridge,
  Session,
  Command,
  Edit,
  Entry,
  LibraryRequest,
} from "../desktop-src/model";
import {
  groups,
  dock,
  type Zone,
  type Workspace,
} from "../desktop-src/workspace";
import { Panels, Handle } from "./panels";
import { Tree } from "./tree";
import { Library } from "./library";
import { forget, language } from "./editor";
import "./style.css";
declare global {
  interface Window {
    notes: Bridge;
  }
}
const actions = [
  ["new", "Nuevo documento", "Ctrl N"],
  ["open", "Abrir archivo", "Ctrl O"],
  ["folder", "Abrir carpeta", "Ctrl Mayús O"],
  ["save", "Guardar", "Ctrl S"],
  ["saveAs", "Guardar como", "Ctrl Mayús S"],
  ["close", "Cerrar pestaña", "Ctrl W"],
] as const;
function App() {
  const [session, set] = useState<Session>({ docs: [], active: "" });
  const [tree, treeSet] = useState<Entry[]>([]);
  const [folder, setFolder] = useState("");
  const [error, warn] = useState("");
  const [status, report] = useState("");
  const ws = session.workspace;
  const doc = session.docs.find((d) => d.id === session.active);
  const drafts = session.docs.filter((d) => d.closed);
  function update(workspace: Workspace) {
    const active = groups(workspace.root).find(
      (g) => g.id === workspace.focus,
    )!.selected;
    set((prev) => ({ ...prev, workspace, active }));
    window.notes.layout(workspace).then((error) => {
      if (error) warn(error);
    });
  }
  function focusEditor() {
    document
      .querySelector<HTMLElement>(
        'section.active .editor:not([hidden]) .cm-content, section.active .prose[contenteditable="plaintext-only"]',
      )
      ?.focus({ preventScroll: true });
  }
  useLayoutEffect(() => {
    focusEditor();
    document
      .querySelector(".active .selected")
      ?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }, [session.active, ws?.focus, doc?.name]);
  async function run(
    cmd: Command,
    id = doc?.id,
    drop?: [string, string, Zone, string?],
  ) {
    const root = document.getElementById("root")!;
    if (root.inert) return;
    root.inert = true;
    try {
      const reply = await window.notes.run(cmd, id);
      warn(reply.error ?? "");
      if (reply.session) {
        const next = reply.session;
        set(next);
        if (drop && ws)
          update(dock(ws, next.active, drop[1], drop[2], drop[3]));
        if (cmd === "close" && id && !next.docs.some((d) => d.id === id))
          requestAnimationFrame(() => forget(id));
      }
      if (reply.entries) {
        if (ws?.hidden) update({ ...ws, hidden: false });
        treeSet(reply.entries);
        setFolder(reply.folder ?? "");
      }
    } finally {
      root.inert = false;
      requestAnimationFrame(focusEditor);
    }
  }
  async function library(request: LibraryRequest) {
    const root = document.getElementById("root")!;
    if (root.inert) return false;
    root.inert = true;
    try {
      const reply = await window.notes.library(request);
      warn(reply.error ?? "");
      if (reply.session) {
        const next = reply.session;
        set(next);
        for (const doc of session.docs)
          if (!next.docs.some((d) => d.id === doc.id))
            requestAnimationFrame(() => forget(doc.id));
      }
      return !reply.error;
    } finally {
      root.inert = false;
      requestAnimationFrame(focusEditor);
    }
  }
  useEffect(() => {
    window.notes.fileState((update) =>
      set((prev) => ({
        ...prev,
        docs: prev.docs.map((d) =>
          d.id === update.id && d.revision === update.revision
            ? { ...d, ...update }
            : d,
        ),
      })),
    );
    window.notes.status(report);
    void run("session");
  }, []);
  useEffect(() => {
    function handle(e: KeyboardEvent) {
      if (!e.ctrlKey) return;
      const cmd = (
        {
          n: "new",
          o: e.shiftKey ? "folder" : "open",
          s: e.shiftKey ? "saveAs" : "save",
          w: "close",
        } as Record<string, Command>
      )[e.key.toLowerCase()];
      if (cmd) {
        e.preventDefault();
        void run(cmd);
      }
    }
    window.addEventListener("keydown", handle, true);
    return () => window.removeEventListener("keydown", handle, true);
  });
  function edit(id: string, changes: Edit[]) {
    set((prev) => ({
      ...prev,
      docs: prev.docs.map((d) =>
        d.id === id
          ? { ...d, dirty: true, revision: (d.revision ?? 0) + 1 }
          : d,
      ),
    }));
    report("Protegiendo…");
    window.notes.run("edit", id, changes).then((r) => {
      if (r.error) warn(r.error);
    });
  }
  if (!ws) return null;
  return (
    <div className={ws.dark ? "app dark" : "app"}>
      <header>
        <strong>VNP</strong>
        <button title="Menú" popoverTarget="menu">
          <Menu />
        </button>
        <div popover="auto" id="menu">
          {actions.map(([cmd, label, keys]) => (
            <button
              key={cmd}
              disabled={!doc && ["save", "saveAs", "close"].includes(cmd)}
              onClick={() => {
                document.getElementById("menu")?.hidePopover();
                void run(cmd);
              }}
            >
              {label}
              <kbd>{keys}</kbd>
            </button>
          ))}
        </div>
        <button
          title="Explorador"
          onClick={() => update({ ...ws, hidden: !ws.hidden })}
        >
          <PanelLeft />
        </button>
        <i />
        <button
          title={ws.dark ? "Tema claro" : "Tema oscuro"}
          onClick={() => update({ ...ws, dark: !ws.dark })}
        >
          {ws.dark ? <Sun /> : <Moon />}
        </button>
      </header>
      {error && (
        <button className="error" onClick={() => warn("")}>
          {error} ×
        </button>
      )}
      <main>
        <aside hidden={ws.hidden} style={{ width: ws.width }}>
          <Library root={session.libraryRoot} run={library} />
          <h4>
            <span title={folder}>{folder || "Explorador"}</span>
            <button title="Abrir carpeta" onClick={() => run("folder")}>
              <FolderOpen />
            </button>
          </h4>
          {folder ? (
            <Tree entries={tree} open={(id) => run("file", id)} warn={warn} />
          ) : (
            <button onClick={() => run("folder")}>
              <FolderOpen />
              Abrir carpeta
            </button>
          )}
          {!!drafts.length && (
            <>
              <h4>Borradores</h4>
              {drafts.map((d) => (
                <button
                  key={d.id}
                  title={d.path}
                  onClick={() => run("restore", d.id)}
                >
                  <ArchiveRestore />
                  {d.name}
                </button>
              ))}
            </>
          )}
        </aside>
        {!ws.hidden && (
          <Handle
            vertical
            resize={(_, pixels) =>
              update({ ...ws, width: Math.max(140, Math.min(640, pixels)) })
            }
          />
        )}
        <Panels
          panel={ws.root}
          ws={ws}
          update={update}
          docs={session.docs}
          fileDrop={(...args) => run("file", args[0], args)}
          run={run}
          edit={edit}
        />
      </main>
      <footer>
        {doc && (
          <span className={doc.library ? "noteKind" : ""}>
            {doc.library ? "Biblioteca" : doc.path ? "Externo" : "Borrador"}{" "}
            ·{" "}
          </span>
        )}
        {doc?.issue && <span className="conflict">{doc.issue}</span>}
        {status ||
          (doc?.dirty
            ? "Borrador protegido · Cambios sin guardar"
            : doc?.path && !doc.issue
              ? "Guardado"
              : "")}
        <i />
        {doc && (
          <>
            {language(doc.name)?.toUpperCase() ?? "Texto plano"} · UTF-8
            {doc.bom ? " BOM" : ""} ·{" "}
            {doc.eol === "\r\n" ? "CRLF" : doc.eol === "\r" ? "CR" : "LF"}
          </>
        )}
      </footer>
    </div>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
