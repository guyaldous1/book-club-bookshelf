// Tiny static server for local dev. No dependencies.
//   node scripts/serve.mjs <dir> [--watch] [--port 3000]
// --watch rebuilds dist/ when books.yaml, src/ or covers/ change (refresh the browser to see it).
import { spawnSync } from "node:child_process";
import { createReadStream, existsSync, statSync, watch } from "node:fs";
import { createServer } from "node:http";
import { extname, join, normalize } from "node:path";
import { ROOT } from "./lib.mjs";

const args = process.argv.slice(2);
const dir = join(ROOT, args.find((a) => !a.startsWith("--") && !/^\d+$/.test(a)) || "dist");
const port = Number(args[args.indexOf("--port") + 1]) || 3000;
const TYPES = { ".html": "text/html; charset=utf-8", ".css": "text/css", ".js": "text/javascript", ".json": "application/json", ".jpg": "image/jpeg", ".png": "image/png", ".svg": "image/svg+xml" };

const build = () => spawnSync(process.execPath, [join(ROOT, "build.mjs")], { stdio: "inherit" }).status === 0;

if (args.includes("--watch")) {
  build();
  let timer;
  const rebuild = (_, file) => {
    if (file?.startsWith(".")) return;
    clearTimeout(timer);
    timer = setTimeout(() => { console.log(`↻ ${file ?? "change"}`); build(); }, 150);
  };
  watch(join(ROOT, "books.yaml"), rebuild);
  watch(join(ROOT, "src"), { recursive: true }, rebuild);
  watch(join(ROOT, "covers"), rebuild);
}

createServer((req, res) => {
  let path = normalize(decodeURIComponent(new URL(req.url, "http://x").pathname)).replace(/^(\.\.[/\\])+/, "");
  let file = join(dir, path);
  if (existsSync(file) && statSync(file).isDirectory()) file = join(file, "index.html");
  if (!file.startsWith(dir) || !existsSync(file)) { res.writeHead(404).end("Not found"); return; }
  res.writeHead(200, { "Content-Type": TYPES[extname(file)] || "application/octet-stream", "Cache-Control": "no-store" });
  createReadStream(file).pipe(res);
}).listen(port, () => console.log(`\n  Serving ${dir.replace(ROOT, "")} at http://localhost:${port}\n`));
