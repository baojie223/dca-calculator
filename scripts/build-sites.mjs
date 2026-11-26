import { build } from "esbuild";
import { readFile, readdir } from "node:fs/promises";

const web = new URL("../build/web/", import.meta.url);
const rootFiles = (await readdir(web, { withFileTypes: true })).filter((entry) => entry.isFile()).map(({ name }) => name);
const files = [...rootFiles, ...(await readdir(new URL("assets/", web))).map((name) => `assets/${name}`)];
const assets = Object.fromEntries(await Promise.all(files.map(async (file) => [
  "/" + file, await readFile(new URL(file, web), "utf8"),
])));

await build({
  entryPoints: ["server/sites.ts"],
  bundle: true,
  format: "esm",
  target: "es2022",
  outfile: "dist/server/index.js",
  define: { SITE_ASSETS: JSON.stringify(assets) },
});
