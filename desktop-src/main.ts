import { app, BrowserWindow, dialog, ipcMain, Menu } from "electron";
import { join, basename } from "node:path";
import { pathToFileURL } from "node:url";
import { readdir, realpath } from "node:fs/promises";
import { Store, fingerprint, readDoc, writeDoc } from "./storage";
import { Command, Session, Reply, createDoc } from "./model";
let win: BrowserWindow, store: Store, state: Session;
let timer: NodeJS.Timeout | undefined;
let busy = false;
const paths = new Map<string, string>();
const page = join(__dirname, "../dist/index.html");
function persist() {
  clearTimeout(timer);
  timer = undefined;
  store.persist(state);
  win.webContents.send("status", "");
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
  text?: string,
): Promise<Reply> {
  const doc = state.docs.find((d) => d.id === id);
  if (cmd === "edit") {
    if (
      !doc ||
      doc.closed ||
      typeof text !== "string" ||
      text.length > 32 * 1024 * 1024
    )
      throw Error("Edición inválida");
    doc.text = text;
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
    if (cmd === "folder") return { entries: await list(path) };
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
      if (state.active === id)
        state.active = state.docs.find((d) => !d.closed)?.id ?? "";
    }
  }
  persist();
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
      defaultPath: path ?? "Nota.txt",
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
        backgroundColor: "#f8fafc",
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
      ipcMain.handle("command", async (event, cmd, id, text) => {
        if (
          event.senderFrame !== win.webContents.mainFrame ||
          event.senderFrame?.url !== pathToFileURL(page).href ||
          busy
        )
          return { error: "Operación no disponible" };
        busy = true;
        try {
          return await command(cmd, id, text);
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
