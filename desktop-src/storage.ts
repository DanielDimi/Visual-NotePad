import { DatabaseSync } from "node:sqlite";
import { readFile, rename, open, unlink, stat, lstat } from "node:fs/promises";
import { createHash } from "node:crypto";
import { basename, dirname, join } from "node:path";
import { createDoc, Doc, Session } from "./model";
export class Store {
  db: DatabaseSync;
  private texts = new Map<string, string>();
  private metadata = "";
  constructor(path: string) {
    this.db = new DatabaseSync(path);
    this.db.exec(
      "PRAGMA synchronous=FULL; CREATE TABLE IF NOT EXISTS session(id INTEGER PRIMARY KEY, data TEXT NOT NULL); CREATE TABLE IF NOT EXISTS buffers(id TEXT PRIMARY KEY, content TEXT NOT NULL)",
    );
  }
  load(): Session {
    const row = this.db.prepare("SELECT data FROM session WHERE id=1").get();
    if (!row) return { docs: [], active: "" };
    const data = JSON.parse(String(row.data));
    if (data.version !== 2) return data;
    this.metadata = String(row.data);
    this.texts = new Map(
      this.db
        .prepare("SELECT id,content FROM buffers")
        .all()
        .map((row) => [String(row.id), String(row.content)]),
    );
    for (const doc of data.session.docs) {
      if (!this.texts.has(doc.id))
        throw Error("Falta un documento de la sesión.");
      doc.text = this.texts.get(doc.id);
    }
    return data.session;
  }
  persist(session: Session) {
    const next = new Map<string, string>();
    const docs = session.docs.map(({ text, ...meta }) => {
      next.set(meta.id, text);
      return meta;
    });
    const metadata = JSON.stringify({
      version: 2,
      session: { ...session, docs },
    });
    this.db.exec("BEGIN IMMEDIATE");
    try {
      for (const [id, text] of next)
        if (this.texts.get(id) !== text)
          this.db
            .prepare("INSERT OR REPLACE INTO buffers VALUES(?,?)")
            .run(id, text);
      for (const id of this.texts.keys())
        if (!next.has(id))
          this.db.prepare("DELETE FROM buffers WHERE id=?").run(id);
      if (metadata !== this.metadata)
        this.db
          .prepare("INSERT OR REPLACE INTO session VALUES(1,?)")
          .run(metadata);
      this.db.exec("COMMIT");
      this.texts = next;
      this.metadata = metadata;
    } catch (error) {
      if (this.db.isTransaction) this.db.exec("ROLLBACK");
      throw error;
    }
  }
}
function hash(data: Buffer) {
  return createHash("sha256").update(data).digest("hex");
}
export async function readDoc(path: string): Promise<Doc> {
  const info = await stat(path);
  if (!info.isFile() || info.size > 16 * 1024 * 1024)
    throw Error("Se admiten archivos de texto de hasta 16 MiB.");
  const bytes = await readFile(path);
  const text = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  if (text.includes("\0"))
    throw Error("Archivo binario o codificación incompatible.");
  return {
    ...createDoc(),
    path,
    name: basename(path),
    base: hash(bytes),
    text: text.replace(/\r\n?/g, "\n"),
    bom: bytes.subarray(0, 3).equals(Buffer.from([239, 187, 191])),
    eol: text.match(/\r\n?|\n/)?.[0] ?? "\r\n",
  };
}
export async function fingerprint(path: string) {
  try {
    const info = await lstat(path);
    if (
      !info.isFile() ||
      info.isSymbolicLink() ||
      info.nlink > 1 ||
      info.size > 16 * 1024 * 1024
    )
      throw Error("Destino incompatible. Guarda una copia.");
    return hash(await readFile(path));
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return undefined;
    throw error;
  }
}
export async function writeDoc(doc: Doc, path: string, expected?: string) {
  const bytes = Buffer.from(
    (doc.bom ? "\uFEFF" : "") + doc.text.replaceAll("\n", doc.eol),
  );
  if (bytes.length > 16 * 1024 * 1024)
    throw Error("El archivo supera los 16 MiB.");
  const temp = join(dirname(path), "." + crypto.randomUUID() + ".tmp");
  const handle = await open(temp, "wx");
  try {
    try {
      await handle.writeFile(bytes);
      await handle.sync();
    } finally {
      await handle.close();
    }
    if ((await fingerprint(path)) !== expected)
      throw Error(
        "El archivo ha cambiado en disco. Usa Guardar como para conservar ambas versiones.",
      );
    await rename(temp, path);
    return {
      ...doc,
      path,
      name: basename(path),
      base: hash(bytes),
      dirty: false,
    };
  } finally {
    await unlink(temp).catch(() => {});
  }
}
