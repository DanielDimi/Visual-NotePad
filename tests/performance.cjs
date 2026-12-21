const { _electron } = require("playwright-core");
const assert = require("node:assert/strict");
const fs = require("node:fs/promises");
const os = require("node:os");
const path = require("node:path");
const current = path.resolve(
  "release",
  require("../package.json").version,
  "win-unpacked",
  "Visual NotePad.exe",
);
async function run() {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), "vnp-scale-"));
  const profile = path.join(dir, "profile");
  let app, page;
  async function start(executablePath) {
    app = await _electron.launch({
      executablePath,
      args: ["--user-data-dir=" + profile],
    });
    page = await app.firstWindow();
    page.setDefaultTimeout(10000);
    await page.context().setOffline(true);
    await page.locator("header").waitFor();
    return app.evaluate(({ app }) => app.getName());
  }
  try {
    const name = await start(
      process.argv[2] ? path.resolve(process.argv[2]) : current,
    );
    await page.keyboard.press("Control+n");
    await page.locator(".cm-content").waitFor();
    await page.keyboard.insertText("perfil guardado");
    for (const label of ["View", "Themes", "Visual Light"])
      await page.getByText(label, { exact: true }).click();
    const library = path.join(dir, "library");
    await fs.mkdir(library);
    const note = path.join(library, "continuidad.md");
    await fs.writeFile(note, "# NOTA");
    await app.evaluate(({ dialog }, folder) => {
      dialog.showOpenDialog = async () => ({ filePaths: [folder] });
    }, library);
    await page.keyboard.press("Control+Shift+o");
    await page
      .locator("aside")
      .getByText(/continuidad/)
      .waitFor();
    await app.close();
    assert.equal(await start(current), name);
    await page.locator(".app:not(.dark)").waitFor();
    await page.locator(".cm-content").getByText("perfil guardado").waitFor();
    await page
      .locator("aside")
      .getByText(/continuidad/)
      .waitFor();
    assert.equal(await fs.readFile(note, "utf8"), "# NOTA");
    console.log("profile PASS", name);
    const tab = (i) =>
      page.locator("nav").getByText(i + ".txt", { exact: true });
    const large = ("x".repeat(63) + "\n").repeat(32768);
    for (let i = 1; i <= 9; i++) {
      const file = path.join(dir, i + ".txt");
      await fs.writeFile(file, i === 9 ? large : "tab " + i);
      await app.evaluate(({ dialog }, file) => {
        dialog.showOpenDialog = async () => ({ filePaths: [file] });
      }, file);
      const begin = performance.now();
      await page.keyboard.press("Control+o");
      await tab(i).waitFor();
      if (i === 9) {
        await page.locator(".cm-line").first().getByText(/xxxxx/).waitFor();
        console.log("2 MiB open ms", Math.round(performance.now() - begin));
      }
    }
    const section = page.locator("section").first();
    await tab(8).dragTo(section, { targetPosition: { x: 10, y: 180 } });
    await page.locator("section").nth(1).waitFor();
    await tab(7).dragTo(section, {
      targetPosition: { x: 120, y: (await section.boundingBox()).height - 8 },
    });
    await page.locator("section").nth(2).waitFor();
    assert.equal(await page.locator("[data-tab]").count(), 10);
    const editor = page
      .locator("section")
      .filter({ hasText: "9.txt" })
      .locator(".cm-content");
    await editor.click();
    await page.keyboard.press("Control+End");
    const begin = performance.now();
    await page.keyboard.insertText("final");
    await editor.getByText("final", { exact: true }).waitFor();
    console.log("edit ms", Math.round(performance.now() - begin));
    await page.getByText(/Borrador protegido/).waitFor();
    await page.waitForTimeout(1200);
    console.log(
      "10 tabs 3 groups private MiB",
      await app.evaluate(
        ({ app }) =>
          app.getAppMetrics().reduce((s, m) => s + m.memory.privateBytes, 0) /
          1024,
      ),
    );
    await app.close();
    await start(current);
    await page.locator("section").nth(2).waitFor();
    const docs = await page.evaluate(
      async () => (await window.notes.run("session")).session.docs,
    );
    assert.equal(docs.length, 10);
    assert.ok(docs.find((d) => d.name === "9.txt").text === large + "final");
    console.log("restore PASS");
  } finally {
    await app?.close().catch(() => {});
    await fs.rm(dir, { recursive: true, force: true, maxRetries: 4 });
  }
}
run().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
