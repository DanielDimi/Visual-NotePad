const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs/promises");
const path = require("node:path");
const os = require("node:os");
const {
  createItem,
  moveItem,
  libraryItems,
  resolveItem,
} = require("../desktop/library");
const { Store, readDoc, writeDoc } = require("../desktop/storage");
const { createDoc } = require("../desktop/model");
async function temp(t) {
  const root = await fs.realpath(
    await fs.mkdtemp(path.join(os.tmpdir(), "vnp-library-")),
  );
  t.after(() => fs.rm(root, { recursive: true, force: true }));
  return root;
}
test("migrate JSON, write only changed text and recover from transaction failure", async (t) => {
  const db = new Store(path.join(await temp(t), "session.sqlite"));
  try {
    const state = { docs: [createDoc(), createDoc()], active: "" };
    db.db.prepare("insert into session values(1,?)").run(JSON.stringify(state));
    db.persist(db.load());
    assert.deepEqual(db.load(), state);
    db.db.exec(
      "CREATE TRIGGER blocked BEFORE INSERT ON buffers BEGIN SELECT RAISE(ABORT,'disk full'); END;",
    );
    state.active = state.docs[1].id;
    db.persist(state);
    state.docs[0].text = "edit";
    assert.throws(() => db.persist(state), /disk full/);
    assert.equal(db.load().docs[0].text, "");
    db.db.exec("DROP TRIGGER blocked");
    db.persist(state);
    assert.deepEqual(db.load(), state);
  } finally {
    db.db.close();
  }
});
test("move folders and search open drafts without escaping library", async (t) => {
  const root = await temp(t);
  await createItem(root, "Curso", true);
  const file = await createItem(root, "Curso/Inicio", false);
  const doc = await readDoc(file);
  doc.text = "árbol";
  doc.dirty = true;
  const session = { libraryRoot: root, docs: [doc] };
  await moveItem(session, "Curso", "DAW");
  assert.equal(doc.path, path.join(root, "DAW", "Inicio.md"));
  assert.equal((await libraryItems(session, "ÁRBOL"))[0].path, "DAW/Inicio.md");
  assert.equal((await libraryItems(session, "inicio")).length, 1);
  await assert.rejects(createItem(root, "DAW/Inicio.md", false));
  await assert.rejects(createItem(root, "../escape", false));
  await assert.rejects(resolveItem(root, "../escape.md"));
  await assert.rejects(moveItem(session, "DAW", "DAW/sub"));
  await fs.writeFile(path.join(root, "DAW", "other.txt"), "keep");
  await assert.rejects(libraryItems(session, "", true, path.join(root, "DAW")));
});
test("failed replacement leaves recoverable draft", async (t) => {
  const root = await temp(t);
  const file = await createItem(root, "A", false);
  const doc = await readDoc(file);
  doc.text = "recover";
  doc.dirty = true;
  const store = new Store(path.join(root, "state.db"));
  store.persist({ active: doc.id, docs: [doc] });
  await fs.unlink(file);
  await assert.rejects(writeDoc(doc, file, doc.base));
  assert.equal(store.load().docs[0].text, "recover");
  store.db.close();
});
