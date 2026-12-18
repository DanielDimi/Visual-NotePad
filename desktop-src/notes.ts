import { BrowserWindow, dialog, shell } from "electron";
import { realpath, lstat } from "node:fs/promises";
import { relative, sep } from "node:path";
import {
  affected,
  createItem,
  libraryItems,
  moveItem,
  resolveItem,
} from "./library";
import type { Doc, Session, LibraryRequest } from "./model";
import { writeDoc, readDoc } from "./storage";
export async function checkNote(state: Session, doc: Doc) {
  if (!state.libraryRoot || !doc.path) throw Error("Biblioteca no disponible");
  await resolveItem(
    state.libraryRoot,
    relative(state.libraryRoot, doc.path).split(sep).join("/"),
  );
}
export async function flushNotes(state: Session, notify: (doc: Doc) => void) {
  for (const doc of state.docs) {
    if (!doc.library || doc.closed || !doc.dirty || doc.issue || !doc.path)
      continue;
    const snapshot = { ...doc };
    try {
      await checkNote(state, doc);
      const saved = await writeDoc(snapshot, doc.path, snapshot.base);
      doc.base = saved.base;
      doc.dirty = doc.revision !== snapshot.revision;
    } catch (error) {
      // The process may have exited after replacement and before the SQLite commit.
      const disk = await checkNote(state, doc)
        .then(() => readDoc(doc.path!))
        .catch(() => null);
      if (
        disk &&
        disk.text === snapshot.text &&
        disk.bom === snapshot.bom &&
        disk.eol === snapshot.eol
      ) {
        doc.base = disk.base;
        doc.dirty = doc.revision !== snapshot.revision;
      } else doc.issue = (error as Error).message;
    }
    notify(doc);
  }
}
export async function manage(
  win: BrowserWindow,
  state: Session,
  request: LibraryRequest,
  open: (path: string, library: boolean) => Promise<void>,
) {
  const { action, path = "", destination = "" } = request;
  if (action === "pick") {
    const result = await dialog.showOpenDialog(win, {
      title: "Elegir biblioteca Markdown",
      properties: ["openDirectory", "createDirectory"],
    });
    if (result.canceled) return;
    const root = await realpath(result.filePaths[0]);
    if (root !== state.libraryRoot) {
      await libraryItems({ ...state, libraryRoot: root });
      for (const doc of state.docs) if (doc.library) doc.library = false;
      state.libraryRoot = root;
    }
    return;
  }
  const root = state.libraryRoot;
  if (!root) throw Error("Elige primero una biblioteca.");
  if (action === "note" || action === "folder") {
    const created = await createItem(root, path, action === "folder");
    if (action === "note") await open(created, true);
  } else if (action === "move") await moveItem(state, path, destination);
  else if (action === "open" || action === "delete") {
    const item = await resolveItem(root, path);
    if (action === "open") {
      if (item.folder) throw Error("Selecciona una nota.");
      await open(item.path, true);
    } else {
      const docs = affected(state, item.path);
      if (docs.some((d) => d.dirty))
        throw Error(
          "Hay cambios pendientes. Guarda una copia antes de eliminar.",
        );
      // Compare identities as well as counts when the user confirms a deletion.
      const inventory = async () => {
        const children = item.folder
          ? await libraryItems(state, "", true, item.path)
          : [];
        const entries = [];
        for (const entry of [path, ...children.map((c) => c.path)]) {
          const verified = await resolveItem(root, entry);
          const info = await lstat(verified.path, { bigint: true });
          entries.push(
            [entry, info.ino, info.size, info.mtimeNs, info.ctimeNs].join("|"),
          );
        }
        return entries.sort();
      };
      const before = await inventory();
      const count = before.length - 1;
      const answer = await dialog.showMessageBox(win, {
        type: "warning",
        message: "¿Enviar a la papelera «" + path + "»?",
        detail: item.folder
          ? "Incluye " + count + " elementos."
          : "Se eliminará el archivo Markdown.",
        buttons: ["Cancelar", "Eliminar"],
        defaultId: 0,
        cancelId: 0,
      });
      if (answer.response !== 1) return;
      if (
        docs.some((d) => d.dirty) ||
        JSON.stringify(before) !== JSON.stringify(await inventory())
      )
        throw Error("El contenido ha cambiado. Revisa la biblioteca.");
      await shell.trashItem(item.path);
      state.docs = state.docs.filter((d) => !docs.includes(d));
    }
  } else throw Error("Operación de biblioteca inválida.");
}
