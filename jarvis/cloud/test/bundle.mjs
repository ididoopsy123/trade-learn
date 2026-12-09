// Bundles src/worker.js the way wrangler does (HTML/CSS/JS as text, PNG as bytes) so Node can import it.
import { build } from "esbuild";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
process.chdir(fileURLToPath(new URL("..", import.meta.url)));
const out = (await build({ entryPoints: ["src/worker.js"], bundle: true, write: false, format: "esm", platform: "neutral",
  loader: { ".html": "text", ".css": "text", ".webmanifest": "text", ".png": "binary" },
  plugins: [{ name: "web-js-as-text", setup(b) {
    b.onLoad({ filter: /jarvis\/web\/app\.js$/ }, (a) => ({ contents: readFileSync(a.path, "utf8"), loader: "text" }));
  } }] })).outputFiles[0].text;
Uint8Array.fromBase64 ??= (s) => new Uint8Array(Buffer.from(s, "base64")); // Node 22 lacks it; workerd has it
const mod = await import("data:text/javascript;base64," + Buffer.from(out).toString("base64"));
export default mod.default;
export const { parseWhen, fmt, nextRepeat, fromLocal, localParts, ftsQuery, nextCheckin, tzOffset, randomKey } = mod;
