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
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), "vnp-ui-"));
  const file = path.join(dir, "sample.php");
  await fs.writeFile(file, "<?php\r\n");
  let app, page;
  async function start() {
    const startTime = performance.now();
    app = await _electron.launch({
      executablePath,
      args: ["--user-data-dir=" + dir, ...(dev ? ["."] : [])],
      timeout: 20000,
    });
    page = await app.firstWindow();
    page.setDefaultTimeout(6000);
    page.on("pageerror", console.error);
    await page.locator("header").waitFor();
    assert.equal(await app.evaluate(({ app }) => app.getPath("userData")), dir);
    await page.context().setOffline(true);
    return startTime;
  }
  async function memory() {
    await page.waitForTimeout(1200);
    console.log(
      await app.evaluate(({ app }) => {
        const metrics = app.getAppMetrics();
        return {
          processes: metrics.length,
          workingSetMiB:
            metrics.reduce((sum, m) => sum + m.memory.workingSetSize, 0) / 1024,
          privateMiB:
            metrics.reduce((sum, m) => sum + m.memory.privateBytes, 0) / 1024,
        };
      }),
    );
  }
  try {
    const begin = await start();
    await page.keyboard.press("Control+n");
    await page.locator(".cm-content").waitFor();
    console.log("ms to editor", Math.round(performance.now() - begin));
    await memory();
    assert.ok(await page.locator(".app.dark").count());
    await page.keyboard.insertText(
      "draft <script>window.injected=true</script>",
    );
    await page.getByText(/Borrador protegido/).waitFor();
    assert.equal(await page.evaluate(() => window.injected), undefined);
    await app.evaluate(({ dialog }, file) => {
      dialog.showOpenDialog = async () => ({
        canceled: false,
        filePaths: [file],
      });
    }, file);
    await page.keyboard.press("Control+o");
    await page.locator("nav").getByText("sample.php").waitFor();
    await page.keyboard.press("Control+End");
    await page.keyboard.insertText("// saved");
    await page.keyboard.press("Control+s");
    await page.getByText(/Guardado/).waitFor();
    assert.equal(await fs.readFile(file, "utf8"), "<?php\r\n// saved");
    await page.keyboard.insertText(" extra");
    await page.getByText(/Borrador protegido/).waitFor();
    assert.equal(
      await page.locator(".cm-line").last().innerText(),
      "// saved extra",
    );
    await memory();
    for (let i = 0; i < 8; i++) {
      await page.keyboard.press("Control+Tab");
      await page.locator(".cm-content:focus").getByText(/draft/).waitFor();
      await page.keyboard.press("Control+Shift+Tab");
      await page.locator("nav .selected").getByText("sample.php").waitFor();
      assert.equal(
        await page.locator(".cm-content:focus .cm-line").last().innerText(),
        "// saved extra",
      );
    }
    await page
      .locator(".cm-content")
      .getByText(/saved extra/)
      .waitFor();
    const snapshotBeforeKill = await page.evaluate(
      async () => (await window.notes.run("session")).session,
    );
    assert.ok(
      snapshotBeforeKill.docs.some(
        (doc) =>
          doc.id === snapshotBeforeKill.active &&
          doc.text.includes("saved extra"),
      ),
    );
    const closed = require("node:events").once(app.process(), "exit");
    require("node:child_process").execFileSync("taskkill", [
      "/F",
      "/T",
      "/PID",
      String(app.process().pid),
    ]);
    await closed;
    await require("node:timers/promises").setTimeout(2500);
    await start();
    assert.deepEqual(
      await page.evaluate(
        async () => (await window.notes.run("session")).session,
      ),
      snapshotBeforeKill,
    );
    await page.getByText(/saved extra/).waitFor();
    assert.equal(await fs.readFile(file, "utf8"), "<?php\r\n// saved");
    await fs.writeFile(file, "changed");
    await page.keyboard.press("Control+s");
    await page.getByText(/cambiado en disco/).waitFor();
    assert.equal(await fs.readFile(file, "utf8"), "changed");
    await page.locator("nav").getByText("Sin título").click();
    await page.locator(".cm-content").getByText(/draft/).waitFor();
    await app.evaluate(({ dialog }) => {
      dialog.showMessageBox = async () => ({ response: 1 });
    });
    await page.keyboard.press("Control+w");
    await page.locator("aside").getByText("Sin título").waitFor();
    await app.close();
    await start();
    await page.locator("aside").getByText("Sin título").click();
    await page.locator(".cm-content").getByText(/draft/).waitFor();
    const copy = path.join(dir, "copy.txt");
    await app.evaluate(({ dialog }, copy) => {
      dialog.showSaveDialog = async () => ({ filePath: copy, canceled: false });
    }, copy);
    await page.keyboard.press("Control+Shift+s");
    await page.getByText(/Guardado/).waitFor();
    assert.equal(
      await fs.readFile(copy, "utf8"),
      "draft <script>window.injected=true</script>",
    );
    await app.evaluate(({ dialog }, dir) => {
      dialog.showOpenDialog = async () => ({
        filePaths: [dir],
        canceled: false,
      });
    }, dir);
    await page.keyboard.press("Control+Shift+o");
    await page.locator("aside").getByText("sample.php").click();
    await page.getByText(/saved extra/).waitFor();
    await page.getByRole("menuitem", { name: "File", exact: true }).click();
    await page.locator("#menu").getByText("Open File…").waitFor();
    await page.keyboard.press("Escape");
    const section = page.locator("section").first();
    await page
      .locator("aside")
      .getByText("copy.txt")
      .dragTo(section, { targetPosition: { x: 12, y: 150 } });
    await page.locator("section").nth(1).waitFor();
    await page.locator("nav").getByText("sample.php").dragTo(section);
    await page.locator("section").nth(1).waitFor({ state: "detached" });
    assert.equal(await page.locator("[data-tab]").count(), 2);
    assert.equal(await page.getByTitle(/^Dividir/).count(), 0);
    await page
      .locator("nav")
      .getByText("copy.txt")
      .dragTo(section, {
        targetPosition: { x: (await section.boundingBox()).width - 10, y: 180 },
      });
    await page.locator("section").nth(1).locator(".cm-content").waitFor();
    await page.locator("section").first().locator(".cm-content").click();
    await page.keyboard.press("Control+End");
    await page.keyboard.insertText(" left");
    await page.locator("section").last().locator(".cm-content").click();
    await page.keyboard.press("Control+End");
    await page.keyboard.insertText(" right");
    await page.locator(".active").getByTitle("Nuevo documento").click();
    await page.locator(".active .cm-content").waitFor();
    await page.keyboard.insertText("bottom");
    const right = page.locator("section").last();
    const box = await right.boundingBox();
    await page
      .locator("nav")
      .getByText("Sin título")
      .dragTo(right, { targetPosition: { x: 100, y: box.height - 8 } });
    await page.locator("section").nth(2).waitFor();
    await page.keyboard.press("Control+z");
    await page
      .locator(".active .cm-content")
      .getByText("bottom")
      .waitFor({ state: "detached" });
    await page.keyboard.press("Control+y");
    await page.locator(".active .cm-content").getByText("bottom").waitFor();
    for (const label of ["View", "Themes", "Visual Light"])
      await page.getByText(label, { exact: true }).click();
    for (const handle of await page.getByRole("separator").all()) {
      const box = await handle.boundingBox();
      const x = box.x + box.width / 2,
        y = box.y + box.height / 2;
      await page.mouse.move(x, y);
      await page.mouse.down();
      await page.mouse.move(x + 25, y + 25, { steps: 5 });
      await page.mouse.up();
    }
    for (const [width, height] of [
      [720, 460],
      [1024, 600],
      [1140, 740],
    ]) {
      await app.evaluate(
        ({ BrowserWindow }, size) =>
          BrowserWindow.getAllWindows()[0].setSize(...size),
        [width, height],
      );
      await page.waitForFunction(
        () => document.querySelectorAll("section").length === 3,
      );
      const sizes = await page
        .locator("section")
        .evaluateAll((nodes) =>
          nodes.map((el) => [el.clientWidth, el.clientHeight]),
        );
      for (const [w, h] of sizes)
        assert.ok(w >= 240 && h >= 180, JSON.stringify(sizes));
    }
    const snapshot = () =>
      page.evaluate(
        async () => (await window.notes.run("session")).session.workspace,
      );
    const expected = await snapshot();
    assert.ok(
      expected.width > 224 &&
        expected.root.ratio > 0.5 &&
        expected.root.b.ratio > 0.5,
    );
    assert.equal(expected.dark, false);
    await app.close();
    await start();
    assert.deepEqual(await snapshot(), expected);
    await page
      .locator("section.active .cm-content")
      .getByText("bottom")
      .waitFor();
    await page.locator("section").nth(0).getByText(/left/).waitFor();
    await page.locator("section").nth(1).getByText(/right/).waitFor();
    await page.keyboard.press("F6");
    await page.locator("section.active").getByText(/left/).waitFor();
    await page.keyboard.press("Shift+F6");
    await page
      .locator("section.active")
      .getByText(/bottom/)
      .waitFor();
    const handle = page.getByRole("separator").first();
    await handle.press("ArrowRight");
    assert.equal((await snapshot()).width, expected.width + 16);
    await page.keyboard.press("Control+Shift+e");
    await page.locator("aside").waitFor({ state: "hidden" });
    await page.keyboard.press("Control+Shift+e");
    await page.locator("aside").waitFor();
    await page.getByTitle("Explorador", { exact: true }).click();
    assert.equal(await page.locator("aside").isVisible(), false);
    await page.locator(".active").getByTitle("Unir grupo").click();
    assert.equal(await page.locator("section").count(), 2);
    console.log("PASS");
  } finally {
    await app?.close().catch(() => {});
    await fs.rm(dir, { recursive: true, force: true, maxRetries: 4 });
  }
}
run().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
