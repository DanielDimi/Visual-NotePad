import { basename, join, relative, sep, isAbsolute } from "node:path";
import {
  lstat,
  mkdir,
  readdir,
  realpath,
  rename,
  writeFile,
} from "node:fs/promises";
import type { Session, LibraryItem } from "./model";
import { readDoc } from "./storage";
export function inside(root: string, file: string) {
  const part = relative(root, file);
  return (
    part !== "" &&
    !isAbsolute(part) &&
    part !== ".." &&
    !part.startsWith(".." + sep)
  );
}
function valid(part: string) {
  return (
    part &&
    !/[<>:"/\\|?*\x00-\x1f]|[. ]$/.test(part) &&
    !/^(con|prn|aux|nul|com\d|lpt\d)(\.|$)/i.test(part)
  );
}
export async function resolveItem(root: string, name: string) {
  if (typeof name !== "string" || !name.split("/").every(valid))
    throw Error("Nombre o ruta inválidos.");
  const path = join(root, name);
  if (!inside(root, path) || (await realpath(path)) !== path)
    throw Error("Ruta fuera de la biblioteca.");
  const info = await lstat(path);
  if (
    info.isSymbolicLink() ||
    !(
      info.isDirectory() ||
      (info.isFile() && /\.md$/i.test(path) && info.nlink === 1)
    )
  )
    throw Error("Elemento incompatible.");
  return { path, folder: info.isDirectory() };
}
async function destination(root: string, name: string, folder: boolean) {
  const pieces = name.split("/");
  let leaf = pieces.pop()!;
  if (!valid(leaf)) throw Error("Nombre inválido.");
  if (!folder && !/\.md$/i.test(leaf)) leaf += ".md";
  const parent = pieces.length
    ? (await resolveItem(root, pieces.join("/"))).path
    : root;
  if ((await realpath(parent)) !== parent) throw Error("Carpeta modificada.");
  const target = join(parent, leaf);
  try {
    await lstat(target);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return target;
    throw error;
  }
  throw Error("Ya existe un elemento con ese nombre.");
}
export async function createItem(root: string, name: string, folder: boolean) {
  const path = await destination(root, name, folder);
  if (folder) await mkdir(path);
  else await writeFile(path, "", { flag: "wx" });
  return path;
}
export function affected(session: Session, path: string) {
  return session.docs.filter(
    (d) => d.path && (relative(path, d.path) === "" || inside(path, d.path)),
  );
}
export async function moveItem(session: Session, name: string, target: string) {
  const root = session.libraryRoot!;
  const { path, folder } = await resolveItem(root, name);
  const dest = await destination(root, target, folder);
  if (folder && inside(path, dest))
    throw Error("Una carpeta no puede contenerse a sí misma.");
  const docs = affected(session, path);
  if (folder) await libraryItems(session, "", true, path);
  if (affected(session, dest).length)
    throw Error("El destino está abierto en otra pestaña.");
  await rename(path, dest);
  for (const doc of docs) {
    doc.path = join(dest, relative(path, doc.path!));
    doc.name = basename(doc.path);
  }
}
export async function libraryItems(
  session: Session,
  query = "",
  strict = false,
  base = session.libraryRoot!,
) {
  const items: LibraryItem[] = [];
  const root = session.libraryRoot!;
  const search = query.trim().toLowerCase();
  async function visit(dir: string) {
    if ((await realpath(dir)) !== dir) throw Error("Carpeta modificada.");
    for (const entry of await readdir(dir, { withFileTypes: true })) {
      const full = join(dir, entry.name);
      const path = relative(root, full).split(sep).join("/");
      if (
        !valid(entry.name) ||
        entry.isSymbolicLink() ||
        !(entry.isDirectory() || (entry.isFile() && /\.md$/i.test(entry.name)))
      ) {
        if (strict)
          throw Error("La carpeta contiene archivos ajenos a la biblioteca.");
        continue;
      }
      if (entry.isDirectory()) {
        if (!search) items.push({ path, folder: true });
        await visit(full);
      } else {
        if (search && !entry.name.toLowerCase().includes(search)) {
          const opened = session.docs.find((d) => d.path === full && d.dirty);
          try {
            const text =
              opened?.text ??
              (await readDoc((await resolveItem(root, path)).path)).text;
            if (!text.toLowerCase().includes(search)) continue;
          } catch {
            continue;
          }
        }
        items.push({ path, folder: false });
      }
    }
  }
  await visit(base);
  return items;
}
