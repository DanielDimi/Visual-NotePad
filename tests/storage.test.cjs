const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs/promises");
const { join } = require("node:path");
const { tmpdir } = require("node:os");
const { Store, readDoc, writeDoc } = require("../desktop/storage");
const { createDoc } = require("../desktop/model");
async function temp(t) {
  const dir = await fs.mkdtemp(join(tmpdir(), "vnp-"));
  t.after(() => fs.rm(dir, { recursive: true, force: true }));
  return join(dir, "file.php");
}
test("PHP UTF-8 BOM CRLF", async (t) => {
  const path = await temp(t);
  await fs.writeFile(path, "\ufeff<?php\r\n");
  const doc = await readDoc(path);
  doc.text += "// ñ";
  await writeDoc(doc, path, doc.base);
  assert.equal(await fs.readFile(path, "utf8"), "\ufeff<?php\r\n// ñ");
});
test("conflict preserves disk and removes temporary", async (t) => {
  const path = await temp(t);
  await fs.writeFile(path, "a");
  const doc = await readDoc(path);
  await fs.writeFile(path, "b");
  await assert.rejects(writeDoc(doc, path, doc.base), /cambiado/);
  assert.equal(await fs.readFile(path, "utf8"), "b");
  assert.deepEqual(await fs.readdir(join(path, "..")), ["file.php"]);
});
test("draft survives restart independently of original", async (t) => {
  const path = await temp(t);
  await fs.writeFile(path, "original");
  const session = { docs: [createDoc(), await readDoc(path)], active: "" };
  session.active = session.docs[1].id;
  session.docs.forEach((doc) => {
    doc.text = "draft";
    doc.dirty = true;
  });
  const store = new Store(path + ".db");
  store.persist(session);
  store.db.close();
  const reopened = new Store(path + ".db");
  assert.deepEqual(reopened.load(), session);
  reopened.db.close();
  assert.equal(await fs.readFile(path, "utf8"), "original");
});
test("reject binary and invalid UTF-8", async (t) => {
  const path = await temp(t);
  for (const byte of [0, 255]) {
    await fs.writeFile(path, Buffer.from([byte]));
    await assert.rejects(readDoc(path));
  }
});
const { localImage } = require("../desktop/images");
test("Markdown exposes only local raster images inside the document directory", async (t) => {
  const path = await temp(t);
  await fs.writeFile(join(path, "..", "sample.png"), "sample");
  assert.match(
    await localImage(path, "./sample.png"),
    /^data:image\/png;base64,/,
  );
  for (const url of [
    "https://example.com/a.png",
    "file:///a.png",
    "%2e%2e/sample.png",
    "../sample.png",
    "a.svg",
    "//host/a.png",
    "a.png:stream",
    "C:\\sample.png",
  ]) {
    assert.equal(await localImage(path, url), "");
  }
});
