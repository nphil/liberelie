/** Bundles the dev page into dev/dist: the card harness (dev/harness.ts). */
import { build } from "esbuild";
import { rmSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
rmSync(resolve(root, "dev/dist"), { recursive: true, force: true });
await build({
  entryPoints: [resolve(root, "dev/harness.ts")],
  bundle: true,
  outdir: resolve(root, "dev/dist"),
  entryNames: "[name]",
  format: "esm",
  platform: "browser",
  target: "es2022",
  sourcemap: true,
  logLevel: "warning",
  loader: { ".json": "json" },
});
