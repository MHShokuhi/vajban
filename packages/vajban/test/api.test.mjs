// The API as npm users get it: the built dist/, through require and import.
import { test } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readFileSync, readdirSync } from "node:fs";
import { corpus } from "./corpus.mjs";

const require = createRequire(import.meta.url);
const vajban = require("../dist/index.cjs");
const pkg = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8"));
const SAMPLE = "او ميرود و کتاب ها را مي خواند. با این وجود او گفت که خیلی خسته ام.";
const brief = (issues) => issues.map((i) => [i.text, i.severity, i.replacements, i.rule]);

test("exports: the same module through require and import", async () => {
    const esm = await import("../dist/index.mjs");
    for (const name of ["check", "fix", "ready", "editingRules", "version"]) assert.equal(esm[name], vajban[name], name);
    assert.deepEqual(Object.keys(esm).sort(), ["check", "editingRules", "fix", "ready", "version"]);
    assert.equal(vajban.version, pkg.version);
    assert.equal(vajban.editingRules.length, 11);
    assert.ok(Object.isFrozen(vajban.editingRules));
});

test("ready() loads once, and may be called again", async () => {
    await Promise.all([vajban.ready(), vajban.ready()]);
    await vajban.ready();
});

test("check(): the site's cards for a sentence", async () => {
    const issues = await vajban.check(SAMPLE);
    assert.deepEqual(issues[0], {
        start: 3,
        end: 8,
        text: "ميرود",
        severity: "error",
        message: "«ي» حرف عربی است؛ باید «ی» فارسی نوشته شود",
        rule: "normalize-characters",
        source: "دستور خط، جدول‌های ۱ و ۲ (نشانه‌های خط فارسی)، ص ۲۹–۳۳",
        replacements: ["میرود"],
        auto: true
    });
    assert.deepEqual(brief(issues), [
        ["ميرود", "error", ["میرود"], "normalize-characters"],
        ["کتاب ها", "error", ["کتاب‌ها"], "plural-ha"],
        ["مي", "error", ["می"], "normalize-characters"],
        ["با این وجود", "error", ["باوجوداین"], "phrases"],
        ["خسته ام", "error", ["خسته‌ام"], "copula-attachment"]
    ]);
    // the typing fixes are silent on the site; a book's editing error and «خسته ام» are cards
    assert.deepEqual(issues.map((i) => i.auto), [true, true, true, false, false]);
});

test("check(): text with nothing to report, and the empty text", async () => {
    assert.deepEqual(await vajban.check("این متن درست است."), []);
    assert.deepEqual(await vajban.check(""), []);
});

test("check(): yellow with a model's confidence, blue for a recommendation", async () => {
    const issues = await vajban.check("او یک خانه دار است و این موضوع مورد بررسی قرار گرفت.");
    assert.deepEqual(brief(issues), [
        ["خانه دار", "warning", ["خانه‌دار"], "spaced-compounds"],
        ["مورد بررسی قرار گرفت", "suggestion", ["بررسی شد"], "redundant-verbs"]
    ]);
});

test("check(): a card with two answers", async () => {
    const [ra] = await vajban.check("این کتاب رو خوندم و خیلی خوشم اومد.");
    assert.deepEqual([ra.text, ra.replacements, ra.rule], ["رو", ["را", "روی"], "spoken-ra"]);
});

test("options: plural", async () => {
    const t = "کتابها را خواندم.";
    assert.deepEqual(brief(await vajban.check(t)), [["کتابها", "suggestion", ["کتاب‌ها"], "plural-ha"]]);
    assert.deepEqual(brief(await vajban.check(t, { plural: "recommended" })), brief(await vajban.check(t)));
    const apart = await vajban.check(t, { plural: "apart" });
    assert.deepEqual(brief(apart), [["کتابها", "error", ["کتاب‌ها"], "plural-ha"]]);
    assert.equal(apart[0].auto, true);
    assert.deepEqual(await vajban.check(t, { plural: "required-only" }), []);
});

test("options: colloquial and register", async () => {
    const t = "این کتاب رو خوندم و خیلی خوشم اومد.";
    assert.deepEqual(await vajban.check(t, { colloquial: true }), []);
    assert.deepEqual(brief(await vajban.check(t, { register: "formal" })).map((x) => x[0]), ["رو", "خوندم", "اومد"]);
    assert.deepEqual(brief(await vajban.check("این متن درست است.", { register: "spoken" })), [["درست است", "suggestion", ["درسته"], "may-break"]]);
    assert.deepEqual(brief(await vajban.check("متن این گزارش دیگه منتشر شد.")), []);
});

test("options: editing", async () => {
    const t = "با این وجود، آنچه که گفت مثمر ثمر بود.";
    const all = await vajban.check(t);
    assert.ok(all.some((i) => i.rule === "phrases"));
    assert.ok(!(await vajban.check(t, { editing: false })).some((i) => vajban.editingRules.includes(i.rule)));
    const some = await vajban.check(t, { editing: { phrases: false } });
    assert.ok(!some.some((i) => i.rule === "phrases"));
    assert.deepEqual(await vajban.check(t, { editing: true }), all);
    assert.deepEqual(await vajban.check(t, { editing: { phrases: true } }), all);
});

test("fix(): «درست‌کن», and the typing fixes alone", async () => {
    assert.equal((await vajban.fix(SAMPLE)).text, "او می‌رود و کتاب‌ها را می‌خواند. باوجوداین او گفت که خیلی خسته‌ام.");
    assert.equal((await vajban.fix(SAMPLE, { level: "certain" })).text, (await vajban.fix(SAMPLE)).text);
    assert.equal((await vajban.fix(SAMPLE, { level: "auto" })).text, "او می‌رود و کتاب‌ها را می‌خواند. با این وجود او گفت که خیلی خسته ام.");
    // never a yellow or blue card, never a card with two answers
    assert.equal((await vajban.fix("او یک خانه دار است و این موضوع مورد بررسی قرار گرفت.")).text, "او یک خانه دار است و این موضوع مورد بررسی قرار گرفت.");
    assert.equal((await vajban.fix("این کتاب رو خوندم.")).text, "این کتاب رو خوندم.");
    assert.deepEqual(await vajban.fix(""), { text: "", applied: [] });
});

test("fix(): digits", async () => {
    assert.equal((await vajban.fix("سال 1402 ساخته شد.")).text, "سال 1402 ساخته شد.");
    assert.equal((await vajban.fix("سال 1402 ساخته شد.", { digits: true })).text, "سال ۱۴۰۲ ساخته شد.");
});

test("fix(): `applied`, made one after another, gives the text", async () => {
    const texts = [SAMPLE, ...corpus().filter((_, i) => i % 60 === 0).map((c) => c.text)];
    for (const t of texts) {
        for (const options of [{}, { level: "auto" }, { digits: true }]) {
            const { text, applied } = await vajban.fix(t, options);
            let cur = t;
            for (const a of applied) {
                assert.equal(cur.slice(a.start, a.end), a.text);
                cur = cur.slice(0, a.start) + a.replacements[0] + cur.slice(a.end);
            }
            assert.equal(cur, text);
            if (options.level === "auto") assert.ok(applied.every((a) => a.auto));
        }
    }
});

test("issues are well formed over a sample of the corpus", async () => {
    const SEVERITIES = ["error", "warning", "suggestion"];
    for (const { text } of corpus().filter((_, i) => i % 25 === 0)) {
        let last = -1;
        for (const i of await vajban.check(text)) {
            assert.equal(text.slice(i.start, i.end), i.text);
            assert.ok(SEVERITIES.includes(i.severity));
            assert.ok(i.message && typeof i.message === "string" && !/[⁢-⁤]/.test(i.message));
            assert.ok(Array.isArray(i.replacements) && i.replacements.every((r) => typeof r === "string"));
            assert.equal(typeof i.auto, "boolean");
            if (i.auto) assert.equal(i.replacements.length, 1);
            assert.ok(i.start >= last - 1000);
            last = i.start;
        }
    }
});

test("calls at once give what calls one by one give", async () => {
    const texts = corpus().filter((_, i) => i % 97 === 0).map((c) => c.text);
    const one = [];
    for (const t of texts) one.push(await vajban.check(t, { plural: "apart" }), await vajban.check(t));
    const all = await Promise.all(texts.flatMap((t) => [vajban.check(t, { plural: "apart" }), vajban.check(t)]));
    assert.deepEqual(all, one);
});

test("invalid arguments are a TypeError", async () => {
    for (const args of [[1], [null], [undefined], ["x", { plural: "x" }], ["x", { foo: 1 }], ["x", { editing: { nope: false } }], ["x", { editing: "no" }], ["x", { colloquial: "yes" }], ["x", { level: "auto" }], ["x", "options"]]) {
        await assert.rejects(vajban.check(...args), TypeError, JSON.stringify(args));
    }
    await assert.rejects(vajban.fix("x", { level: "all" }), TypeError);
    await assert.rejects(vajban.fix("x", { digits: 1 }), TypeError);
    // a failed call does not stop the next
    assert.deepEqual(await vajban.check("این متن درست است."), []);
});

test("dist: minified, no source maps", () => {
    const dist = new URL("../dist/", import.meta.url);
    const files = readdirSync(dist, { recursive: true }).map(String);
    assert.ok(!files.some((f) => f.endsWith(".map")));
    for (const f of files.filter((f) => f.endsWith(".cjs"))) {
        const js = readFileSync(new URL(f, dist), "utf8");
        assert.ok(!/sourceMappingURL/.test(js), f);
        // (minified: the line breaks left are those inside template strings)
        assert.ok(js.length / js.split("\n").length > 150 && !/\n {4}\S/.test(js.replace(/`[^`]*`/g, "")), `${f} is not minified`);
    }
});
