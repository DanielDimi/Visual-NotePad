export function Handle({
  vertical,
  resize,
}: {
  vertical: boolean;
  resize: (fraction: number, pixels: number) => void;
}) {
  return (
    <div
      role="separator"
      tabIndex={0}
      aria-label={vertical ? "Ajustar ancho" : "Ajustar altura"}
      onKeyDown={(e) => {
        const keys = vertical
          ? ["ArrowLeft", "ArrowRight"]
          : ["ArrowUp", "ArrowDown"];
        const index = keys.indexOf(e.key);
        if (index < 0) return;
        e.preventDefault();
        const bounds = e.currentTarget.parentElement!.getBoundingClientRect();
        const handle = e.currentTarget.getBoundingClientRect();
        const size = (vertical ? bounds.width : bounds.height) - 4;
        const pixels =
          (vertical ? handle.left - bounds.left : handle.top - bounds.top) +
          (index ? 16 : -16);
        resize(Math.min(0.95, Math.max(0.05, pixels / size)), pixels);
      }}
      aria-orientation={vertical ? "vertical" : "horizontal"}
      className={vertical ? "handle vertical" : "handle horizontal"}
      onPointerDown={(e) => e.currentTarget.setPointerCapture(e.pointerId)}
      onPointerMove={(e) => {
        if (!e.currentTarget.hasPointerCapture(e.pointerId)) return;
        const bounds = e.currentTarget.parentElement!.getBoundingClientRect();
        const pixels = vertical
          ? e.clientX - bounds.left
          : e.clientY - bounds.top;
        resize(
          Math.min(
            0.95,
            Math.max(
              0.05,
              (pixels - 2) / ((vertical ? bounds.width : bounds.height) - 4),
            ),
          ),
          pixels,
        );
      }}
    />
  );
}

export function tracks(ratio: number, first: number, last: number) {
  return `minmax(${first}px, ${ratio}fr) 4px minmax(${last}px, ${1 - ratio}fr)`;
}
