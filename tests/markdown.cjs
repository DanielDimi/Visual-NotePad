const { _electron } = require("playwright-core");
const fs = require("node:fs/promises");
const path = require("node:path");
const os = require("node:os");
const assert = require("node:assert/strict");
const dev = process.argv.includes("--dev");
const executablePath = dev
  ? require("electron")
  : path.resolve(
      "release/" +
        require("../package.json").version +
        "/win-unpacked/Visual NotePad.exe",
    );
async function run() {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), "vnp-markdown-"));
  const file = path.join(dir, "note.md");
  const source = [
    "# Prueba",
    "",
    "Texto inicial",
    "",
    "| A | B |",
    "|---|---|",
    "| a | b |",
    "",
    "- [x] tarea",
    "",
    "> cita",
    "",
    "[referencia][id]",
    "",
    "[id]: ./otra.md",
    "",
    "![imagen](icon.png)",
    "",
    "~~~php title",
    "<?php echo 42;",
    "~~~",
    "",
    "<script>window.injected=true</script>",
    "",
    "![red](https://example.com/image.jpg)",
    "",
  ].join("\r\n");
  await fs.writeFile(file, source);
  await fs.writeFile(
    path.join(dir, "icon.png"),
    Buffer.from(
      "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=",
      "base64",
    ),
  );
  const app = await _electron.launch({
    executablePath,
    args: ["--user-data-dir=" + dir, ...(dev ? ["."] : [])],
    timeout: 20000,
  });
  try {
    const page = await app.firstWindow();
    const errors = [];
    page.on("pageerror", (e) => {
      errors.push(e.message);
      console.error(e.message);
    });
    page.setDefaultTimeout(7500);
    await page.context().setOffline(true);
    await page.locator("header").waitFor();
    assert.equal(await page.locator(".app.dark").count(), 1);
    await app.evaluate(({ clipboard }) => {
      let copy = "";
      clipboard.writeText = (value) => {
        copy = value;
      };
      clipboard.readText = () => copy;
    });
    await app.evaluate(({ dialog }, file) => {
      dialog.showOpenDialog = async () => ({
        canceled: false,
        filePaths: [file],
      });
    }, file);
    await page.keyboard.press("Control+o");
    const mode = (name) =>
      page.locator(".active .modes").getByText(name, { exact: true }).click();
    await mode("Dividido");
    const preview = page.locator(".prose");
    await preview.locator("table").waitFor();
    await preview.locator("pre span[style]").first().waitFor();
    assert.equal(await preview.locator("img").count(), 1);
    assert.equal(await preview.locator("script").count(), 0);
    assert.equal(await page.evaluate(() => window.injected), undefined);
    assert.equal(await preview.locator("blockquote").innerText(), "cita");
    assert.equal(await preview.locator("input").isChecked(), true);
    await preview.getByText("Copiar").click();
    await preview.getByText("Copiado").waitFor();
    assert.equal(
      await app.evaluate(({ clipboard }) => clipboard.readText()),
      "<?php echo 42;",
    );
    await mode("Visual");
    await mode("Código");
    await page.keyboard.press("Control+s");
    await page.getByText("Guardado").waitFor();
    assert.equal(await fs.readFile(file, "utf8"), source);
    await mode("Visual");
    const text = preview.getByText("Texto inicial");
    await text.evaluate((el) => {
      const sel = getSelection();
      sel.setBaseAndExtent(el.firstChild, 0, el.firstChild, 5);
    });
    await text.click({ button: "right", position: { x: 6, y: 6 } });
    await page.getByTitle("Negrita").click();
    await preview.locator("strong").waitFor();
    await preview.locator("h1").click();
    await page.keyboard.press("End");
    await page.keyboard.type(" nueva");
    await preview.getByText("Prueba nueva").waitFor();
    await preview.locator("select").selectOption("javascript");
    await page.keyboard.press("Control+s");
    await page.getByText("Guardado").waitFor();
    const edited = source
      .replace("Prueba", "Prueba nueva")
      .replace("Texto", "**Texto**")
      .replace("~~~php", "~~~javascript");
    assert.equal(await fs.readFile(file, "utf8"), edited);
    await mode("Dividido");
    await page.locator(".cm-content").click();
    await page.keyboard.press("Control+Home");
    await page.keyboard.press("End");
    await page.keyboard.insertText(" final");
    await preview.getByText("Prueba nueva final").waitFor();
    await page.locator(".active").getByTitle("Nuevo documento").click();
    const section = page.locator("section").first();
    await page
      .locator("nav")
      .getByText("Sin título")
      .dragTo(section, {
        targetPosition: { x: (await section.boundingBox()).width - 10, y: 180 },
      });
    await page.locator("section").nth(1).waitFor();
    await mode("Visual");
    await page.locator(".active .prose p").click();
    await page.keyboard.type("Hola");
    await page.locator(".active .prose").getByText("Hola").waitFor();
    const active = page.locator(".active .prose");
    for (const [command, selector] of [
      ["Cursiva", "em"],
      ["Tachado", "del"],
      ...Array.from({ length: 6 }, (_, i) => [
        "Encabezado " + (i + 1),
        "h" + (i + 1),
      ]),
      ["Lista", "ul"],
      ["Lista numerada", "ol"],
      ["Código en línea", "code"],
      ["Enlace", "a"],
    ]) {
      const leaf = active.locator("[data-offset]").first();
      await leaf.evaluate((el) =>
        getSelection().setBaseAndExtent(el.firstChild, 0, el.firstChild, 4),
      );
      await leaf.click({ button: "right", position: { x: 4, y: 6 } });
      if (command.startsWith("Encabezado")) {
        const before = await page.locator(".format").boundingBox();
        await page.getByTitle("Encabezados").click();
        assert.deepEqual(await page.locator(".format").boundingBox(), before);
        const list = await page.locator(".levels").boundingBox();
        assert.ok(
          list.y >= before.y + before.height ||
            list.y + list.height <= before.y,
        );
        await page.getByText(command, { exact: true }).click();
      } else await page.getByTitle(command, { exact: true }).click();
      if (command === "Enlace") {
        await page.getByLabel("Dirección").fill("https://example.com");
        await page.getByText("Aplicar").click();
      }
      await active.locator(selector).waitFor();
      await active.locator("[data-offset]").first().click();
      await page.keyboard.press("Control+z");
      await active.locator("p > span").waitFor();
      assert.equal(await active.innerText(), "Hola");
    }
    assert.equal(await page.locator(".cm-content:visible").count(), 1);
    await active.locator("p > span").click();
    await page.keyboard.press("End");
    await page.keyboard.press("Enter");
    await page.keyboard.type("Otra frase");
    await active.getByText(/Otra frase/).waitFor();
    await page.waitForTimeout(600);
    const state = await page.evaluate(
      async () => (await window.notes.run("session")).session,
    );
    assert.equal(state.workspace.root.a.mode, "split");
    assert.equal(state.workspace.root.b.mode, "visual");
    assert.match(
      state.docs.find((d) => d.id === state.active).text,
      /Hola.*\n+Otra frase/,
    );
    console.log(
      "Markdown private MiB",
      await app.evaluate(
        ({ app }) =>
          app
            .getAppMetrics()
            .reduce((sum, m) => sum + m.memory.privateBytes, 0) / 1024,
      ),
    );
    assert.deepEqual(errors, []);
    console.log("PASS Markdown");
  } finally {
    await app.close();
    await fs.rm(dir, { recursive: true, force: true, maxRetries: 4 });
  }
}
run().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
