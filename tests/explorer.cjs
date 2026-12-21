const { _electron } = require("playwright-core");
const fs = require("node:fs/promises"),
  os = require("node:os"),
  path = require("node:path"),
  assert = require("node:assert/strict");
async function run() {
  const dir = await fs.realpath(
    await fs.mkdtemp(path.join(os.tmpdir(), "vnp-explorer-")),
  );
  const a = path.join(dir, "Origen"),
    b = path.join(dir, "Destino"),
    file = path.join(a, "nota.md");
  let app, p;
  const errors = [];
  const dev = process.argv.includes("--dev");
  async function start() {
    app = await _electron.launch({
      executablePath: dev
        ? require("electron")
        : path.resolve(
            "release",
            require("../package.json").version,
            "win-unpacked",
            "Visual NotePad.exe",
          ),
      args: [
        "--user-data-dir=" + path.join(dir, "profile"),
        ...(dev ? ["."] : []),
      ],
    });
    p = await app.firstWindow();
    p.setDefaultTimeout(5000);
    p.on("pageerror", (e) => errors.push(e.message));
    await p.locator("header").waitFor();
    assert.equal(
      await app.evaluate(({ app }) => app.getVersion()),
      require("../package.json").version,
    );
    await app.evaluate(({ shell }, dir) => {
      let i = 0;
      shell.trashItem = async (item) => {
        if (!item.startsWith(dir + "\\")) throw Error("Fuera de la prueba");
        await process
          .getBuiltinModule("fs/promises")
          .rename(item, dir + "\\trash" + i++);
      };
    }, dir);
  }
  const choose = (folder) =>
    app.evaluate(({ dialog }, folder) => {
      dialog.showOpenDialog = async () => ({ filePaths: [folder] });
    }, folder);
  const answer = (response) =>
    app.evaluate(({ dialog }, response) => {
      dialog.showMessageBox = async () => ({ response });
    }, response);
  const row = (name) =>
    p.locator(".tree").getByText(name, { exact: true }).first();
  const button = (name) => row(name).locator("..");
  const action = async (name, label) => {
    await row(name).click({ button: "right" });
    await p.locator(".treeMenu").getByText(label, { exact: false }).click();
    await idle();
  };
  async function idle() {
    await p.waitForFunction(() => !document.querySelector("#root").inert);
    const error = await p.locator(".error").allTextContents();
    assert.deepEqual(error, []);
  }
  const key = async (name, k) => {
    await button(name).press(k);
    await idle();
  };
  const rename = async (before, after) => {
    await key(before, "F2");
    const input = p.getByLabel("Nuevo nombre");
    await input.fill(after);
    await input.press("Enter");
    await row(after).waitFor();
  };
  try {
    await fs.mkdir(a);
    await fs.mkdir(b);
    const source =
      "[Índice](#secci%C3%B3n-1)\n\n" +
      "párrafo\n\n".repeat(60) +
      "## Sección\n\n" +
      "línea\n\n".repeat(30) +
      "## **Sección**\n\n" +
      "fin\n\n".repeat(60);
    await fs.writeFile(file, source);
    await fs.writeFile(path.join(a, "texto.txt"), "uno");
    await start();
    for (const folder of [a, b]) {
      await choose(folder);
      await p.keyboard.press("Control+Shift+o");
      await row(path.basename(folder)).waitFor();
    }
    for (const label of ["View", "Themes", "Nord"])
      await p.getByText(label, { exact: true }).click();
    await app.close();
    await start();
    await row("nota.md").waitFor();
    await row("Destino").waitFor();
    assert.equal(
      await p.evaluate(
        async () => (await window.notes.run("session")).session.workspace.theme,
      ),
      "Nord",
    );
    await row("nota.md").click();
    await p.getByText("Visual", { exact: true }).click();
    await p.locator(".prose").getByRole("link").click();
    assert.ok(await p.locator(".prose").evaluate((el) => el.scrollTop > 100));
    await p.getByText("Dividido").click();
    const prose = p.locator(".prose");
    await prose.getByRole("link").click();
    assert.ok(
      await prose.evaluate(
        (el) =>
          Math.abs(
            el.querySelectorAll("h2")[1].getBoundingClientRect().top -
              el.getBoundingClientRect().top,
          ) < 3,
      ),
    );
    for (const width of [720, 1140, 1280]) {
      await app.evaluate(
        ({ BrowserWindow }, width) =>
          BrowserWindow.getAllWindows()[0].setSize(
            width,
            width === 720 ? 460 : 720,
          ),
        width,
      );
      const handle = p.locator(".surfaces .handle");
      for (const direction of [1, -1]) {
        const box = await handle.boundingBox();
        await p.mouse.move(box.x + 2, box.y + 30);
        await p.mouse.down();
        await p.mouse.move(direction > 0 ? width - 5 : 5, box.y + 30, {
          steps: 4,
        });
        await p.mouse.up();
        const editor = (await p.locator(".editor").boundingBox()).width,
          preview = (await prose.boundingBox()).width;
        assert.ok(
          editor >= 159 && preview >= 159 && (editor - preview) * direction > 0,
          [width, editor, preview].join(","),
        );
      }
    }
    await rename("texto.txt", "otro.txt");
    await action("otro.txt", "Copiar");
    await action("Destino", "Pegar");
    const other = path.join(b, "otro.txt");
    assert.equal(await fs.readFile(other, "utf8"), "uno");
    await fs.writeFile(other, "dos");
    await answer(0);
    await key("Destino", "Control+v");
    assert.equal(await fs.readFile(other, "utf8"), "dos");
    await answer(1);
    await key("Destino", "Control+v");
    assert.equal(await fs.readFile(other, "utf8"), "uno");
    await answer(0);
    await key("otro.txt", "Delete");
    await fs.access(path.join(a, "otro.txt"));
    await answer(1);
    await action("otro.txt", "Eliminar");
    await assert.rejects(fs.access(path.join(a, "otro.txt")));
    await key("nota.md", "Control+x");
    await key("Destino", "Control+v");
    await fs.access(path.join(b, "nota.md"));
    await assert.rejects(fs.access(file));
    await choose(a);
    await action("nota.md", "Mover");
    await fs.access(file);
    await rename("Origen", "Nueva");
    await key("Nueva", "Control+c");
    await key("Destino", "Control+v");
    assert.equal(
      await fs.readFile(path.join(b, "Nueva", "nota.md"), "utf8"),
      source,
    );
    await choose(b);
    await action("Nueva", "Mover");
    await fs.access(path.join(b, "Nueva", "nota.md"));
    await action("Nueva", "Eliminar");
    await assert.rejects(fs.access(path.join(b, "Nueva")));
    assert.ok(
      await p.evaluate(async () => {
        const d = (await window.notes.run("session")).session.docs[0];
        return d.dirty && !d.path;
      }),
    );
    await fs.mkdir(a);
    await choose(a);
    await p.keyboard.press("Control+Shift+o");
    await row("Origen").waitFor();
    await key("Origen", "Control+x");
    await key("Destino", "Control+v");
    await fs.access(path.join(b, "Origen"));
    await assert.rejects(fs.access(a));
    await action("Destino", "Quitar del explorador");
    await fs.access(other);
    assert.deepEqual(errors, []);
    console.log("PASS explorer, restart, Markdown links and resizing");
  } finally {
    await app?.close().catch(() => {});
    await fs.rm(dir, { recursive: true, force: true, maxRetries: 4 });
  }
}
run().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
