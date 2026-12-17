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
