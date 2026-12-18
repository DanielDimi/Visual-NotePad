const { _electron } = require("playwright-core");
const fs = require("node:fs/promises");
const path = require("node:path");
const os = require("node:os");
const assert = require("node:assert/strict");
const dev = process.argv.includes("--dev");
async function run() {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), "vnp-test-"));
  const root = path.join(dir, "Notas");
  await fs.mkdir(root);
  let app, page;
  async function start() {
    app = await _electron.launch({
      executablePath: dev
        ? require("electron")
        : path.resolve(
            "release/" +
              require("../package.json").version +
              "/win-unpacked/Visual NotePad.exe",
          ),
      args: [
        "--user-data-dir=" + path.join(dir, "profile"),
        ...(dev ? ["."] : []),
      ],
    });
    page = await app.firstWindow();
    page.setDefaultTimeout(7000);
    await page.context().setOffline(true);
    await page.locator("header").waitFor();
    await app.evaluate(({ dialog, shell }, root) => {
      dialog.showOpenDialog = async () => ({ filePaths: [root] });
      dialog.showMessageBox = async () => ({ response: 0 });
      shell.trashItem = async (file) => {
        if (file !== root + "\\DAW\\Web.md")
          throw Error("unexpected trash item");
        await process
          .getBuiltinModule("fs/promises")
          .rename(file, root + "\\trashed");
      };
    }, root);
  }
  const title = (name) => page.getByTitle(name, { exact: true });
  async function submit(name) {
    await page.getByLabel("Nombre", { exact: true }).fill(name);
    await page.getByText("Aceptar", { exact: true }).click();
  }
  try {
    await start();
    await title("Elegir biblioteca").click();
    await page.locator(".library button[aria-expanded]").click();
    await page.keyboard.press("Control+Shift+f");
    await page.locator(".library input:focus").waitFor();
    await title("Nueva carpeta").click();
    await submit("DAW");
    await title("DAW").waitFor();
    await title("Nueva nota").click();
    await submit("HTML");
    await page.locator(".cm-content").waitFor();
    await page.keyboard.insertText("# Elementos");
    await page.getByText(/Guardado/).waitFor();
    assert.equal(
      await fs.readFile(path.join(root, "HTML.md"), "utf8"),
      "# Elementos",
    );
    await page.getByLabel("Buscar notas").fill("elementos");
    await title("DAW").waitFor({ state: "detached" });
    await title("Gestionar HTML.md").waitFor();
    await page.getByLabel("Buscar notas").fill("");
    await title("Gestionar HTML.md").click();
    await page.getByText("Renombrar / mover").click();
    await page.getByLabel("Carpeta de destino").selectOption("DAW");
    await submit("Web");
    const note = path.join(root, "DAW", "Web.md");
    await title("Gestionar DAW/Web.md").waitFor();
    assert.equal(await fs.readFile(note, "utf8"), "# Elementos");
    await fs.writeFile(note, "external");
    await page.locator(".cm-content").click();
    await page.keyboard.press("Control+End");
    await page.keyboard.insertText(" draft");
    await page
      .locator("footer")
      .getByText(/cambiado en disco/)
      .waitFor();
    assert.equal(await fs.readFile(note, "utf8"), "external");
    const closed = require("node:events").once(app.process(), "exit");
    require("node:child_process").execFileSync("taskkill", [
      "/F",
      "/T",
      "/PID",
      String(app.process().pid),
    ]);
    await closed;
    await require("node:timers/promises").setTimeout(2000);
    await start();
    await page.locator(".cm-content").getByText(/draft/).waitFor();
    assert.equal(await fs.readFile(note, "utf8"), "external");
    await app.evaluate(({ dialog }, dir) => {
      dialog.showSaveDialog = async () => ({ filePath: dir + "\\copy.md" });
    }, dir);
    await page.keyboard.press("Control+Shift+s");
    await page.locator("nav").getByText("copy.md").waitFor();
    assert.equal(
      await fs.readFile(path.join(dir, "copy.md"), "utf8"),
      "# Elementos draft",
    );
    async function trash() {
      await title("Gestionar DAW/Web.md").click();
      await page.getByText("Eliminar", { exact: true }).click();
      await page
        .getByText("Eliminar", { exact: true })
        .waitFor({ state: "detached" });
    }
    await trash();
    assert.equal(await fs.readFile(note, "utf8"), "external");
    await app.evaluate(({ dialog }, note) => {
      dialog.showMessageBox = async () => {
        await process
          .getBuiltinModule("fs/promises")
          .writeFile(note, "changed while confirming");
        return { response: 1 };
      };
    }, note);
    const conflict = await page.evaluate(() =>
      window.notes.library({ action: "delete", path: "DAW/Web.md" }),
    );
    assert.match(conflict.error, /contenido ha cambiado/);
    assert.equal(await fs.readFile(note, "utf8"), "changed while confirming");
    await app.evaluate(({ dialog }) => {
      dialog.showMessageBox = async () => ({ response: 1 });
    });
    await trash();
    await title("Gestionar DAW/Web.md").waitFor({ state: "detached" });
    assert.equal(
      await fs.readFile(path.join(root, "trashed"), "utf8"),
      "changed while confirming",
    );
    const second = path.join(dir, "Otra");
    await fs.mkdir(second);
    await fs.writeFile(path.join(second, "Segunda.md"), "segunda");
    await app.evaluate(({ dialog }, folder) => {
      dialog.showOpenDialog = async () => ({ filePaths: [folder] });
    }, second);
    await title("Elegir biblioteca").click();
    await title("Gestionar Segunda.md").waitFor();
    assert.equal(await title("DAW").count(), 0);
    console.log("PASS library");
  } finally {
    await app?.close().catch(() => {});
    await fs.rm(dir, { recursive: true, force: true, maxRetries: 4 });
  }
}
run().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
