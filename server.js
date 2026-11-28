import { createReadStream, existsSync, statSync } from "node:fs";
import { createServer } from "node:http";
import { extname, join, normalize, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(fileURLToPath(new URL(".", import.meta.url)));
const port = Number(process.env.PORT || 3000);
const indexFile = "web-prezantim-parcelimi.html";

const types = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".svg": "image/svg+xml",
  ".webp": "image/webp",
  ".mp4": "video/mp4",
  ".ico": "image/x-icon",
  ".json": "application/json; charset=utf-8",
  ".txt": "text/plain; charset=utf-8",
  ".xml": "application/xml; charset=utf-8"
};

function send(res, status, body, type = "text/plain; charset=utf-8") {
  res.writeHead(status, { "Content-Type": type });
  res.end(body);
}

function safePath(urlPath) {
  const decoded = decodeURIComponent(urlPath.split("?")[0]);
  const clean = decoded === "/" ? `/${indexFile}` : decoded;
  const candidate = resolve(root, `.${normalize(clean)}`);
  return candidate.startsWith(root) ? candidate : null;
}

createServer((req, res) => {
  const target = safePath(req.url || "/");
  if (!target) return send(res, 403, "Forbidden");

  const file = existsSync(target) && statSync(target).isDirectory()
    ? join(target, indexFile)
    : target;

  if (!existsSync(file) || !statSync(file).isFile()) {
    return send(res, 404, "Not found");
  }

  const ext = extname(file).toLowerCase();
  // HTML-ja kontrollohet çdo herë, që ndryshimet në faqe të duken menjëherë;
  // fotot, videot e tjerat ruhen në cache për 1 orë.
  const headers = {
    "Content-Type": types[ext] || "application/octet-stream",
    "Cache-Control": ext === ".html" ? "no-cache" : "public, max-age=3600",
    "Accept-Ranges": "bytes"
  };
  const size = statSync(file).size;

  // Kërkesat me Range (p.sh. Safari në iPhone për video) marrin vetëm pjesën e kërkuar.
  const range = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range || "");
  if (range && (range[1] || range[2])) {
    let start = range[1] ? Number(range[1]) : size - Number(range[2]);
    let end = range[1] && range[2] ? Number(range[2]) : size - 1;
    start = Math.max(0, start);
    end = Math.min(end, size - 1);
    if (start > end) {
      res.writeHead(416, { "Content-Range": `bytes */${size}` });
      return res.end();
    }
    res.writeHead(206, { ...headers, "Content-Range": `bytes ${start}-${end}/${size}`, "Content-Length": end - start + 1 });
    return createReadStream(file, { start, end }).pipe(res);
  }

  res.writeHead(200, { ...headers, "Content-Length": size });
  createReadStream(file).pipe(res);
}).listen(port, "0.0.0.0", () => {
  console.log(`Parcelimi web presentation running on port ${port}`);
});
