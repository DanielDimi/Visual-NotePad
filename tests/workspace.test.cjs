const { test } = require("node:test");
const assert = require("node:assert/strict");
const { restore, validate, group, groups } = require("../desktop/workspace");
const session = {
  docs: [{ id: "a" }, { id: "b" }, { id: "c", closed: true }],
  active: "b",
};
test("migrate original session without reopening archived drafts", () => {
  const ws = restore(session);
  assert.deepEqual(ws.root.tabs, ["a", "b"]);
  assert.equal(ws.root.selected, "b");
  validate(ws);
});
test("reconcile missing and duplicate documents in nested groups", () => {
  const ws = restore(session);
  const a = ws.root,
    b = group();
  b.tabs = ["b", "deleted", "c"];
  a.tabs = ["a"];
  ws.root = { id: "split", a, b, axis: "column", ratio: 0.65 };
  restore(session, ws);
  assert.deepEqual(
    groups(ws.root).map((g) => g.tabs),
    [["a"], ["b"]],
  );
  assert.equal(ws.focus, b.id);
  ws.root.ratio = NaN;
  assert.throws(() => validate(ws));
});
test("dock at edges, break corner ties horizontally and collapse empty groups", () => {
  const { zone, dock } = require("../desktop/workspace");
  assert.deepEqual(
    [
      [0, 0],
      [1, 1],
      [0.3, 0.01],
      [0.4, 0.95],
      [0.5, 0.5],
    ].map((p) => zone(...p)),
    ["left", "right", "top", "bottom", "center"],
  );
  const ws = restore(session);
  ws.root.mode = "visual";
  for (const side of ["left", "right", "top", "bottom"]) {
    const moved = dock(ws, "b", ws.focus, side);
    assert.equal(groups(moved.root).length, 2);
    assert.equal(
      groups(moved.root).find((g) => g.id === moved.focus).mode,
      "visual",
    );
    assert.deepEqual(dock(moved, "b", ws.focus, "center").root.tabs, [
      "a",
      "b",
    ]);
  }
});
test("closing the last tab collapses its group and keeps a final editor", () => {
  const ws = restore(session);
  const pair = require("../desktop/workspace").dock(ws, "b", ws.focus, "right");

  restore({ docs: [session.docs[0]], active: "" }, pair);
  assert.equal(pair.focus, pair.root.id);
  assert.deepEqual(pair.root.tabs, ["a"]);
  assert.deepEqual(restore({ docs: [], active: "" }, pair).root.tabs, []);
});
