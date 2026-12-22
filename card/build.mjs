/** Builds the card into one file the integration serves: custom_components/liberelie/www/liberelie-card.js. */
import { build } from "esbuild";
import { mkdirSync, statSync, readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { gzipSync } from "node:zlib";

const root = dirname(fileURLToPath(import.meta.url));
const outfile = resolve(root, "../custom_components/liberelie/www/liberelie-card.js");
mkdirSync(dirname(outfile), { recursive: true });
await build({
  entryPoints: [resolve(root, "src/main.ts")],
  bundle: true,
  minify: true,
  format: "esm",
  platform: "browser",
  target: "es2022",
  legalComments: "none",
  outfile,
  logLevel: "warning",
});
const raw = statSync(outfile).size;
console.log(`liberelie-card.js ${(raw / 1024).toFixed(1)} KB, ${(gzipSync(readFileSync(outfile)).length / 1024).toFixed(1)} KB gzipped`);
