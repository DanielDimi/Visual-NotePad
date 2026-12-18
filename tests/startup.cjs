// Interleave the same first-editor scenario on both builds to limit machine/load bias.
const { _electron } = require("playwright-core");
const os = require("node:os"),
  path = require("node:path"),
  fs = require("node:fs/promises");
const assert = require("node:assert/strict");
async function measure(executablePath) {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), "vnp-start-"));
  let app;
  try {
    const start = performance.now();
    app = await _electron.launch({
      executablePath: path.resolve(executablePath),
      args: ["--user-data-dir=" + dir],
      timeout: 20000,
    });
    const page = await app.firstWindow();
    await page.locator("header").waitFor();
    const profile = await app.evaluate(({ app }) => app.getPath("userData"));
    assert.equal(profile, dir);
    await page.context().setOffline(true);
    await page.keyboard.press("Control+n");
    await page.locator(".cm-content").waitFor();
    const ms = Math.round(performance.now() - start);
    await page.waitForTimeout(1200);
    const memory = await app.evaluate(
      ({ app }) =>
        app.getAppMetrics().reduce((sum, m) => sum + m.memory.privateBytes, 0) /
        1024,
    );
    console.log(
      await app.evaluate(({ app }) => app.getVersion()),
      ms,
      memory.toFixed(1),
    );
  } finally {
    await app?.close().catch(() => {});
    await fs.rm(dir, { recursive: true, force: true, maxRetries: 4 });
  }
}
async function run() {
  const baseline = process.argv[2];
  const current = path.resolve(
    "release",
    require("../package.json").version,
    "win-unpacked",
    "Visual NotePad.exe",
  );
  for (let i = 0; i < 3; i++) {
    const pair = baseline ? [baseline, current] : [current];
    for (const exe of i % 2 ? pair.reverse() : pair) await measure(exe);
  }
}
run().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
