export type Doc = {
  id: string;
  name: string;
  path?: string;
  base?: string;
  text: string;
  bom: boolean;
  eol: string;
  dirty: boolean;
  closed?: boolean;
};
import type { Workspace } from "./workspace";
export type Session = { docs: Doc[]; active: string; workspace?: Workspace };
export function createDoc(): Doc {
  return {
    id: crypto.randomUUID(),
    name: "Sin título",
    text: "",
    bom: false,
    eol: "\r\n",
    dirty: false,
  };
}
export type Entry = { name: string; id: string; folder: boolean };
export type Command =
  | "open"
  | "folder"
  | "list"
  | "file"
  | "save"
  | "saveAs"
  | "close"
  | "new"
  | "restore"
  | "activate"
  | "session"
  | "edit";
export type Reply = {
  session?: Session;
  entries?: Entry[];
  error?: string;
  folder?: string;
};
export type Edit = { from: number; to: number; insert: string };
export interface Bridge {
  copy: (text: string) => Promise<void>;
  image: (id: string, path: string) => Promise<string>;
  layout: (workspace: Workspace) => Promise<string>;
  run: (command: Command, id?: string, changes?: Edit[]) => Promise<Reply>;
  status: (fn: (message: string) => void) => void;
}
