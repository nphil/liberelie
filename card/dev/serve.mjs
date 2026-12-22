#!/usr/bin/env node
// Static dev server: node dev/serve.mjs [port]  (default 8772, 127.0.0.1 only). GET/HEAD only.
//   /dev/**   the harness (built first by `npm run dev`), never cached
//   any path without a file extension  ->  dev/index.html
import { createServer } from "node:http";
import { createReadStream, existsSync, statSync } from "node:fs";
import { dirname, extname, join, normalize, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".map": "application/json", ".json": "application/json", ".svg": "image/svg+xml", ".png": "image/png", ".jpg": "image/jpeg" };
const HEADERS = { "Cache-Control": "no-store" };

export async function startServer({ port = 8772 } = {}) {
  const server = createServer((request, response) => {
    if (request.method !== "GET" && request.method !== "HEAD") return void response.writeHead(405, HEADERS).end();
    const path = decodeURIComponent(new URL(request.url ?? "/", "http://x").pathname);
    let file = join(root, "dev/index.html");
    if (extname(path)) {
      file = resolve(root, normalize(`.${path}`));
      if (!file.startsWith(join(root, "dev") + sep) || !existsSync(file) || !statSync(file).isFile()) return void response.writeHead(404, HEADERS).end("Not found");
    }
    response.writeHead(200, { ...HEADERS, "Content-Type": TYPES[extname(file)] ?? "application/octet-stream" });
    if (request.method === "HEAD") response.end();
    else createReadStream(file).pipe(response);
  });
  await new Promise((done) => server.listen(port, "127.0.0.1", done));
  const url = `http://127.0.0.1:${server.address().port}`;
  return { url, close: () => new Promise((done) => server.close(done)) };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { url } = await startServer({ port: Number(process.argv[2] ?? 8772) });
  console.log(`Liberelie dev harness: ${url}/`);
}
