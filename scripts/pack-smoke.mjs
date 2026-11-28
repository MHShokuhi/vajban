// The three presets as npm users get them (1.6.18): each is built and packed with `npm pack`, the tarballs are installed
// into an empty project with textlint, and each is required and lints one sentence. Before 1.6.18 shekaste and virayesh
// imported farhangestan's sources by a relative path and failed here with MODULE_NOT_FOUND.
//
//   node scripts/pack-smoke.mjs        (needs the npm registry for textlint itself)
import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const presets = ["farhangestan", "shekaste", "virayesh"].map((p) => `textlint-rule-preset-${p}`);
const tmp = mkdtempSync(join(tmpdir(), "vajban-pack-"));
const run = (cmd, args, cwd) => execFileSync(cmd, args, { cwd, encoding: "utf8", stdio: ["ignore", "pipe", "inherit"] });
try {
    const tarballs = presets.map((p) => {
        const dir = join(root, "packages", p);
        run("npm", ["run", "build"], dir);
        const name = run("npm", ["pack", "--silent", "--pack-destination", tmp], dir).trim().split("\n").pop();
        return join(tmp, name);
    });
    const proj = join(tmp, "proj");
    run("mkdir", ["-p", proj], tmp);
    writeFileSync(join(proj, "package.json"), JSON.stringify({ name: "vajban-pack-smoke", private: true }));
    run("npm", ["install", "--no-audit", "--no-fund", "--loglevel=error", ...tarballs, "textlint@16", "@textlint/kernel@16", "@textlint/textlint-plugin-text@16"], proj);
    const check = `
        const { TextlintKernel } = require("@textlint/kernel");
        const text = require("@textlint/textlint-plugin-text");
        const sentence = "او ميرود و کتاب ها را مي خواند. با این وجود او گفت که خیلی خسته ام.";
        (async () => {
            for (const name of ${JSON.stringify(presets)}) {
                const preset = require(name);
                const rules = Object.entries((preset.default ?? preset).rules).map(([ruleId, rule]) => ({ ruleId, rule: rule.default ?? rule, options: true }));
                const r = await new TextlintKernel().lintText(sentence, { ext: ".txt", plugins: [{ pluginId: "text", plugin: text.default ?? text }], rules });
                console.log(name + ": " + rules.length + " rules, " + r.messages.length + " messages");
                if (!r.messages.length && name.endsWith("farhangestan")) throw new Error(name + " found nothing in " + sentence);
            }
        })().catch((e) => { console.error(e); process.exit(1); });`;
    process.stdout.write(run("node", ["-e", check], proj));
    console.log("pack smoke test: ok");
} finally {
    rmSync(tmp, { recursive: true, force: true });
}
