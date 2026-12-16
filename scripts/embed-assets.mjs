// After `opennextjs-cloudflare build`: put the static files (.open-next/assets, about two dozen JS/CSS files) inside
// the Worker as a module, served by custom-worker.ts. The Worker then needs no separate static-assets upload, which
// keeps deploys working from environments where that upload step is blocked. Content types come from the extension.
import { readdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

const root = ".open-next/assets";
const TYPES = { ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".json": "application/json", ".txt": "text/plain; charset=utf-8",
  ".svg": "image/svg+xml", ".png": "image/png", ".jpg": "image/jpeg", ".webp": "image/webp", ".ico": "image/x-icon", ".woff2": "font/woff2", ".woff": "font/woff", ".map": "application/json" };

async function* walk(dir) {
  for (const e of await readdir(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) yield* walk(p); else yield p;
  }
}

const files = {};
let bytes = 0;
for await (const f of walk(root)) {
  const rel = "/" + path.relative(root, f).split(path.sep).join("/");
  if (rel === "/BUILD_ID") continue;
  const buf = await readFile(f);
  bytes += buf.length;
  files[rel] = { type: TYPES[path.extname(f)] ?? "application/octet-stream", body: buf.toString("base64") };
}
await writeFile(".open-next/embedded-assets.mjs", `export default ${JSON.stringify(files)};\n`);
console.log(`Embedded ${Object.keys(files).length} static files (${Math.round(bytes / 1024)} KB).`);
