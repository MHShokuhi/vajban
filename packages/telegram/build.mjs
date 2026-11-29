// Builds tgcloud/lib/vajban.js: the vajban engine (packages/vajban/src/index.ts, the same code as the npm package and the
// site) as one plain ES module with every data file inside, for Telegram Serverless (a V8 isolate: no npm packages, no
// filesystem, relative .js imports only).
import { build } from "esbuild";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { join, dirname } from "node:path";

const here = dirname(fileURLToPath(import.meta.url));
const PKG = join(here, "../vajban"), WEB = join(here, "../web"), DICT = join(here, "../textlint-rule-preset-farhangestan/src/dict");
const version = JSON.parse(readFileSync(join(PKG, "package.json"), "utf8")).version;

const edge = {
    name: "vajban-edge",
    setup(b) {
        // the engine and the lexicon inside the bundle; index.ts's lexicon read becomes a no-op
        b.onResolve({ filter: /^\.\/engine\.cjs$/ }, () => ({ path: "engine", namespace: "vajban-edge" }));
        b.onLoad({ filter: /^engine$/, namespace: "vajban-edge" }, () => ({
            resolveDir: join(PKG, "src"),
            contents: `import * as page from "./page";
import lexicon from ${JSON.stringify(join(DICT, "spelling-lexicon.json"))};
page.loadSpellingLexicon(lexicon);
module.exports = { ...page, loadSpellingLexicon() {} };`
        }));
        b.onResolve({ filter: /^node:fs\/promises$/ }, () => ({ path: "fs", namespace: "vajban-edge" }));
        b.onLoad({ filter: /^fs$/, namespace: "vajban-edge" }, () => ({ contents: `export async function readFile() { return "null"; }` }));
        b.onResolve({ filter: /^node:path$/ }, () => ({ path: "path", namespace: "vajban-edge" }));
        b.onLoad({ filter: /^path$/, namespace: "vajban-edge" }, () => ({ contents: `export function join(...p) { return p.join("/"); }` }));
        b.onResolve({ filter: /spelling-lexicon\.json$/ }, (a) => a.importer.includes("vajban-edge") || a.path.startsWith("/") ? undefined : { path: join(WEB, "src/shims/empty-lexicon.json") });
    }
};

const r = await build({
    entryPoints: [join(PKG, "src/index.ts")],
    outfile: join(here, "tgcloud/lib/vajban.js"),
    bundle: true,
    format: "esm",
    platform: "browser",
    target: "es2022",
    minify: true,
    charset: "utf8",
    conditions: ["vajban-source"],
    define: { "process.env.NODE_ENV": '"production"', VAJBAN_VERSION: JSON.stringify(version), __dirname: '"/"' },
    alias: { "node:assert": join(WEB, "src/shims/assert.js"), assert: join(WEB, "src/shims/assert.js") },
    plugins: [edge],
    legalComments: "none",
    metafile: true,
    logLevel: "warning"
});
const bytes = Object.values(r.metafile.outputs)[0].bytes;
console.log(`tgcloud/lib/vajban.js: ${(bytes / 1e6).toFixed(2)} MB (vajban ${version})`);
