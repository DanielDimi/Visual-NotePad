import React, { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  PanelLeft,
  FilePlus2,
  FolderOpen,
  Save,
  SaveAll,
  FileText,
  Folder,
  ChevronRight,
  X,
  NotebookPen,
  ArchiveRestore,
  FileInput,
} from "lucide-react";
import type {
  Session,
  Command,
  Entry,
  Bridge,
  Edit,
} from "../desktop-src/model";
import { Editor, forget, language } from "./editor";
import "./style.css";
declare global {
  interface Window {
    notes: Bridge;
  }
}
function App() {
  const [session, set] = useState<Session>({ docs: [], active: "" });
  const [tree, treeSet] = useState<Entry[]>([]);
  const [side, toggle] = useState(true);
  const [error, warn] = useState("");
  const [status, report] = useState("");
  const doc = session.docs.find((d) => d.id === session.active);
  const tabs = session.docs.filter((d) => !d.closed);
  const drafts = session.docs.filter((d) => d.closed);
  async function run(cmd: Command, id = doc?.id) {
    const root = document.getElementById("root")!;
    if (root.inert) return;
    root.inert = true;
    try {
      const reply = await window.notes.run(cmd, id);
      warn(reply.error ?? "");
      if (reply.session) {
        const next = reply.session;
        set(next);
        if (cmd === "close" && id && !next.docs.some((d) => d.id === id))
          setTimeout(() => forget(id), 10);
      }
      if (reply.entries) {
        toggle(true);
        treeSet(reply.entries);
      }
    } finally {
      root.inert = false;
      document.querySelector<HTMLElement>(".cm-content")?.focus();
    }
  }
  useEffect(() => {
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
  function edit(changes: Edit[]) {
    const id = doc!.id;
    set((prev) => ({
      ...prev,
      docs: prev.docs.map((d) => (d.id === id ? { ...d, dirty: true } : d)),
    }));
    report("Protegiendo…");
    window.notes.run("edit", id, changes).then((r) => {
      if (r.error) warn(r.error);
    });
  }
  return (
    <>
      <header>
        <button title="Explorador" onClick={() => toggle(!side)}>
          <PanelLeft />
        </button>
        <strong>Visual NotePad</strong>
        <button onClick={() => run("new")} title="Ctrl+N">
          <FilePlus2 />
          Nuevo
        </button>
        <button onClick={() => run("open")} title="Ctrl+O">
          <FileInput />
          Abrir
        </button>
        <button onClick={() => run("folder")} title="Ctrl+Mayús+O">
          <FolderOpen />
          Carpeta
        </button>
        <i />
        <button
          disabled={!doc}
          onClick={() => run("saveAs")}
          title="Ctrl+Mayús+S"
        >
          <SaveAll />
          Guardar como
        </button>
        <button
          className="primary"
          disabled={!doc}
          onClick={() => run("save")}
          title="Ctrl+S"
        >
          <Save />
          Guardar
        </button>
      </header>
      <main>
        {side && (
          <aside>
            <h4>Explorador</h4>
            {tree.length ? (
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
        )}
        <section>
          {!!tabs.length && (
            <nav>
              {tabs.map((d) => (
                <div key={d.id} className={d === doc ? "selected" : ""}>
                  <button title={d.path} onClick={() => run("activate", d.id)}>
                    <FileText />
                    {d.name}
                    {d.dirty && <b>●</b>}
                  </button>
                  <button
                    title="Cerrar pestaña"
                    onClick={() => run("close", d.id)}
                  >
                    <X />
                  </button>
                </div>
              ))}
            </nav>
          )}
          {error && (
            <button className="error" onClick={() => warn("")}>
              {error}
              <X />
            </button>
          )}
          {doc ? (
            <Editor doc={doc} change={edit} />
          ) : (
            <article>
              <NotebookPen size={46} />
              <h1>Visual NotePad</h1>
              <button className="primary" onClick={() => run("new")}>
                Nuevo documento <kbd>Ctrl N</kbd>
              </button>
              <button onClick={() => run("open")}>
                Abrir archivo <kbd>Ctrl O</kbd>
              </button>
            </article>
          )}
        </section>
      </main>
      <footer>
        {status ||
          (doc?.dirty
            ? "Borrador protegido · Cambios sin guardar"
            : doc?.path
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
    </>
  );
}
function Tree({
  entries,
  open,
  warn,
}: {
  entries: Entry[];
  open: (id: string) => void;
  warn: (msg: string) => void;
}) {
  const [expanded, update] = useState<Record<string, Entry[] | undefined>>({});
  return entries.map((e) => (
    <React.Fragment key={e.id}>
      <button
        title={e.name}
        onClick={async () => {
          if (!e.folder) return open(e.id);
          const result = expanded[e.id]
            ? {}
            : await window.notes.run("list", e.id);
          if (result.error) warn(result.error);
          update((prev) => ({ ...prev, [e.id]: result.entries }));
        }}
      >
        {e.folder ? (
          <>
            <ChevronRight
              style={{ transform: expanded[e.id] ? "rotate(90deg)" : "" }}
            />
            <Folder />
          </>
        ) : (
          <FileText />
        )}
        <span>{e.name}</span>
      </button>
      {expanded[e.id] && (
        <div className="branch">
          <Tree entries={expanded[e.id]!} open={open} warn={warn} />
        </div>
      )}
    </React.Fragment>
  ));
}
createRoot(document.getElementById("root")!).render(<App />);
