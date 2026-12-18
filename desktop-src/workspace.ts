import { validatePreferences, type Preferences } from "./themes";
import type { Session } from "./model";
export type Mode = "code" | "visual" | "split";
export type Zone = "left" | "right" | "top" | "bottom" | "center";
export function zone(x: number, y: number): Zone {
  const horizontal = Math.min(x, 1 - x),
    vertical = Math.min(y, 1 - y);
  if (Math.min(horizontal, vertical) > 0.24) return "center";
  if (horizontal <= vertical) return x < 0.5 ? "left" : "right";
  return y < 0.5 ? "top" : "bottom";
}
export function dock(
  ws: Workspace,
  id: string,
  target: string,
  side: Zone,
  before?: string,
) {
  const next = structuredClone(ws);
  const all = groups(next.root);
  const source = all.find((g) => g.tabs.includes(id));
  const dest = all.find((g) => g.id === target);
  if (!dest || before === id) return ws;
  if (source) {
    source.tabs = source.tabs.filter((t) => t !== id);
    if (source.selected === id) source.selected = source.tabs[0] ?? "";
    if (source !== dest && !source.tabs.length)
      next.root = remove(next.root, source.id);
  }
  let result = dest;
  if (side !== "center" && dest.tabs.length) {
    result = group();
    const first = side === "left" || side === "top";
    next.root = replace(next.root, target, {
      id: crypto.randomUUID(),
      axis: side === "left" || side === "right" ? "row" : "column",
      ratio: 0.5,
      a: first ? result : dest,
      b: first ? dest : result,
    });
  }
  if (source) result.mode = source.mode ?? "code";
  result.tabs.splice(
    before ? result.tabs.indexOf(before) : result.tabs.length,
    0,
    id,
  );
  result.selected = id;
  next.focus = result.id;
  return next;
}
export type Group = {
  id: string;
  tabs: string[];
  selected: string;
  mode?: Mode;
};
export type Split = {
  id: string;
  axis: "row" | "column";
  ratio: number;
  a: Panel;
  b: Panel;
};
export type Panel = Group | Split;
export type Workspace = Preferences & {
  root: Panel;
  focus: string;
  width: number;
  hidden: boolean;
};
export function groups(panel: Panel): Group[] {
  return "tabs" in panel ? [panel] : [...groups(panel.a), ...groups(panel.b)];
}
export function group(): Group {
  return { id: crypto.randomUUID(), tabs: [], selected: "" };
}
export function replace(panel: Panel, id: string, next: Panel): Panel {
  if (panel.id === id) return next;
  if ("tabs" in panel) return panel;
  return {
    ...panel,
    a: replace(panel.a, id, next),
    b: replace(panel.b, id, next),
  };
}
export function remove(panel: Panel, id: string): Panel {
  if ("tabs" in panel) return panel;
  if (panel.a.id === id) return panel.b;
  if (panel.b.id === id) return panel.a;
  return { ...panel, a: remove(panel.a, id), b: remove(panel.b, id) };
}
export function restore(session: Session, candidate?: Workspace): Workspace {
  const fallback = group();
  const ws = candidate ?? {
    root: fallback,
    focus: fallback.id,
    width: 224,
    hidden: false,
    dark: true,
  };
  const remaining = new Set(
    session.docs.filter((d) => !d.closed).map((d) => d.id),
  );
  const all = groups(ws.root);
  for (const g of all) {
    g.tabs = g.tabs.filter((id) => remaining.delete(id));
    if (!g.tabs.includes(g.selected)) g.selected = g.tabs[0] ?? "";
  }
  const active = all.find((g) => g.id === ws.focus) ?? all[0];
  active.tabs.push(...remaining);
  active.selected ||= active.tabs[0] ?? "";
  const occupied = all.filter((g) => g.tabs.length);
  if (!occupied.length) ws.root = active;
  else for (const g of all) if (!g.tabs.length) ws.root = remove(ws.root, g.id);
  ws.focus = active.tabs.length ? active.id : (occupied[0] ?? active).id;
  if (session.active) {
    const owner = all.find((g) => g.tabs.includes(session.active));
    if (owner) {
      ws.focus = owner.id;
      owner.selected = session.active;
    }
  }
  return ws;
}
export function validate(ws: Workspace) {
  const ids = new Set<string>();
  function check(p: Panel, depth: number) {
    if (depth > 32 || typeof p.id !== "string" || ids.has(p.id))
      throw Error("Panel inválido");
    ids.add(p.id);
    if ("tabs" in p) {
      if (p.mode !== undefined && !["code", "visual", "split"].includes(p.mode))
        throw Error("Modo inválido");
      if (!Array.isArray(p.tabs) || typeof p.selected !== "string")
        throw Error("Grupo inválido");
    } else {
      if (
        !["row", "column"].includes(p.axis) ||
        !Number.isFinite(p.ratio) ||
        p.ratio < 0.05 ||
        p.ratio > 0.95
      )
        throw Error("División inválida");
      check(p.a, depth + 1);
      check(p.b, depth + 1);
    }
  }
  check(ws.root, 0);
  validatePreferences(ws);
  if (
    !groups(ws.root).some((g) => g.id === ws.focus) ||
    !Number.isFinite(ws.width) ||
    ws.width < 140 ||
    ws.width > 640 ||
    typeof ws.dark !== "boolean" ||
    typeof ws.hidden !== "boolean"
  )
    throw Error("Distribución inválida");
}
