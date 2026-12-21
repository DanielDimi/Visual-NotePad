import { EditorView } from "codemirror";
import { selected, dark, type Theme } from "../desktop-src/themes";
import { lazy, Suspense, type CSSProperties } from "react";
const ThemeEditor = lazy(() => import("./themes"));
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import { PanelLeft, FolderOpen, ArchiveRestore } from "lucide-react";
import type {
  Bridge,
  Session,
  Command,
  Edit,
  Entry,
  ExplorerRequest,
} from "../desktop-src/model";
import {
  groups,
  dock,
  replace,
  type Zone,
  type Workspace,
} from "../desktop-src/workspace";
import { Handle } from "./handle";
import { Panels, minimum } from "./panels";
import { Tree } from "./tree";

import { forget, language } from "./editor";
import "./style.css";
declare global {
  interface Window {
    notes: Bridge;
  }
}
import { Menus } from "./menus";
function App() {
  const [session, set] = useState<Session>({ docs: [], active: "" });
  // Keep the IPC revision current without rendering all tabs on every keystroke.
  const revisions = useRef(new Map<string, number>());
  function accept(next: Session) {
    revisions.current = new Map(next.docs.map((d) => [d.id, d.revision ?? 0]));
    set(next);
  }
  const [tree, treeSet] = useState<Entry[]>([]);

  const [error, warn] = useState("");
  const [status, report] = useState("");
  const [editing, editTheme] = useState(false);
  const [preview, paint] = useState<Theme>();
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
    const target = document.querySelector<HTMLElement>(
      'section.active .editor:not([hidden]) .cm-content, section.active .prose[contenteditable="plaintext-only"]',
    );
    if (!target) return;
    const view = EditorView.findFromDOM(target);
    if (view) view.focus();
    else target.focus({ preventScroll: true });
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
    const visual = document.querySelector<HTMLElement>(
      "section.active .prose:focus",
    );
    const savedRange =
      visual &&
      getSelection()?.rangeCount &&
      ["save", "saveAs", "saveAll"].includes(cmd)
        ? getSelection()!.getRangeAt(0).cloneRange()
        : null;
    root.inert = true;
    try {
      const reply = await window.notes.run(cmd, id);
      warn(reply.error ?? "");
      if (reply.session) {
        const next = reply.session;
        accept(next);
        if (drop && ws)
          update(dock(ws, next.active, drop[1], drop[2], drop[3]));
        if (cmd === "close" && id && !next.docs.some((d) => d.id === id))
          requestAnimationFrame(() => forget(id));
      }
      if (reply.entries) {
        if (cmd === "folder" && ws?.hidden) update({ ...ws, hidden: false });
        treeSet(reply.entries);
      }
    } finally {
      root.inert = false;
      // Restore focus before the next keyboard event, including quick saves.
      if (
        savedRange &&
        visual?.isConnected &&
        visual.contains(savedRange.startContainer)
      ) {
        visual.focus({ preventScroll: true });
        getSelection()?.removeAllRanges();
        getSelection()?.addRange(savedRange);
      } else focusEditor();
    }
  }
  async function manage(request: ExplorerRequest) {
    const root = document.getElementById("root")!;
    if (root.inert) return false;
    root.inert = true;
    try {
      const reply = await window.notes.explorer(request);
      warn(reply.error ?? "");
      if (reply.session) accept(reply.session);
      if (reply.entries) treeSet(reply.entries);
      return !!reply.changed;
    } finally {
      root.inert = false;
    }
  }
  useEffect(() => {
    window.notes.fileState((update) => {
      if (revisions.current.get(update.id) !== (update.revision ?? 0)) return;
      set((prev) => ({
        ...prev,
        docs: prev.docs.map((d) =>
          d.id === update.id ? { ...d, ...update } : d,
        ),
      }));
    });
    window.notes.status(report);
    void run("session");
  }, []);
  useLayoutEffect(() => {
    function handle(e: KeyboardEvent) {
      if (
        editing ||
        !ws ||
        e.altKey ||
        e.isComposing ||
        document.getElementById("root")?.inert
      )
        return;
      const step = e.shiftKey ? -1 : 1;
      if (e.key === "F6" || (e.ctrlKey && e.key === "Tab")) {
        e.preventDefault();
        const all = groups(ws.root);
        const index = all.findIndex((g) => g.id === ws.focus);
        const current = all[index];
        if (e.key === "F6") {
          update({
            ...ws,
            focus: all[(index + step + all.length) % all.length].id,
          });
        } else if (current.tabs.length) {
          const tabs = current.tabs;
          const selected =
            tabs[
              (tabs.indexOf(current.selected) + step + tabs.length) %
                tabs.length
            ];
          update({
            ...ws,
            root: replace(ws.root, current.id, { ...current, selected }),
          });
        }
        return;
      }
      if (!e.ctrlKey) return;
      if (e.shiftKey && e.key.toLowerCase() === "e") {
        e.preventDefault();
        update({ ...ws, hidden: !ws.hidden });
        return;
      }
      const cmd = (
        {
          n: "new",
          o: e.shiftKey ? "folder" : "open",
          s: e.shiftKey ? "saveAs" : "save",
          w: "close",
        } as Record<string, Command>
      )[e.key.toLowerCase()];
      if (cmd && !e.repeat) {
        e.preventDefault();
        void run(cmd);
      }
    }
    window.addEventListener("keydown", handle, true);
    return () => window.removeEventListener("keydown", handle, true);
  });
  function edit(id: string, changes: Edit[]) {
    revisions.current.set(id, (revisions.current.get(id) ?? 0) + 1);
    set((prev) =>
      prev.docs.find((d) => d.id === id)?.dirty
        ? prev
        : {
            ...prev,
            docs: prev.docs.map((d) =>
              d.id === id ? { ...d, dirty: true } : d,
            ),
          },
    );
    report("Protegiendo…");
    window.notes.run("edit", id, changes).then((r) => {
      if (r.error) warn(r.error);
    });
  }
  if (!ws) return null;
  const palette = preview ?? selected(ws);
  const style = Object.fromEntries(
    Object.entries(palette.colors).map(([k, v]) => ["--" + k, v]),
  ) as CSSProperties;
  return (
    <div className={dark(palette) ? "app dark" : "app"} style={style}>
      {editing && (
        <Suspense fallback={null}>
          <ThemeEditor
            ws={ws}
            preview={paint}
            close={(next) => {
              if (next) update(next);
              paint(undefined);
              editTheme(false);
            }}
          />
        </Suspense>
      )}
      <header>
        <strong>VNP</strong>
        <button
          title="Explorador"
          aria-expanded={!ws.hidden}
          aria-keyshortcuts="Control+Shift+E"
          onClick={() => update({ ...ws, hidden: !ws.hidden })}
        >
          <PanelLeft />
        </button>
        <Menus
          advanced={() => editTheme(true)}
          session={session}
          update={update}
          run={run}
        />
        <i />
      </header>
      {error && (
        <button className="error" onClick={() => warn("")}>
          {error} ×
        </button>
      )}
      <main>
        <aside hidden={ws.hidden} style={{ width: ws.width }}>
          <h4>
            <span>Explorador</span>
            <button title="Abrir carpeta" onClick={() => run("folder")}>
              <FolderOpen />
            </button>
          </h4>
          {tree.length ? (
            <Tree
              manage={manage}
              entries={tree}
              open={(id) => run("file", id)}
              warn={warn}
            />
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
                  className="draft"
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
        <div className="workspace">
          <div
            style={{
              minWidth: minimum(ws.root)[0],
              minHeight: minimum(ws.root)[1],
            }}
          >
            <Panels
              panel={ws.root}
              ws={ws}
              update={update}
              docs={session.docs}
              fileDrop={(...args) => run("file", args[0], args)}
              run={run}
              edit={edit}
            />
          </div>
        </div>
      </main>
      <footer role="status">
        {doc && <span>{doc.path ? "Externo" : "Borrador"} · </span>}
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
