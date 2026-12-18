const { _electron } = require("playwright-core");
const fs = require("node:fs/promises"),
  os = require("node:os"),
  path = require("node:path"),
  assert = require("node:assert/strict");
async function run() {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), "vnp-themes-"));
  const dev = process.argv.includes("--dev");
  const current = dev
    ? require("electron")
    : path.resolve(
        "release",
        require("../package.json").version,
        "win-unpacked",
        "Visual NotePad.exe",
      );
  const file = path.join(dir, "test.json");
  let app, p;
  const errors = [];
  async function start(executablePath = current) {
    app = await _electron.launch({
      executablePath,
      args: [
        "--user-data-dir=" + dir,
        ...(dev && executablePath === current ? ["."] : []),
      ],
    });
    p = await app.firstWindow();
    p.setDefaultTimeout(5000);
    p.on("pageerror", (e) => errors.push(e.message));
    await p.context().setOffline(true);
    await p.locator("header").waitFor();
    await app.evaluate(({ dialog }, file) => {
      dialog.showOpenDialog = async () => ({ filePaths: [file] });
      dialog.showSaveDialog = async () => ({ filePath: file });
    }, file);
  }
  const click = (s) => p.getByText(s, { exact: true }).click();
  const menus = async (name) => {
    await click("View");
    await click("Themes");
    await click(name);
  };
  const advanced = () => menus("Advanced…");
  const label = (s) => p.getByLabel(s, { exact: true });
  const session = () =>
    p.evaluate(async () => (await window.notes.run("session")).session);
  const color = () =>
    p
      .locator(".app")
      .evaluate((el) => getComputedStyle(el).getPropertyValue("--bg").trim());
  try {
    const old = process.argv.slice(2).find((a) => a.endsWith(".exe"));
    if (old) {
      await start(path.resolve(old));
      await p.keyboard.press("Control+n");
      await p.locator(".cm-content").waitFor();
      await p.keyboard.insertText("Migración");
      await p.getByTitle("Tema claro").click();
      await app.close();
    }
    await start();
    if (old) {
      await p.locator(".cm-content").getByText("Migración").waitFor();
      assert.equal(await color(), "#ffffff");
    } else {
      await p.keyboard.press("Control+n");
      await p.locator(".cm-content").waitFor();
    }
    await p.keyboard.press("Control+End");
    await p.keyboard.insertText("\n\n~~~js\nconst x = 1\n~~~");
    await click("Dividido");
    await p.locator("pre span[style]").first().waitFor();
    const backgrounds = new Set();
    for (const name of [
      "Midnight",
      "Dracula",
      "Nord",
      "Monokai",
      "Visual Light",
      "Visual Dark",
    ]) {
      await menus(name);
      backgrounds.add(await color());
      assert.equal((await session()).workspace.theme, name);
    }
    assert.equal(backgrounds.size, 6);
    await advanced();
    await click("Crear copia");
    await label("Nombre").fill("Océano");
    await label("Fondo del editor").fill("#112233");
    await label("Palabras clave").fill("#eeaa22");
    await p.screenshot({ path: "release/themes.png" });
    await p.waitForFunction(
      () =>
        getComputedStyle(document.querySelector(".app"))
          .getPropertyValue("--bg")
          .trim() === "#112233",
    );
    assert.equal(
      await p
        .locator("pre")
        .getByText("const", { exact: true })
        .first()
        .evaluate((el) => getComputedStyle(el).color),
      "rgb(238, 170, 34)",
    );
    await label("Bordes").fill("#0");
    assert.ok(
      await p
        .getByRole("button", { name: "Guardar", exact: true })
        .isDisabled(),
    );
    await label("Bordes").fill("#345678");
    await click("Guardar");
    await p.locator("dialog").waitFor({ state: "detached" });
    await app.close();
    await start();
    await p.locator("pre").waitFor();
    assert.equal(await color(), "#112233");
    await advanced();
    await click("Exportar JSON");
    await p.getByText("Tema exportado.").waitFor();
    const data = JSON.parse(await fs.readFile(file, "utf8"));
    assert.equal(data.name, "Océano");
    await click("Duplicar");
    await label("Nombre").fill("Copia");
    await click("Restablecer");
    await click("Guardar");
    assert.equal(await color(), "#181e29");
    await advanced();
    await label("Nombre").fill("Renombrado");
    await click("Guardar");
    assert.equal((await session()).workspace.theme, "Renombrado");
    await advanced();
    await click("Eliminar");
    await click("Confirmar eliminación");
    assert.equal((await session()).workspace.custom.length, 1);
    await advanced();
    await fs.writeFile(file, "{");
    await click("Importar JSON");
    await p.getByText(/No se pudo procesar/).waitFor();
    await fs.writeFile(file, JSON.stringify({ ...data, name: "Importado" }));
    await click("Importar JSON");
    await p.getByText(/Importado\. Guarda/).waitFor();
    await click("Guardar");
    assert.equal((await session()).workspace.theme, "Importado");
    await advanced();
    await label("Fondo del editor").fill("#123456");
    await p.keyboard.press("Escape");
    assert.equal(await color(), "#112233");
    assert.deepEqual(errors, []);
    console.log(
      "PASS themes, Shiki, JSON, persistence",
      old ? "and migration" : "",
    );
  } catch (e) {
    console.error(
      errors,
      await p
        .locator("dialog")
        .innerText({ timeout: 300 })
        .catch(() => ""),
    );
    throw e;
  } finally {
    await app?.close().catch(() => {});
    await fs.rm(dir, { force: true, recursive: true, maxRetries: 4 });
  }
}
run().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
