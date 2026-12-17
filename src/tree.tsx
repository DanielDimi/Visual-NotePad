import React, { useState } from "react";
import { ChevronRight, Folder } from "lucide-react";
import type { Entry } from "../desktop-src/model";
import { FileIcon } from "./panels";
export function Tree({
  entries,
  open,
  warn,
}: {
  entries: Entry[];
  open: (id: string) => void;
  warn: (msg: string) => void;
}) {
  const [expanded, update] = useState<Record<string, Entry[] | undefined>>({});
  return entries.map((e) => (
    <React.Fragment key={e.id}>
      <button
        title={e.name}
        draggable={!e.folder}
        onDragStart={(event) => {
          event.dataTransfer.setData("application/x-vnp-file", e.id);
          event.dataTransfer.effectAllowed = "move";
        }}
        onClick={async () => {
          if (!e.folder) return open(e.id);
          const result = expanded[e.id]
            ? {}
            : await window.notes.run("list", e.id);
          if (result.error) warn(result.error);
          update((prev) => ({ ...prev, [e.id]: result.entries }));
        }}
      >
        {e.folder ? (
          <>
            <ChevronRight
              style={{ transform: expanded[e.id] ? "rotate(90deg)" : "" }}
            />
            <Folder />
          </>
        ) : (
          <FileIcon name={e.name} />
        )}
        <span>{e.name}</span>
      </button>
      {expanded[e.id] && (
        <div className="branch">
          <Tree entries={expanded[e.id]!} open={open} warn={warn} />
        </div>
      )}
    </React.Fragment>
  ));
}
