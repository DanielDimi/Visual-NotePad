import { dirname, join, extname } from "node:path";
import { lstat, readFile, realpath } from "node:fs/promises";
const formats = new Map([
  [".png", "png"],
  [".jpg", "jpeg"],
  [".jpeg", "jpeg"],
  [".webp", "webp"],
  [".gif", "gif"],
]);
export async function localImage(file: string, url: string) {
  const parts = decodeURIComponent(url).split("/");
  if (
    parts.some(
      (part) =>
        !part ||
        part === ".." ||
        (/[\\:\x00-\x1f]|[. ]$/.test(part) && part !== ".") ||
        /^(con|prn|aux|nul|com\d|lpt\d)(\.|$)/i.test(part),
    )
  )
    return "";
  let path = await realpath(dirname(file));
  const format = formats.get(extname(url).toLowerCase());
  if (!format) return "";
  for (const part of parts) {
    path = join(path, part);
    if ((await lstat(path)).isSymbolicLink()) return "";
  }
  const info = await lstat(path);
  if (
    !info.isFile() ||
    info.nlink !== 1 ||
    info.size > 5 * 1024 * 1024 ||
    (await realpath(path)) !== path
  )
    return "";
  return "data:image/" + format + ";base64," + (await readFile(path, "base64"));
}
