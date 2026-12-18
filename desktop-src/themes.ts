export const labels = {
  bg: "Fondo del editor",
  surface: "Paneles",
  ink: "Texto",
  muted: "Texto secundario",
  line: "Bordes",
  hover: "Al pasar el ratón",
  accent: "Acento",
  current: "Línea activa",
  selection: "Selección",
  tab: "Pestaña activa",
  tabs: "Otras pestañas",
  title: "Barra de título",
  warning: "Alertas",
  keyword: "Palabras clave",
  string: "Cadenas",
  constant: "Constantes",
  comment: "Comentarios",
  fn: "Funciones",
};
export type Token = keyof typeof labels;
export const tokens = Object.keys(labels) as Token[];
export type Theme = {
  version: 1;
  name: string;
  base: string;
  colors: Record<Token, string>;
};
function palette(name: string, values: string): Theme {
  const paletteKeys = tokens.filter((k) => k !== "tab" && k !== "tabs");
  const colors = Object.fromEntries(
    values.split(" ").map((v, i) => [paletteKeys[i], "#" + v]),
  ) as Theme["colors"];
  return {
    version: 1,
    name,
    base: name,
    colors: { ...colors, tab: colors.bg, tabs: colors.surface },
  };
}
export const presets = [
  palette(
    "Visual Dark",
    "181e29 202836 dce3ed a5b1c3 323d4d 324155 5cd9c9 222f40 425474 172639 ffb38f ff8eac a5d6ff 91caff 99aabd d2a8ff",
  ),
  palette(
    "Visual Light",
    "ffffff f4f6fa 344255 58677a dce2e9 e6edf4 00766e f2f8f8 beddf8 edf1f6 9b3215 a31545 11623a 0645ab 62727e 7138a1",
  ),
  palette(
    "Midnight",
    "0a1020 101931 d7e3ff 92a4c8 283659 243456 70beff 16243e 294c7c 0e162a ff9688 bd9bff 74e5cb ffa679 8da2c7 7dcfff",
  ),
  palette(
    "Dracula",
    "282a36 21222c f8f8f2 b0b9da 44475a 44475a bd93f9 313443 505675 191a21 ff7979 ff79c6 f1fa8c bd93f9 99a8d7 50fa7b",
  ),
  palette(
    "Nord",
    "2e3440 242933 eceff4 b0bfd3 434c5e 434c5e 88c0d0 373e4c 4c607a 282e39 ef9199 81a1c1 a3be8c b48ead 97acc7 8fbcbb",
  ),
  palette(
    "Monokai",
    "272822 1e1f1c f8f8f2 bbbbad 46483e 414339 a6e22e 32332c 545648 20211c ff9560 ff6188 e6db74 ae81ff aba995 66d9ef",
  ),
];
export type Preferences = { dark: boolean; theme?: string; custom?: Theme[] };
export function dark(t: Theme) {
  return t.base !== "Visual Light";
}
export function available(ws: Preferences) {
  return presets.concat(ws.custom ?? []);
}
export function selected(ws: Preferences) {
  return (
    available(ws).find((t) => t.name === ws.theme) ?? presets[ws.dark ? 0 : 1]
  );
}
export function choose<T extends Preferences>(ws: T, t: Theme): T {
  return { ...ws, dark: dark(t), theme: t.name };
}
export const hex = /^#[0-9a-f]{6}$/i;
function luminance(color: string) {
  const linear = [1, 3, 5].map((i) => {
    const c = parseInt(color.slice(i, i + 2), 16) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * linear[0] + 0.7152 * linear[1] + 0.0722 * linear[2];
}
export function readable({ colors }: Theme) {
  const ink = luminance(colors.ink);
  return [colors.bg, colors.surface, colors.tab, colors.title].every((c) => {
    const bg = luminance(c);
    return (Math.max(ink, bg) + 0.05) / (Math.min(ink, bg) + 0.05) >= 3;
  });
}
export function validateTheme(value: unknown): Theme {
  const t = value as Theme;
  if (
    !t ||
    t.version !== 1 ||
    typeof t.name !== "string" ||
    !t.name ||
    t.name.trim() !== t.name ||
    t.name.length > 48 ||
    /[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/.test(t.name) ||
    !presets.some((p) => p.name === t.base) ||
    Object.keys(t).length !== 4 ||
    !t.colors ||
    typeof t.colors !== "object" ||
    Object.keys(t.colors).length !== tokens.length ||
    !tokens.every(
      (k) => typeof t.colors[k] === "string" && hex.test(t.colors[k]),
    )
  )
    throw Error(
      "Tema inválido. Revisa el nombre, la versión, la paleta y los colores #RRGGBB.",
    );
  if (!readable(t)) throw Error("Falta contraste entre el texto y los fondos.");
  return t;
}
export function validatePreferences(ws: Preferences) {
  if (
    ws.custom !== undefined &&
    (!Array.isArray(ws.custom) || ws.custom.length > 32)
  )
    throw Error("Máximo de 32 temas personalizados.");
  const names = new Set(presets.map((t) => t.name.toLowerCase()));
  for (const t of ws.custom ?? []) {
    const key = validateTheme(t).name.toLowerCase();
    if (names.has(key)) throw Error("El nombre ya existe.");
    names.add(key);
  }
  if (
    ws.theme !== undefined &&
    (selected(ws).name !== ws.theme || dark(selected(ws)) !== ws.dark)
  )
    throw Error("Tema desconocido.");
}
