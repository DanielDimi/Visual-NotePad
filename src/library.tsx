import { useEffect, useState } from "react";
import {
  BookOpen,
  FolderCog,
  FilePlus2,
  FolderPlus,
  Folder,
  FileText,
  Ellipsis,
  RefreshCw,
} from "lucide-react";
import type { LibraryItem, LibraryRequest } from "../desktop-src/model";
type Props = {
  root?: string;
  run: (request: LibraryRequest) => Promise<boolean>;
};
export function Library({ root, run }: Props) {
  const [items, setItems] = useState<LibraryItem[]>([]);
  const [folders, setFolders] = useState<LibraryItem[]>([]);
  const [error, warn] = useState("");
  const [search, query] = useState("");
  const [revision, refresh] = useState(0);
  const [selected, select] = useState<LibraryItem>();
  const [form, edit] = useState<"note" | "folder" | "move">();
  const [collapsed, toggle] = useState(false);
  useEffect(() => {
    if (!root) return;
    let live = true;
    const timer = setTimeout(
      async () => {
        const result = await window.notes.library({ action: "list", search });
        if (live) {
          setItems(result.items ?? []);
          if (!search)
            setFolders((result.items ?? []).filter((item) => item.folder));
          warn(result.error ?? "");
        }
      },
      search ? 220 : 0,
    );
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [root, search, revision]);
  function reset() {
    edit(undefined);
    select(undefined);
    query("");
    refresh((n) => n + 1);
  }
  async function perform(request: LibraryRequest) {
    if (await run(request)) reset();
  }
  const original = selected?.path ?? "";
  const parts = original.split("/");
  const leaf = parts.pop();
  const parent = parts.join("/");
  return (
    <div className="library">
      <h4>
        <button
          title={root || "Biblioteca"}
          aria-expanded={!collapsed}
          onClick={() => toggle(!collapsed)}
        >
          <BookOpen />
          Biblioteca
        </button>
        <i />
        {root && (
          <button title="Actualizar biblioteca" onClick={reset}>
            <RefreshCw />
          </button>
        )}
        <button
          title="Elegir biblioteca"
          onClick={() => perform({ action: "pick" })}
        >
          <FolderCog />
        </button>
      </h4>
      {root && !collapsed && (
        <>
          <div className="search">
            <input
              aria-label="Buscar notas"
              placeholder="Buscar notas"
              value={search}
              onChange={(e) => query(e.target.value)}
            />
            <button
              title="Nueva nota"
              onClick={() => {
                select(undefined);
                edit("note");
              }}
            >
              <FilePlus2 />
            </button>
            <button
              title="Nueva carpeta"
              onClick={() => {
                select(undefined);
                edit("folder");
              }}
            >
              <FolderPlus />
            </button>
          </div>
          {error && <small>{error}</small>}
          {search && !items.length && !error && (
            <small>Sin coincidencias</small>
          )}
          {form && (
            <form
              key={form + original}
              onSubmit={(e) => {
                e.preventDefault();
                const data = new FormData(e.currentTarget);
                const name = String(data.get("name")).trim();
                const dest = [data.get("folder"), name]
                  .filter(Boolean)
                  .join("/");
                void perform({
                  action: form,
                  path: form === "move" ? original : dest,
                  destination: dest,
                });
              }}
            >
              <input
                autoFocus
                aria-label="Nombre"
                placeholder={form === "folder" ? "Carpeta" : "Nota.md"}
                defaultValue={form === "move" ? leaf : ""}
                name="name"
                required
                pattern="[^/]+"
              />
              <select
                name="folder"
                aria-label="Carpeta de destino"
                defaultValue={parent}
              >
                <option value="">Biblioteca</option>
                {folders
                  .filter(
                    (i) =>
                      i.path !== original && !i.path.startsWith(original + "/"),
                  )
                  .map((i) => (
                    <option key={i.path}>{i.path}</option>
                  ))}
              </select>
              <div>
                <button>Aceptar</button>
                <button type="button" onClick={reset}>
                  Cancelar
                </button>
              </div>
            </form>
          )}
          {items.map((item) => (
            <div key={item.path}>
              <div
                className="noteRow"
                style={{
                  paddingLeft: search
                    ? 0
                    : Math.min(45, (item.path.split("/").length - 1) * 10),
                }}
              >
                <button
                  title={item.path}
                  onClick={() =>
                    item.folder
                      ? select(item)
                      : run({ action: "open", path: item.path })
                  }
                >
                  {item.folder ? <Folder /> : <FileText className="md" />}
                  <span>{search ? item.path : item.path.split("/").pop()}</span>
                </button>
                <button
                  title={"Gestionar " + item.path}
                  onClick={() => {
                    edit(undefined);
                    select(original === item.path ? undefined : item);
                  }}
                >
                  <Ellipsis />
                </button>
              </div>
              {original === item.path && !form && (
                <div className="noteActions">
                  <button
                    onClick={() => {
                      query("");
                      edit("move");
                    }}
                  >
                    Renombrar / mover
                  </button>
                  <button
                    onClick={() =>
                      perform({ action: "delete", path: original })
                    }
                  >
                    Eliminar
                  </button>
                </div>
              )}
            </div>
          ))}
        </>
      )}
    </div>
  );
}
