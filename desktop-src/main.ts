import { app, BrowserWindow, clipboard, dialog, ipcMain, Menu } from "electron";
import { localImage } from "./images";
import { join, basename } from "node:path";
import { pathToFileURL } from "node:url";
import { readdir, realpath } from "node:fs/promises";
import { Store, fingerprint, readDoc, writeDoc } from "./storage";
import { Command, Session, Reply, createDoc, Edit } from "./model";
import { restore, validate, groups, Workspace } from "./workspace";
let win: BrowserWindow, store: Store, state: Session;
let timer: NodeJS.Timeout | undefined;
let busy = false;
const paths = new Map<string, string>();
const page = join(__dirname, "../dist/index.html");
function overlay(dark = false) {
  return {
    height: 34,
    color: dark ? "#172639" : "#edf1f6",
    symbolColor: dark ? "#ffffff" : "#182331",
  };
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
async function list(root: string) {
  const entries = (await readdir(root, { withFileTypes: true })).filter(
    (e) => e.isFile() || e.isDirectory(),
  );
  return entries
    .map((e) => {
      const id = crypto.randomUUID();
      paths.set(id, join(root, e.name));
      return { name: e.name, id, folder: e.isDirectory() };
    })
    .sort(
      (a, b) =>
        Number(b.folder) - Number(a.folder) || a.name.localeCompare(b.name),
    );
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
    schedule();
    return {};
  }
  if (cmd === "session") return { session: state };
  if (cmd === "folder" || cmd === "open") {
    const result = await dialog.showOpenDialog(win, {
      properties: [cmd === "folder" ? "openDirectory" : "openFile"],
    });
    if (result.canceled) return {};
    const path = await realpath(result.filePaths[0]);
    if (cmd === "folder") paths.clear();
    if (cmd === "folder")
      return { entries: await list(path), folder: basename(path) || path };
    await openFile(path);
  } else if (cmd === "list" || cmd === "file") {
    const path = paths.get(id ?? "");
    if (!path || (await realpath(path)) !== path)
      throw Error("Ruta inválida. Vuelve a abrir la carpeta.");
    if (cmd === "list") return { entries: await list(path) };
    await openFile(path);
  } else if (cmd === "new") {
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
async function openFile(path: string) {
  let doc = state.docs.find(
    (d) => d.path?.toLowerCase() === path.toLowerCase(),
  );
  if (!doc) {
    doc = await readDoc(path);
    state.docs.push(doc);
  }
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
  Object.assign(doc, await writeDoc(doc, path, base));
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
      syncLayout();
      for (const doc of state.docs) {
        if (doc.path && !doc.dirty) {
          try {
            Object.assign(doc, await readDoc(doc.path), { id: doc.id });
          } catch {
            doc.dirty = true;
          }
        }
      }
      win = new BrowserWindow({
        width: 1140,
        height: 740,
        minWidth: 720,
        minHeight: 460,
        titleBarStyle: "hidden",
        titleBarOverlay: overlay(state.workspace?.dark),
        backgroundColor: state.workspace?.dark ? "#181e29" : "#f8fafc",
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
          state.active = "";
          if (ws.dark !== state.workspace?.dark)
            win.setTitleBarOverlay(overlay(ws.dark));
          syncLayout(ws);
          schedule();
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
        try {
          persist();
        } catch {
          e.preventDefault();
          dialog.showErrorBox(
            "Sesión pendiente",
            "Error de escritura. Guarda tus archivos antes de salir.",
          );
        }
      });
      await win.loadFile(page);
    })
    .catch((e) => {
      dialog.showErrorBox("Visual NotePad", String(e));
      app.quit();
    });
