import { contextBridge, ipcRenderer } from "electron";
import type { Bridge } from "./model";
const api: Bridge = {
  layout: (workspace) => ipcRenderer.invoke("layout", workspace),
  run: (cmd, id, text) => ipcRenderer.invoke("command", cmd, id, text),
  status: (fn) => {
    ipcRenderer.on("status", (_, msg) => fn(msg));
  },
};
contextBridge.exposeInMainWorld("notes", api);
