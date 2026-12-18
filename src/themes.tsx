import { useEffect, useLayoutEffect, useRef, useState } from "react";
import {
  readable,
  available,
  choose,
  selected,
  presets,
  validatePreferences,
  validateTheme,
  tokens,
  labels,
  hex,
  type Theme,
  type Token,
} from "../desktop-src/themes";
import type { Workspace } from "../desktop-src/workspace";
import "./themes.css";
type Props = {
  ws: Workspace;
  preview: (t: Theme) => void;
  close: (next?: Workspace) => void;
};
export default function ThemeEditor({ ws, preview, close }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [origin, select] = useState(selected(ws));
  const [draft, set] = useState(origin);
  const [message, tell] = useState("");
  const [remove, confirm] = useState(false);
  const [busy, wait] = useState(false);
  const custom = ws.custom ?? [];
  const choices = available(ws);
  const owned = custom.some((t) => t.name === origin.name);
  const valid = tokens.every((k) => hex.test(draft.colors[k]));
  const edited = draft !== origin;
  useLayoutEffect(() => {
    const el = dialog.current!;
    el.showModal();
    return () => {
      el.close();
      void window.notes.theme("preview");
    };
  }, []);
  useEffect(() => {
    if (!valid || !readable(draft)) return;
    const sample = { ...draft, name: draft.base };
    preview(sample);
    const id = requestAnimationFrame(
      () => void window.notes.theme("preview", sample),
    );
    return () => cancelAnimationFrame(id);
  }, [draft, valid, preview]);
  function load(t: Theme) {
    select(t);
    set(t);
    tell("");
    confirm(false);
  }
  function copy(t: Theme) {
    let name = t.name.slice(0, 39) + " copia",
      i = 1;
    while (choices.some((p) => p.name.toLowerCase() === name.toLowerCase()))
      name = t.name.slice(0, 39) + " copia " + ++i;
    load({ ...t, name });
  }
  function edit(k: Token, v: string) {
    set({ ...draft, colors: { ...draft.colors, [k]: v } });
    tell("");
  }
  function commit() {
    try {
      const t = validateTheme({ ...draft, name: draft.name.trim() });
      const next = choose(
        {
          ...ws,
          custom: owned
            ? custom.map((c) => (c.name === origin.name ? t : c))
            : [...custom, t],
        },
        t,
      );
      validatePreferences(next);
      close(next);
    } catch (e) {
      tell((e as Error).message);
    }
  }
  async function file(action: "import" | "export") {
    wait(true);
    tell("");
    try {
      const reply = await window.notes.theme(
        action,
        action === "export" ? validateTheme(draft) : undefined,
      );
      if (reply.error) tell(reply.error);
      if (reply.theme) {
        const t = validateTheme(reply.theme);
        if (choices.some((p) => p.name.toLowerCase() === t.name.toLowerCase()))
          copy(t);
        else load(t);
        tell("Importado. Guarda para añadirlo a tus temas.");
      }
      if (reply.done) tell("Tema exportado.");
    } catch (e) {
      tell((e as Error).message);
    } finally {
      wait(false);
    }
  }
  return (
    <dialog
      ref={dialog}
      className="themeEditor"
      aria-labelledby="themeTitle"
      onCancel={(e) => {
        e.preventDefault();
        if (!busy) close();
      }}
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          commit();
        }}
      >
        <div className="themeRow">
          <strong id="themeTitle">Temas avanzados</strong>
          <i />
          <button type="button" disabled={busy} onClick={() => close()}>
            Cancelar
          </button>
          <button
            className="primary"
            disabled={
              !valid || busy || (!owned && !edited && choices.includes(origin))
            }
          >
            Guardar
          </button>
        </div>
        <div className="themeRow">
          <select
            aria-label="Tema de origen"
            value={origin.name}
            onChange={(e) =>
              load(choices.find((t) => t.name === e.target.value)!)
            }
            disabled={busy || edited}
          >
            {!choices.includes(origin) && <option>{origin.name}</option>}
            {choices.map((t) => (
              <option key={t.name}>{t.name}</option>
            ))}
          </select>
          <button
            type="button"
            disabled={busy || !valid}
            onClick={() => copy(draft)}
          >
            {owned ? "Duplicar" : "Crear copia"}
          </button>
          <button
            type="button"
            onClick={() =>
              set({
                ...draft,
                colors: presets.find((t) => t.name === draft.base)!.colors,
              })
            }
          >
            Restablecer
          </button>
        </div>
        <label className="themeRow">
          Nombre
          <input
            maxLength={48}
            required
            placeholder="Nombre del tema"
            value={draft.name}
            onChange={(e) => set({ ...draft, name: e.target.value })}
          />
        </label>
        <small>
          {owned
            ? "Modifica el tema o cambia su nombre."
            : "Para guardar como tema nuevo, elige un nombre único."}
        </small>
        <div className="palette">
          {tokens.map((k) => (
            <div key={k} className="themeRow">
              <label htmlFor={"hex-" + k}>{labels[k]}</label>
              <i />
              <input
                type="color"
                aria-label={"Color " + labels[k]}
                value={
                  hex.test(draft.colors[k]) ? draft.colors[k] : origin.colors[k]
                }
                onChange={(e) => edit(k, e.target.value)}
              />
              <input
                id={"hex-" + k}
                className="hex"
                aria-invalid={!hex.test(draft.colors[k])}
                maxLength={7}
                spellCheck={false}
                value={draft.colors[k]}
                onChange={(e) => edit(k, e.target.value)}
              />
            </div>
          ))}
        </div>
        <div className="sample">
          <span style={{ color: "var(--keyword)" }}>const</span> nota ={" "}
          <span style={{ color: "var(--string)" }}>"Visual NotePad"</span>{" "}
          <span style={{ color: "var(--comment)" }}>// Markdown</span>
        </div>
        <small role="status">
          {valid
            ? readable(draft)
              ? message
              : "El texto necesita más contraste con los fondos."
            : "Usa seis dígitos en formato #RRGGBB."}
        </small>
        <div className="themeRow">
          <button type="button" disabled={busy} onClick={() => file("import")}>
            Importar JSON
          </button>
          <button
            type="button"
            disabled={busy || !valid}
            onClick={() => file("export")}
          >
            Exportar JSON
          </button>
          <i />
          {owned && (
            <button
              type="button"
              disabled={busy}
              className="conflict"
              onClick={() => {
                if (!remove) {
                  confirm(true);
                  return;
                }
                const rest = {
                  ...ws,
                  custom: custom.filter((t) => t.name !== origin.name),
                };
                close(
                  selected(ws).name === origin.name
                    ? choose(rest, presets[0])
                    : rest,
                );
              }}
            >
              {remove ? "Confirmar eliminación" : "Eliminar"}
            </button>
          )}
        </div>
      </form>
    </dialog>
  );
}
