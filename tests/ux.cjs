const { _electron } = require("playwright-core");
const fs = require("node:fs/promises"),
  path = require("node:path"),
  os = require("node:os"),
  assert = require("node:assert/strict");
async function run() {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), "vnp-ux-"));
  const dev = process.argv.includes("--dev");
  const executablePath = dev
    ? require("electron")
    : path.resolve(
        "release",
        require("../package.json").version,
        "win-unpacked",
        "Visual NotePad.exe",
      );
  let app, p;
  const errors = [];
  async function start() {
    app = await _electron.launch({
      executablePath,
      args: ["--user-data-dir=" + dir, ...(dev ? ["."] : [])],
    });
    p = await app.firstWindow();
    p.setDefaultTimeout(4000);
    p.on("pageerror", (err) => errors.push(err.message));
    await p.context().setOffline(true);
    await p.locator("header").waitFor();
  }
  const menu = (name) => p.locator(".menubar").getByText(name, { exact: true });
  const item = (name) => p.locator("#menu").getByText(name, { exact: true });
  const click = async (name, action) => {
    await menu(name).click();
    await item(action).click();
  };
  const key = (k) => p.keyboard.press(k);
  const source = () =>
    p.evaluate(async () => {
      const s = (await window.notes.run("session")).session;
      return s.docs.find((d) => d.id === s.active).text;
    });
  const context = (el) =>
    el.dispatchEvent("contextmenu", {
      clientX: 1100,
      clientY: 690,
      bubbles: true,
    });
  try {
    await start();
    await key("F10");
    await item("New File").waitFor();
    assert.ok(await item("Save").evaluate((el) => el.parentElement.disabled));
    await key("ArrowRight");
    await item("Undo").waitFor();
    await key("Escape");
    await click("Help", "Keyboard Shortcuts");
    await item("Next / previous group").waitFor();
    await key("Escape");
    // Keep the Help test offline and avoid opening the user's browser.
    await app.evaluate(({ shell, dialog }) => {
      shell.openExternal = async (url) => {
        globalThis.testUrl = url;
      };
      dialog.showMessageBox = async (_window, options) => {
        globalThis.testAbout = options.message;
        return { response: 0 };
      };
    });
    await click("Help", "GitHub Repository");
    await click("Help", "About Visual NotePad");
    assert.deepEqual(
      await app.evaluate(() => [globalThis.testUrl, globalThis.testAbout]),
      [
        "https://github.com/DanielDimi/Visual-NotePad",
        "Visual NotePad " + require("../package.json").version,
      ],
    );
    const zoom = () =>
      app.evaluate(({ BrowserWindow }) =>
        BrowserWindow.getAllWindows()[0].webContents.getZoomFactor(),
      );
    const width = await p.evaluate(() => window.innerWidth);
    await click("View", "Zoom In");
    await p.waitForFunction((initial) => window.innerWidth < initial, width);
    assert.ok((await zoom()) > 1);
    await key("Control+0");
    await p.waitForFunction((initial) => window.innerWidth === initial, width);
    assert.equal(await zoom(), 1);
    await click("View", "Themes");
    await item("Visual Light").click();
    await p.locator(".app:not(.dark)").waitFor();
    await click("File", "New File");
    await p.locator(".cm-content").waitFor();
    await click("View", "Markdown Split");
    const prose = p.locator(".prose"),
      cm = p.locator(".cm-content");
    await prose.locator("p").click();
    await p.keyboard.type("Alpha");
    await cm.getByText("Alpha").waitFor();
    await key("End");
    await context(prose);
    await p.getByTitle("Negrita").click();
    assert.equal(await source(), "Alpha");
    await p.keyboard.type("Bravo");
    await prose.locator("strong").getByText("Bravo").waitFor();
    assert.equal(await source(), "Alpha**Bravo**");
    await context(prose);
    assert.equal(
      await p.getByTitle("Negrita").getAttribute("aria-pressed"),
      "true",
    );
    await p.getByTitle("Negrita").click();
    await p.keyboard.type(" end");
    assert.equal(await source(), "Alpha**Bravo** end");
    await context(prose);
    const toolbar = await p.locator(".format").boundingBox();
    await p.getByTitle("Encabezados").click();
    assert.deepEqual(await p.locator(".format").boundingBox(), toolbar);
    assert.ok(
      await p.locator(".levels").evaluate((el) => {
        const b = el.getBoundingClientRect();
        return b.right <= innerWidth && b.top >= 35 && b.bottom <= innerHeight;
      }),
    );
    assert.ok(
      await p.locator(".format").evaluate((el) => {
        const b = el.getBoundingClientRect();
        return b.right <= innerWidth && b.bottom <= innerHeight;
      }),
    );
    await p.getByText("Encabezado 6", { exact: true }).click();
    await prose.locator("h6").waitFor();
    await context(prose);
    await p.getByTitle("Encabezados").click();
    await p.getByText("Texto normal").click();
    assert.equal(await source(), "Alpha**Bravo** end");
    await cm.click();
    await key("Control+Home");
    await key("Control+Shift+ArrowRight");
    await cm
      .locator(".cm-line")
      .first()
      .click({ button: "right", position: { x: 12, y: 9 } });
    await p.getByTitle("Cursiva").click();
    await prose.locator("em").waitFor();
    await click("Edit", "Undo");
    assert.equal(await source(), "Alpha**Bravo** end");
    await click("Edit", "Redo");
    await prose.locator("em").waitFor();
    await key("Control+End");
    await context(cm);
    await p.getByTitle("Tachado").click();
    await p.keyboard.type("XYZ");
    await prose.locator("del").getByText("XYZ").waitFor();
    await click("Edit", "Format Markdown");
    await p.locator(".format").waitFor();
    await key("Escape");
    await click("Edit", "Replace");
    await p.locator('.cm-search input[name="replace"]').waitFor();
    await key("Escape");
    const file = path.join(dir, "session.md");
    await app.evaluate(({ dialog }, file) => {
      dialog.showSaveDialog = async () => ({ filePath: file });
    }, file);
    await click("File", "Save All");
    await p.getByText("Guardado").waitFor();
    const text = await source();
    assert.equal(await fs.readFile(file, "utf8"), text);
    await click("File", "Close Editor");
    await p.locator("article").waitFor();
    await click("File", "Open Recent");
    await item(file).click();
    await p.locator(".cm-content").waitFor();
    if (!(await prose.count())) await click("View", "Markdown Split");
    await prose.locator("del").waitFor();
    await prose.locator("del").click();
    await key("End");
    await p.keyboard.insertText("Z");
    const dirty = await source();
    assert.notEqual(dirty, text);
    await app.close();
    await start();
    await p.locator(".prose del").waitFor();
    assert.equal(await source(), dirty);
    assert.equal(await fs.readFile(file, "utf8"), text);
    await click("File", "New File");
    await p.locator("nav").getByText("Sin título").waitFor();
    const second = path.join(dir, "second.md");
    await app.evaluate(({ dialog }, file) => {
      dialog.showSaveDialog = async () => ({ filePath: file });
    }, second);
    await p.locator(".prose p").click();
    await context(p.locator(".prose"));
    await p.getByTitle("Lista", { exact: true }).click();
    await p.keyboard.type("Lista corta");
    assert.equal(await source(), "- Lista corta");
    await key("End");
    await p.keyboard.type(" ");
    await context(p.locator(".prose"));
    await p.getByTitle("Código en línea").click();
    await p.keyboard.type("abc");
    await p.locator(".prose code").getByText("abc").waitFor();
    await click("File", "Save All");
    await p.getByText("Guardado").waitFor();
    assert.equal(await fs.readFile(second, "utf8"), "- Lista corta `abc`");
    assert.equal(await fs.readFile(file, "utf8"), dirty);
    await p.locator(".prose code").click();
    await key("Control+s");
    await p.waitForTimeout(150);
    assert.ok(
      await p.locator(".prose").evaluate((el) => el === document.activeElement),
    );
    const cut = await p.locator(".prose code").evaluate((el) => {
      getSelection().setBaseAndExtent(el.firstChild, 0, el.firstChild, 2);
      const clipboardData = new DataTransfer();
      el.dispatchEvent(
        new ClipboardEvent("cut", {
          bubbles: true,
          cancelable: true,
          clipboardData,
        }),
      );
      return clipboardData.getData("text/plain");
    });
    assert.equal(cut, "ab");
    assert.equal(await source(), "- Lista corta `c`");
    await key("Control+z");
    assert.equal(await source(), "- Lista corta `abc`");
    assert.deepEqual(errors, []);
    console.log("PASS menus, formatting, split and recovery");
  } catch (e) {
    console.error(
      errors,
      await source().catch(() => ""),
      await p
        .evaluate(() => document.activeElement?.outerHTML.slice(0, 200))
        .catch(() => ""),
    );
    throw e;
  } finally {
    await app?.close().catch(() => {});
    await fs.rm(dir, { recursive: true, force: true, maxRetries: 4 });
  }
}
run().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
