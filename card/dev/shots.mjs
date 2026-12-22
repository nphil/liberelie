/** Screenshots and layout checks of the card in the dev harness, over the Chrome DevTools protocol (no dependencies).
 *
 *  node dev/shots.mjs --cdp http://127.0.0.1:PORT [--out DIR] [--quick] [--docs]
 *
 *  Needs the dev server (`npm run dev`) and a Chromium with remote debugging. Every scene is shot on phone, tablet and desktop width in flat and glass themes, then checked for
 *  overlapping or clipped text and sideways scrolling, also at 320 px and at 200 % text. `--docs` writes the pictures kept in docs/images. Exits 1 when a check fails. */
import { mkdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const arg = (name, fallback) => { const i = process.argv.indexOf(`--${name}`); return i < 0 ? fallback : process.argv[i + 1]; };
const cdp = arg("cdp", process.env.LIBERELIE_CDP ?? "http://127.0.0.1:9222");
const out = resolve(arg("out", resolve(tmpdir(), "liberelie-shots")));
const base = arg("base", "http://127.0.0.1:8772");
const docs = process.argv.includes("--docs");
mkdirSync(out, { recursive: true });

const target = await (await fetch(`${cdp}/json/new?about:blank`, { method: "PUT" })).json();
const ws = new WebSocket(target.webSocketDebuggerUrl);
await new Promise((ok, fail) => { ws.onopen = ok; ws.onerror = fail; });
let id = 0;
const pending = new Map();
ws.onmessage = (e) => { const m = JSON.parse(e.data); const p = pending.get(m.id); if (p) { pending.delete(m.id); m.error ? p.fail(new Error(m.error.message)) : p.ok(m.result); } };
const send = (method, params = {}) => new Promise((ok, fail) => { pending.set(++id, { ok, fail }); ws.send(JSON.stringify({ id, method, params })); });
const failures = [];
let count = 0;

async function shoot(name, { width, doc, sheet, ...query }) {
  const height = sheet === undefined ? 900 : 844;
  await send("Emulation.setDeviceMetricsOverride", { width: width + 24, height, deviceScaleFactor: 1, mobile: false });
  await send("Page.navigate", { url: `${base}/?${new URLSearchParams({ ...query, width: String(width), bare: "1", ...(sheet === undefined ? {} : { sheet }) })}` });
  const read = async (expression) => { const r = await send("Runtime.evaluate", { expression, returnByValue: true }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description); return r.result.value; };
  for (let i = 0; i < 50 && !(await read("Boolean(window.__lb?.card.shadowRoot?.querySelector('.unit'))").catch(() => false)); i++) await new Promise((r) => setTimeout(r, 100));
  await new Promise((r) => setTimeout(r, 350));
  const checks = await read("window.__lb.checks()");
  const box = await read("(() => { const r = document.getElementById('frame').getBoundingClientRect(); return [r.width, r.height]; })()");
  if (sheet === undefined) await send("Emulation.setDeviceMetricsOverride", { width: width + 24, height: Math.ceil(box[1] + 24), deviceScaleFactor: 1, mobile: false });
  const { data } = await send("Page.captureScreenshot", { format: "webp", quality: 88 });
  writeFileSync(resolve(out, `${name}.webp`), Buffer.from(data, "base64"));
  if (docs && doc) { mkdirSync(resolve(root, "../docs/images"), { recursive: true }); writeFileSync(resolve(root, `../docs/images/card-${name}.webp`), Buffer.from(data, "base64")); }
  count++;
  if (sheet !== undefined) return;
  for (const o of checks.overlaps) failures.push(`${name}: overlap ${o}`);
  for (const o of checks.outside) failures.push(`${name}: outside the card "${o}"`);
  if (checks.horizontalScroll) failures.push(`${name}: scrolls sideways`);
}

const scenes = ["now", "running", "ready", "fault", "paused", "offline", "missing"];
const doc = new Set(["running-flat-dark-390", "running-glass-dark-768", "ready-flat-light-390", "now-flat-light-768"]);
try {
  for (const state of scenes) for (const theme of ["flat-dark", "flat-light", "glass-dark"]) for (const width of [390, 768]) {
    if (process.argv.includes("--quick") && theme === "glass-dark" && state !== "running") continue;
    const name = `${state}-${theme}-${width}`;
    await shoot(name, { state, theme, width, doc: doc.has(name) });
  }
  for (const state of scenes) {
    await shoot(`${state}-320`, { state, theme: "flat-dark", width: 320 });
    await shoot(`${state}-text200`, { state, theme: "flat-light", width: 390, text: "200" });
    await shoot(`${state}-side-1100`, { state, theme: "flat-dark", width: 1100, layout: "side_by_side" });
  }
  await shoot("single-390", { state: "running", theme: "flat-light", width: 390, card: "single" });
  await shoot("sheet-390", { state: "now", theme: "flat-dark", width: 390, sheet: "0" });
} finally {
  ws.close();
  await fetch(`${cdp}/json/close/${target.id}`).catch(() => {});
}
console.log(`${count} pictures in ${out}`);
for (const f of failures) console.log(`FAIL ${f}`);
process.exit(failures.length ? 1 : 0);
