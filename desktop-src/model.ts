import type { Theme } from "./themes";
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
  library?: boolean;
  issue?: string;
  revision?: number;
};
import type { Workspace } from "./workspace";
export type Session = {
  docs: Doc[];
  active: string;
  workspace?: Workspace;
  libraryRoot?: string;
  folders?: string[];
  recent?: string[];
};
export type LibraryRequest = {
  action: "pick" | "list" | "note" | "folder" | "move" | "delete" | "open";
  path?: string;
  destination?: string;
  search?: string;
};
export type LibraryItem = { path: string; folder: boolean };
export type FileState = {
  id: string;
  dirty: boolean;
  issue?: string;
  revision?: number;
};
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
export type ExplorerRequest = { id: string } & (
  | { action: "remove" | "delete" | "move" }
  | { action: "rename"; name: string }
  | { action: "paste"; destination: string; cut: boolean }
);
export type Entry = {
  root?: string;
  name: string;
  id: string;
  folder: boolean;
};
export type Command =
  | "recent"
  | "saveAll"
  | "exit"
  | "github"
  | "zoomIn"
  | "zoomOut"
  | "resetZoom"
  | "fullscreen"
  | "paste"
  | "about"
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
  items?: LibraryItem[];
  session?: Session;
  entries?: Entry[];
  error?: string;
  changed?: boolean;
};
export type Edit = { from: number; to: number; insert: string };
export interface Bridge {
  explorer: (request: ExplorerRequest) => Promise<Reply>;
  theme: (
    action: "preview" | "import" | "export",
    theme?: Theme,
  ) => Promise<{ theme?: Theme; error?: string; done?: boolean }>;
  library: (request: LibraryRequest) => Promise<Reply>;
  fileState: (fn: (state: FileState) => void) => void;
  copy: (text: string) => Promise<void>;
  image: (id: string, path: string) => Promise<string>;
  layout: (workspace: Workspace) => Promise<string>;
  run: (command: Command, id?: string, changes?: Edit[]) => Promise<Reply>;
  status: (fn: (message: string) => void) => void;
}
