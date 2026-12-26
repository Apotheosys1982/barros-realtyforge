import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { execFile } from "node:child_process";
const port = Number(process.env.RF_PORT || 4178),
  host = "127.0.0.1:" + port;
const types = {
  html: "text/html",
  css: "text/css",
  js: "text/javascript",
  txt: "text/plain",
  png: "image/png", webp: "image/webp",
};
const server = http.createServer((req, res) => {
  const url = req.url === "/" ? "/index.html" : req.url;
  if (
    req.headers.host !== host ||
    !["HEAD", "GET"].includes(req.method) ||
    !/^\/(assets\/)?[a-z0-9.-]+\.(js|html|css|png|webp|txt)$/.test(url) ||
    !fs.existsSync("dist" + url)
  )
    return res.writeHead(404).end();
  res.writeHead(200, {
    "Content-Type": types[path.extname(url).slice(1)],
    "Cache-Control": "no-store",
    "Referrer-Policy": "no-referrer",
    "X-Content-Type-Options": "nosniff",
    "Content-Security-Policy":
      "default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; img-src 'self' data: blob:; worker-src 'self' blob:; connect-src 'self' blob:; object-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'",
  });
  fs.createReadStream("dist" + url).pipe(res);
});
server.listen(port, "127.0.0.1", () => {
  console.log(
    "Local synthetic evaluation • http://" + host + " • Ctrl+C to quit",
  );
  if (process.argv.includes("--open"))
    execFile("open", ["-a", "Google Chrome", "http://" + host]);
});
