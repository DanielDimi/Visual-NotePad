const { _electron } = require("playwright-core");
const fs = require("node:fs/promises");
const path = require("node:path");
const os = require("node:os");
const assert = require("node:assert/strict");
const executablePath = path.resolve(
  "release/Visual NotePad-win32-x64/Visual NotePad.exe",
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
      args: ["--user-data-dir=" + dir],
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
    await memory();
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
