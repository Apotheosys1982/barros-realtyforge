import fs from "node:fs";
import { execFileSync } from "node:child_process";
import { build } from "esbuild";
execFileSync("shasum", ["-a", "256", "-c", "../dependencies.sha256"], {
  cwd: "priv",
});
const { installReader } = await import("./priv/DocumentReader/assets.js");
fs.mkdirSync("dist/assets", { recursive: true });
fs.cpSync("public", "dist", { recursive: true });
fs.writeFileSync(
  "dist/notices.txt",
  [
    "priv/DocumentReader/LICENSE",
    "priv/CognitionForge-LICENSE.txt",
    "priv/CognitionForge-NOTICE.md",
    "node_modules/lucide/LICENSE",
    "node_modules/tesseract.js/LICENSE.md",
    "node_modules/pdfjs-dist/LICENSE",
  ]
    .map((f) => fs.readFileSync(f, "utf8"))
    .join("\n"),
);
installReader("dist");
await build({
  entryPoints: ["src/app.js"],
  bundle: true,
  minify: true,
  format: "esm",
  outfile: "dist/app.js",
  target: "es2022",
  legalComments: "eof",
});
console.log("RealtyForge ready");
import presentPublicIdentity from "./presentation/install.mjs";
presentPublicIdentity("dist");
