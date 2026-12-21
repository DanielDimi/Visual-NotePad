import { dialog, shell, type BrowserWindow } from "electron";
import { cp, lstat, readdir, realpath, rename } from "node:fs/promises";
import {
  basename,
  dirname,
  join,
  relative,
  isAbsolute,
  sep,
  extname,
} from "node:path";
import type { Session, ExplorerRequest } from "./model";

function within(parent: string, path: string) {
  const rel = relative(parent, path);
  return !isAbsolute(rel) && rel !== ".." && !rel.startsWith(".." + sep);
}
async function exists(path: string) {
  try {
    return await lstat(path);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return undefined;
    throw error;
  }
}
async function verify(
  path: string,
  before: Awaited<ReturnType<typeof exists>>,
) {
  const now = await exists(path);
  if (
    now?.ino !== before?.ino ||
    now?.ctimeMs !== before?.ctimeMs ||
    now?.size !== before?.size ||
    (await realpath(dirname(path))) !== dirname(path)
  )
    throw Error("La ruta o el contenido ha cambiado. Revisa el explorador.");
}
function validName(name: string) {
  return (
    typeof name === "string" &&
    name.length > 0 &&
    !/[<>:"/\\|?*\x00-\x1f]|[. ]$|^(con|prn|aux|nul|com\d|lpt\d)(\.|$)/i.test(
      name,
    )
  );
}
export class Explorer {
  private paths = new Map<string, string>();
  private ids = new Map<string, string>();
  constructor(private session: Session) {}
  private entry(path: string, folder: boolean) {
    const id = this.ids.get(path) ?? crypto.randomUUID();
    this.paths.set(id, path);
    this.ids.set(path, id);
    return { id, name: basename(path) || path, folder };
  }
  roots() {
    return (this.session.folders ?? []).map((path) => ({
      ...this.entry(path, true),
      root: path,
    }));
  }
  add(path: string) {
    const roots = (this.session.folders ??= []);
    if (!roots.some((p) => relative(p, path) === "")) roots.push(path);
  }
  private lookup(id: string) {
    const path = this.paths.get(id);
    if (!path || !this.session.folders?.some((root) => within(root, path)))
      throw Error("Elemento no disponible.");
    return path;
  }
  async resolve(id: string) {
    const path = this.lookup(id);
    if ((await realpath(path)) !== path) throw Error("La ruta ha cambiado.");
    return path;
  }
  async list(id: string) {
    const root = await this.resolve(id);
    return (await readdir(root, { withFileTypes: true }))
      .filter((e) => e.isFile() || e.isDirectory())
      .map((e) => this.entry(join(root, e.name), e.isDirectory()))
      .sort(
        (a, b) =>
          Number(b.folder) - Number(a.folder) || a.name.localeCompare(b.name),
      );
  }
  private relocate(from: string, to?: string) {
    const remap = (path: string) =>
      within(from, path) ? to && join(to, relative(from, path)) : path;
    const s = this.session;
    for (const d of s.docs) {
      if (!d.path || !within(from, d.path)) continue;
      d.path = remap(d.path);
      if (d.path) d.name = basename(d.path);
      else {
        d.base = undefined;
        d.dirty = true;
        delete d.issue;
      }
      delete d.library;
    }
    for (const key of ["folders", "recent"] as const)
      s[key] = [...new Set(s[key]?.map(remap).filter((p): p is string => !!p))];
    if (s.libraryRoot) s.libraryRoot = remap(s.libraryRoot);
    for (const [path, id] of this.ids)
      if (within(from, path)) {
        this.ids.delete(path);
        this.paths.delete(id);
      }
  }
  async change(win: BrowserWindow, r: ExplorerRequest) {
    if (r.action === "remove") {
      const path = this.lookup(r.id);
      this.session.folders = this.session.folders?.filter((p) => p !== path);
      return true;
    }
    const from = await this.resolve(r.id);
    if (dirname(from) === from)
      throw Error("No se puede modificar una unidad.");
    const info = await lstat(from);
    const confirm = async (message: string, detail: string, label: string) =>
      (
        await dialog.showMessageBox(win, {
          type: "warning",
          message,
          detail,
          buttons: ["Cancelar", label],
          defaultId: 0,
          cancelId: 0,
        })
      ).response === 1;
    if (r.action === "delete") {
      if (
        !(await confirm(
          info.isDirectory()
            ? "¿Enviar la carpeta y todo su contenido a la papelera?"
            : "¿Enviar el archivo a la papelera?",
          from,
          "Eliminar",
        ))
      )
        return false;
      await verify(from, info);
      await shell.trashItem(from);
      this.relocate(from);
      return true;
    }
    let to: string;
    if (r.action === "rename") {
      if (!validName(r.name)) throw Error("Nombre no válido.");
      to = join(dirname(from), r.name);
    } else {
      let dest: string;
      if (r.action === "move") {
        const result = await dialog.showOpenDialog(win, {
          title: "Mover a…",
          properties: ["openDirectory"],
        });
        if (result.canceled) return false;
        dest = await realpath(result.filePaths[0]);
      } else if (r.action === "paste") dest = await this.resolve(r.destination);
      else throw Error("Acción inválida.");
      to = join(dest, basename(from));
    }
    const copy = r.action === "paste" && r.cut === false;
    if (r.action === "paste" && typeof r.cut !== "boolean")
      throw Error("Acción inválida.");
    if (relative(from, to) === "") {
      if (copy) {
        const ext = info.isDirectory() ? "" : extname(from);
        const base = basename(from, ext);
        for (let i = 1; ; i++) {
          to = join(
            dirname(from),
            base + " - copia" + (i === 1 ? "" : " (" + i + ")") + ext,
          );
          if (!(await exists(to))) break;
        }
      } else {
        if (from === to) return false;
        await rename(from, to);
        this.relocate(from, to);
        return true;
      }
    }
    if (within(from, to) || within(to, from))
      throw Error("No puedes usar esa carpeta como destino.");
    if (this.session.docs.some((d) => d.path && within(to, d.path)))
      throw Error("Cierra el documento de destino antes de sobrescribirlo.");
    const target = await exists(to);
    if (target) {
      if (
        target.isSymbolicLink() ||
        target.isDirectory() !== info.isDirectory() ||
        (await realpath(to)) !== to
      )
        throw Error("Destino incompatible.");

      if (
        !(await confirm(
          target.isDirectory()
            ? "¿Reemplazar la carpeta completa y su contenido?"
            : "¿Sobrescribir el archivo?",
          to,
          "Sobrescribir",
        ))
      )
        return false;
    }
    // Build a complete copy before replacing anything. Keep the previous item recoverable.
    const stage = join(dirname(to), "." + crypto.randomUUID() + ".tmp");
    const backup = join(dirname(to), "." + crypto.randomUUID() + ".bak");
    let staged = copy;
    async function prepare() {
      await cp(from, stage, {
        recursive: true,
        force: false,
        errorOnExist: true,
        filter: async (path) => {
          if ((await lstat(path)).isSymbolicLink())
            throw Error("No se pueden copiar enlaces simbólicos.");
          return true;
        },
      });
    }
    try {
      if (copy) await prepare();
      await verify(from, info);
      await verify(to, target);
      if (target) await rename(to, backup);
      try {
        try {
          await rename(copy ? stage : from, to);
        } catch (error) {
          if (copy || (error as NodeJS.ErrnoException).code !== "EXDEV")
            throw error;
          await prepare();
          staged = true;
          await verify(from, info);
          await verify(to, undefined);
          await rename(stage, to);
        }
      } catch (error) {
        if (target && !(await exists(to))) await rename(backup, to);
        throw error;
      }
      if (!copy) {
        if (staged) await shell.trashItem(from);
        this.relocate(from, to);
      }
      if (target) await shell.trashItem(backup);
    } finally {
      if (await exists(stage)) await shell.trashItem(stage);
    }
    return true;
  }
}
