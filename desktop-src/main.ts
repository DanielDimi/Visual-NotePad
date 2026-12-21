import {
  selected,
  validateTheme,
  dark,
  validatePreferences,
  type Theme,
} from "./themes";
import { open } from "node:fs/promises";
import { nativeTheme } from "electron";
import {
  shell,
  app,
  BrowserWindow,
  clipboard,
  dialog,
  ipcMain,
  Menu,
} from "electron";
import { localImage } from "./images";
import { libraryItems } from "./library";
import { manage, checkNote, flushNotes } from "./notes";
import type { Doc, LibraryRequest } from "./model";
import { join, basename } from "node:path";
import { pathToFileURL } from "node:url";
import { Explorer } from "./explorer";
import type { ExplorerRequest } from "./model";
import { realpath, stat } from "node:fs/promises";
import { Store, fingerprint, readDoc, writeDoc } from "./storage";
import { Command, Session, Reply, createDoc, Edit } from "./model";
import { restore, validate, groups, Workspace } from "./workspace";
let win: BrowserWindow, store: Store, state: Session;
let timer: NodeJS.Timeout | undefined;
let busy = false;
let writing: Promise<void> | undefined;
let autoTimer: NodeJS.Timeout | undefined;
let closing = false;
function notify(doc: Doc) {
  if (!win.isDestroyed())
    win.webContents.send("file-state", {
      id: doc.id,
      dirty: doc.dirty,
      issue: doc.issue,
      revision: doc.revision,
    });
}
async function flush() {
  persist();
  await flushNotes(state, notify);
  persist();
}
function autoSave() {
  if (autoTimer) return;
  autoTimer = setTimeout(() => {
    autoTimer = undefined;
    if (busy || writing) {
      autoSave();
      return;
    }
    writing = flush()
      .catch(() => {
        win.webContents.send("status", "No se pudo proteger el borrador");
      })
      .finally(() => {
        writing = undefined;
      });
  }, 800);
}
const checked = new WeakMap<Doc, string>();
async function detectChanges() {
  for (const doc of state.docs) {
    if (!doc.path || doc.closed || doc.issue || busy || writing || closing)
      continue;
    const { base, path } = doc;
    const info = await stat(path).catch(() => null);
    const signature =
      info &&
      [path, base, info.ino, info.size, info.mtimeMs, info.ctimeMs].join("|");
    if (signature && checked.get(doc) === signature) continue;
    const disk = await fingerprint(path).catch(() => null);
    if (signature && disk === base) checked.set(doc, signature);
    if (
      !busy &&
      !writing &&
      doc.base === base &&
      doc.path === path &&
      disk !== base
    ) {
      doc.issue =
        "El archivo ha cambiado en disco. Usa Guardar como para conservar ambas versiones.";
      notify(doc);
    }
  }
}
let explorer: Explorer;
const page = join(__dirname, "../dist/index.html");
function overlay(t: Theme) {
  nativeTheme.themeSource = dark(t) ? "dark" : "light";
  return { height: 34, color: t.colors.title, symbolColor: t.colors.ink };
}
function persist() {
  clearTimeout(timer);
  timer = undefined;
  store.persist(state);
  win.webContents.send("status", "");
}
function syncLayout(workspace?: Workspace) {
  const ws = restore(state, workspace ?? state.workspace);
  state.workspace = ws;
  state.active = groups(ws.root).find((g) => g.id === ws.focus)!.selected;
}
function schedule() {
  timer ??= setTimeout(() => {
    try {
      persist();
    } catch {
      win.webContents.send("status", "No se pudo proteger el borrador");
    }
  }, 500);
}
async function command(
  cmd: Command,
  id?: string,
  changes?: Edit[],
): Promise<Reply> {
  const doc = state.docs.find((d) => d.id === id);
  if (cmd === "edit") {
    if (!doc || doc.closed || !Array.isArray(changes))
      throw Error("Edición inválida");
    let offset = 0;
    let result = "";
    for (const { from, to, insert } of changes) {
      if (
        !Number.isInteger(from) ||
        !Number.isInteger(to) ||
        from < offset ||
        to < from ||
        to > doc.text.length ||
        typeof insert !== "string"
      )
        throw Error("Rango inválido");
      result += doc.text.slice(offset, from) + insert;
      offset = to;
    }
    doc.text = result + doc.text.slice(offset);
    doc.dirty = true;
    doc.revision = (doc.revision ?? 0) + 1;
    schedule();
    if (doc.library) autoSave();
    return {};
  }
  if (cmd === "exit") {
    setImmediate(() => win.close());
    return {};
  }
  if (cmd === "github") {
    await shell.openExternal("https://github.com/DanielDimi/Visual-NotePad");
    return {};
  }
  if (cmd === "about") {
    await dialog.showMessageBox(win, {
      message: "Visual NotePad " + app.getVersion(),
      detail:
        "Editor local de texto y Markdown · DanielDimi\nElectron " +
        process.versions.electron,
    });
    return {};
  }
  if (cmd === "paste") {
    win.webContents.paste();
    return {};
  }
  if (cmd === "fullscreen") {
    win.setFullScreen(!win.isFullScreen());
    return {};
  }
  if (cmd === "zoomIn" || cmd === "zoomOut" || cmd === "resetZoom") {
    const current = win.webContents.getZoomFactor();
    win.webContents.setZoomFactor(
      cmd === "resetZoom"
        ? 1
        : Math.max(
            0.7,
            Math.min(1.6, current + (cmd === "zoomIn" ? 0.1 : -0.1)),
          ),
    );
    return {};
  }
  if (cmd === "session") return { session: state, entries: explorer.roots() };
  if (cmd === "recent") {
    const path = state.recent?.find((item) => item === id);
    if (!path || (await realpath(path)) !== path)
      throw Error("Archivo reciente no disponible.");
    await openFile(path);
  } else if (cmd === "saveAll") {
    try {
      for (const item of state.docs)
        if (!item.closed && item.dirty && !(await save(item, false))) break;
    } catch (error) {
      persist();
      return { session: state, error: (error as Error).message };
    }
  } else if (cmd === "folder" || cmd === "open") {
    const result = await dialog.showOpenDialog(win, {
      properties: [cmd === "folder" ? "openDirectory" : "openFile"],
    });
    if (result.canceled) return {};
    const path = await realpath(result.filePaths[0]);
    if (cmd === "folder") {
      explorer.add(path);
      persist();
      return { entries: explorer.roots() };
    }
    await openFile(path);
  } else if (cmd === "list") return { entries: await explorer.list(id ?? "") };
  else if (cmd === "file") await openFile(await explorer.resolve(id ?? ""));
  else if (cmd === "new") {
    const next = createDoc();
    state.docs.push(next);
    state.active = next.id;
  } else if (doc) {
    if (cmd === "activate" || cmd === "restore") {
      doc.closed = false;
      state.active = doc.id;
    } else if (cmd === "save" || cmd === "saveAs") {
      await save(doc, cmd === "saveAs");
    } else if (cmd === "close") {
      let keep = false;
      if (doc.dirty) {
        const { response } = await dialog.showMessageBox(win, {
          message: "¿Qué quieres hacer con " + doc.name + "?",
          buttons: ["Guardar", "Conservar borrador", "Descartar", "Cancelar"],
          defaultId: 1,
          cancelId: 3,
        });
        if (response === 3) return {};
        if (response === 0 && !(await save(doc, false))) return {};
        keep = response === 1;
      }
      if (keep) doc.closed = true;
      else state.docs = state.docs.filter((d) => d !== doc);
      if (state.active === id) state.active = "";
    }
  }
  syncLayout();
  try {
    persist();
  } catch {
    return {
      session: state,
      error: "No se pudo guardar la sesión. Guarda tus cambios en un archivo.",
    };
  }
  return { session: state };
}
function remember(path: string) {
  state.recent = [
    path,
    ...(state.recent ?? []).filter(
      (p) => p.toLowerCase() !== path.toLowerCase(),
    ),
  ].slice(0, 5);
}
async function openFile(path: string, library = false) {
  let doc = state.docs.find(
    (d) => d.path?.toLowerCase() === path.toLowerCase(),
  );
  if (!doc) {
    doc = await readDoc(path);
    state.docs.push(doc);
  }
  if (library && !doc.library) {
    if (doc.dirty)
      throw Error("Guarda primero los cambios externos o conserva una copia.");
    doc.library = true;
  }
  if (!doc.library) remember(path);
  doc.closed = false;
  state.active = doc.id;
}
async function save(doc: Session["docs"][number], as: boolean) {
  let path = doc.path,
    base = doc.base;
  if (as || !path) {
    const result = await dialog.showSaveDialog(win, {
      defaultPath:
        path ??
        (state.workspace &&
        groups(state.workspace.root).some(
          (group) =>
            group.tabs.includes(doc.id) && group.mode && group.mode !== "code",
        )
          ? "Nota.md"
          : "Nota.txt"),
    });
    if (!result.filePath) return false;
    path = result.filePath;
    if (
      state.docs.some(
        (d) => d !== doc && d.path?.toLowerCase() === path!.toLowerCase(),
      )
    )
      throw Error("Destino abierto en otra pestaña.");
    if (path.toLowerCase() !== doc.path?.toLowerCase())
      base = await fingerprint(path);
  }
  if (doc.library && path === doc.path) await checkNote(state, doc);
  const saved = await writeDoc(doc, path, base);
  if (doc.path !== path) saved.library = false;
  Object.assign(doc, saved);
  if (!doc.library) remember(path);
  delete doc.issue;
  return true;
}
if (!app.requestSingleInstanceLock()) app.quit();
else
  app
    .whenReady()
    .then(async () => {
      Menu.setApplicationMenu(null);
      store = new Store(join(app.getPath("userData"), "session.sqlite"));
      state = store.load();
      explorer = new Explorer(state);
      // Bad palette metadata should never prevent access to a recovered draft.
      if (state.workspace) {
        try {
          validatePreferences(state.workspace);
        } catch {
          delete state.workspace.theme;
          delete state.workspace.custom;
          dialog.showErrorBox(
            "Temas",
            "Preferencias de color no válidas. Se usará el tema predeterminado del perfil.",
          );
        }
      }
      syncLayout();
      // Start disk reads while Electron initializes the window. Bound peak buffers.
      async function reload(doc: Doc) {
        if (doc.path && !doc.dirty) {
          try {
            Object.assign(doc, await readDoc(doc.path), { id: doc.id });
            delete doc.issue;
          } catch {
            doc.dirty = true;
          }
        }
      }
      const ready = (async () => {
        for (let i = 0; i < state.docs.length; i += 3)
          await Promise.all(state.docs.slice(i, i + 3).map(reload));
      })();
      busy = true;
      win = new BrowserWindow({
        width: 1140,
        height: 740,
        minWidth: 720,
        minHeight: 460,
        titleBarStyle: "hidden",
        titleBarOverlay: overlay(selected(state.workspace!)),
        backgroundColor: selected(state.workspace!).colors.bg,
        webPreferences: {
          preload: join(__dirname, "preload.js"),
          sandbox: true,
          contextIsolation: true,
          nodeIntegration: false,
        },
      });
      app.on("second-instance", () => {
        win.restore();
        win.focus();
      });
      win.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
      win.webContents.session.setPermissionCheckHandler(() => false);
      ipcMain.handle("theme", async (event, action, value) => {
        if (
          event.senderFrame !== win.webContents.mainFrame ||
          event.senderFrame?.url !== pathToFileURL(page).href
        )
          return { error: "Origen inválido" };
        try {
          if (action === "preview") {
            win.setTitleBarOverlay(
              overlay(
                value === undefined
                  ? selected(state.workspace!)
                  : validateTheme(value),
              ),
            );
            return {};
          }
          if (busy) return { error: "Operación en curso" };
          const filters = [
            { name: "Tema Visual NotePad", extensions: ["json"] },
          ];
          if (action === "import") {
            const result = await dialog.showOpenDialog(win, {
              properties: ["openFile"],
              filters,
            });
            if (result.canceled) return {};
            const path = result.filePaths[0];
            if (!/\.json$/i.test(path)) throw Error("Selecciona un JSON.");
            const file = await open(path, "r");
            try {
              const info = await file.stat();
              if (!info.isFile() || info.size > 16384)
                throw Error("El archivo supera 16 KiB o no es un archivo.");
              const data = Buffer.alloc(info.size);
              const { bytesRead } = await file.read(data);
              if (bytesRead !== info.size) throw Error("Lectura incompleta.");
              return {
                theme: validateTheme(
                  JSON.parse(
                    new TextDecoder("utf8", { fatal: true }).decode(data),
                  ),
                ),
              };
            } finally {
              await file.close();
            }
          }
          if (action === "export") {
            const theme = validateTheme(value);
            const result = await dialog.showSaveDialog(win, {
              filters,
              defaultPath: "Visual-NotePad.json",
            });
            if (result.canceled || !result.filePath) return {};
            if (!/\.json$/i.test(result.filePath))
              throw Error("Usa la extensión .json.");
            const file = await open(result.filePath, "wx");
            try {
              await file.writeFile(JSON.stringify(theme, null, 2));
              await file.sync();
            } finally {
              await file.close();
            }
            return { done: true };
          }
          return { error: "Operación inválida" };
        } catch (error) {
          return {
            error:
              (error as NodeJS.ErrnoException).code === "EEXIST"
                ? "Elige un nombre de archivo nuevo."
                : "No se pudo procesar el tema. Comprueba el JSON, los colores y los permisos.",
          };
        }
      });
      ipcMain.handle("explorer", async (event, request: ExplorerRequest) => {
        if (
          event.senderFrame !== win.webContents.mainFrame ||
          event.senderFrame?.url !== pathToFileURL(page).href
        )
          return { error: "Origen inválido" };
        if (busy) return { error: "Operación en curso" };
        busy = true;
        try {
          await writing;
          const changed = await explorer.change(win, request);
          if (changed) persist();
          return { session: state, entries: explorer.roots(), changed };
        } catch (error) {
          schedule();
          return {
            error: (error as Error).message,
            session: state,
            entries: explorer.roots(),
          };
        } finally {
          busy = false;
        }
      });
      ipcMain.handle("library", async (event, request: LibraryRequest) => {
        if (
          event.senderFrame !== win.webContents.mainFrame ||
          event.senderFrame?.url !== pathToFileURL(page).href
        )
          return { error: "Origen inválido" };
        if (request.action === "list") {
          try {
            return {
              items: state.libraryRoot
                ? await libraryItems(state, request.search)
                : [],
            };
          } catch (error) {
            return { error: (error as Error).message };
          }
        }
        if (busy) return { error: "Operación en curso" };
        busy = true;
        try {
          await writing;
          await manage(win, state, request, openFile);
          syncLayout();
          persist();
          return { session: state };
        } catch (error) {
          return { error: (error as Error).message, session: state };
        } finally {
          busy = false;
        }
      });
      win.webContents.on("will-navigate", (e) => e.preventDefault());
      win.webContents.session.setPermissionRequestHandler((_, __, cb) =>
        cb(false),
      );
      ipcMain.handle("layout", (event, ws: Workspace) => {
        if (
          event.senderFrame !== win.webContents.mainFrame ||
          event.senderFrame?.url !== pathToFileURL(page).href
        )
          return "Origen inválido";
        try {
          validate(ws);
          const active = state.active;
          const focus = state.workspace?.focus;
          state.active = "";
          const next = selected(ws),
            previous = selected(state.workspace!);
          if (
            dark(next) !== dark(previous) ||
            next.colors.title !== previous.colors.title ||
            next.colors.ink !== previous.colors.ink
          )
            win.setTitleBarOverlay(overlay(next));
          syncLayout(ws);
          // A crash immediately after switching tabs must restore the visible document.
          if (
            active !== state.active ||
            focus !== state.workspace?.focus ||
            next.name !== previous.name ||
            JSON.stringify(next.colors) !== JSON.stringify(previous.colors)
          ) {
            try {
              persist();
            } catch {
              schedule();
              return "No se pudo proteger la sesión";
            }
          } else schedule();
          return "";
        } catch {
          return "Distribución inválida";
        }
      });
      ipcMain.handle("copy", (event, text) => {
        if (
          event.senderFrame !== win.webContents.mainFrame ||
          event.senderFrame?.url !== pathToFileURL(page).href ||
          typeof text !== "string" ||
          text.length > 16 * 1024 * 1024
        )
          throw Error("Copia no disponible");
        clipboard.writeText(text);
      });
      ipcMain.handle("image", async (event, id, path) => {
        if (
          event.senderFrame !== win.webContents.mainFrame ||
          event.senderFrame?.url !== pathToFileURL(page).href
        )
          return "";
        const doc = state.docs.find((d) => d.id === id && !d.closed);
        if (
          !doc?.path ||
          !doc.path.toLowerCase().endsWith(".md") ||
          typeof path !== "string"
        )
          return "";
        return localImage(doc.path, path).catch(() => "");
      });
      ipcMain.handle("command", async (event, cmd, id, changes) => {
        if (
          event.senderFrame !== win.webContents.mainFrame ||
          event.senderFrame?.url !== pathToFileURL(page).href
        )
          return { error: "Operación no disponible" };
        if (cmd === "list" || cmd === "edit") {
          try {
            return await command(cmd, id, changes);
          } catch (e) {
            return { error: (e as Error).message };
          }
        }
        if (busy) return { error: "Operación en curso" };
        busy = true;
        try {
          await writing;
          return await command(cmd, id, changes);
        } catch (e) {
          return { error: (e as Error).message };
        } finally {
          busy = false;
        }
      });
      win.on("close", (e) => {
        if (busy) {
          e.preventDefault();
          return;
        }
        if (
          !closing &&
          (writing ||
            state.docs.some(
              (d) => d.library && d.dirty && !d.issue && !d.closed,
            ))
        ) {
          e.preventDefault();
          closing = true;
          busy = true;
          clearTimeout(autoTimer);
          Promise.resolve(writing)
            .then(flush)
            .catch(() => {})
            .finally(() => {
              busy = false;
              win.close();
            });
          return;
        }
        try {
          persist();
        } catch {
          e.preventDefault();
          closing = false;
          autoTimer = undefined;
          dialog.showErrorBox(
            "Sesión pendiente",
            "Error de escritura. Guarda tus archivos antes de salir.",
          );
        }
      });
      await ready;
      busy = false;
      await win.loadFile(page);
      if (state.docs.some((d) => d.library && d.dirty)) autoSave();
      win.on("focus", () => void detectChanges());
      setInterval(() => void detectChanges(), 15000).unref();
    })
    .catch((e) => {
      dialog.showErrorBox("Visual NotePad", String(e));
      app.quit();
    });
