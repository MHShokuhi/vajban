/**
 * The public API: options, one call at a time, and the engine and lexicon loaded on first use. The engine (dist/engine.cjs:
 * the site's rules and pipeline, src/page.ts) is required only when needed, so importing the package costs nothing.
 */
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import type { CheckOptions, FixOptions, FixResult, Issue, EditingRule, OcrKind, OcrFixOptions, OcrFixResult, OcrSuspect } from "../types/index";
import type * as Engine from "./page";
import type { Settings } from "../../web/src/lint-setup";

declare const VAJBAN_VERSION: string;
export const version: string = VAJBAN_VERSION;

export const editingRules: readonly EditingRule[] = Object.freeze([
    "redundant-verbs", "arabic-plurals", "prepositions", "calques", "redundancy", "repeated-words",
    "long-sentences", "ra-placement", "comma-before-va", "word-choice", "phrases"
] as const);

const PLURAL = ["required-only", "recommended", "apart"];
const REGISTER = ["auto", "formal", "spoken"];
const LEVEL = ["auto", "certain"];
const CHECK_KEYS = ["plural", "colloquial", "editing", "register"];
const FIX_KEYS = [...CHECK_KEYS, "level", "digits"];

function fail(msg: string): never {
    throw new TypeError(`vajban: ${msg}`);
}
const oneOf = (name: string, v: unknown, values: string[]) => {
    if (v !== undefined && !values.includes(v as string)) fail(`${name} must be one of ${values.map((x) => JSON.stringify(x)).join(", ")}; got ${JSON.stringify(v)}`);
};
const bool = (name: string, v: unknown) => {
    if (v !== undefined && typeof v !== "boolean") fail(`${name} must be true or false; got ${JSON.stringify(v)}`);
};

/** The options as the site's settings (lint-setup.ts, Settings), after checking them. */
function toSettings(o: FixOptions | undefined, keys: string[]): Settings {
    if (o === undefined || o === null) o = {};
    if (typeof o !== "object") fail("options must be an object");
    for (const k of Object.keys(o)) if (!keys.includes(k)) fail(`unknown option ${JSON.stringify(k)} (known: ${keys.join(", ")})`);
    oneOf("plural", o.plural, PLURAL);
    oneOf("register", o.register, REGISTER);
    oneOf("level", o.level, LEVEL);
    bool("colloquial", o.colloquial);
    bool("digits", o.digits);
    const e = o.editing;
    let styleOn: Settings["styleOn"];
    if (e === false) styleOn = () => false;
    else if (e !== undefined && e !== true) {
        if (typeof e !== "object" || e === null || Array.isArray(e)) fail("editing must be true, false or an object of rule → boolean");
        for (const [rule, on] of Object.entries(e)) {
            if (!editingRules.includes(rule as EditingRule)) fail(`unknown editing rule ${JSON.stringify(rule)} (known: ${editingRules.join(", ")})`);
            bool(`editing[${JSON.stringify(rule)}]`, on);
        }
        const off = new Set(Object.entries(e).filter(([, on]) => on === false).map(([rule]) => rule));
        // as the site's checkboxes: a rule not named stays on
        if (off.size) styleOn = (id) => !off.has(id);
    }
    // lint-setup.ts DEFAULT_SETTINGS: register "auto", pluralMode "recommended"; colloquialText as the page sets it
    const s: Settings = { register: o.register ?? "auto", pluralMode: o.plural ?? "recommended", colloquialText: o.colloquial === true };
    if (styleOn) s.styleOn = styleOn;
    return s;
}

let loading: Promise<typeof Engine> | null = null;
function load(): Promise<typeof Engine> {
    loading ??= (async () => {
        // eslint-disable-next-line @typescript-eslint/no-require-imports
        const engine: typeof Engine = require("./engine.cjs");
        // the site fetches the lexicon after the page loads; here it is read before the first check, so every check has it
        const lexicon = JSON.parse(await readFile(join(__dirname, "data", "spelling-lexicon.json"), "utf8"));
        engine.loadSpellingLexicon(lexicon);
        return engine;
    })().catch((e) => {
        loading = null;
        throw e;
    });
    return loading;
}

export async function ready(): Promise<void> {
    await load();
}

// the engine keeps the page's state between its awaits (as the page does): one call at a time
let queue: Promise<unknown> = Promise.resolve();
function serial<T>(job: () => Promise<T>): Promise<T> {
    const run = queue.then(job, job);
    queue = run.catch(() => undefined);
    return run;
}

function textArg(text: unknown): string {
    if (typeof text !== "string") fail(`text must be a string; got ${text === null ? "null" : typeof text}`);
    return text;
}

export async function check(text: string, options?: CheckOptions): Promise<Issue[]> {
    textArg(text);
    const s = toSettings(options, CHECK_KEYS);
    const engine = await load();
    return serial(() => engine.checkText(text, s));
}

export async function fix(text: string, options?: FixOptions): Promise<FixResult> {
    textArg(text);
    const s = toSettings(options, FIX_KEYS);
    const engine = await load();
    return serial(() => engine.fixText(text, s, options?.level ?? "certain", options?.digits === true));
}

/** The OCR mode (1.11.0): the words of a scanned text the checker cannot read, each with what it may be. */
export async function ocr(text: string): Promise<OcrSuspect[]> {
    textArg(text);
    const engine = await load();
    return serial(async () => engine.ocrSuspects(text));
}

const OCR_KINDS: readonly OcrKind[] = ["broken", "joined", "letters", "old", "unknown"];

/** Letters that do not join the letter after them: a word may end in them with no space and look apart. */
const NON_JOINING = new Set("اآأإٱدذرزژوؤۀةء");
const bare = (s: string) => s.replace(/[\s\u200C]/g, "");
/** The separator after each letter: "" (none), "z" (ZWNJ) or " " (space). */
function separators(s: string): string[] {
    const out: string[] = [];
    for (const ch of s) {
        if (/\s/.test(ch)) out[out.length - 1] = " ";
        else if (ch === "\u200C") {
            if (out[out.length - 1] !== " ") out[out.length - 1] = "z";
        } else out.push("");
    }
    return out;
}
/**
 * A suggestion a careful fix may make (1.12.0): only spaces and ZWNJs moved, and no two letters that join in the text
 * set apart: what OCR does is lose a space where the letters do not join («ازارتباط»، «راکه»); two letters that join are
 * more likely the printed spelling («منکه»، «بقدرکافی») or a wrong guess («بهمین» → «به مین») than OCR's.
 */
function carefulOk(from: string, to: string): boolean {
    const letters = [...bare(from)];
    if (letters.join("") !== bare(to)) return false;
    const a = separators(from);
    const b = separators(to);
    return letters.every((ch, i) => i === letters.length - 1 || a[i] !== "" || b[i] === "" || NON_JOINING.has(ch));
}

/**
 * The OCR mode's fixes (1.12.0): the suggestions of the suspects of the given kinds (by default the sure ones, words
 * run together and words cut by a space, carefully) put in the text; the others left for a model or a reader. Then
 * (1.13.0) the fixes the site makes by itself (`fix(text, { level: "auto" })`: spaces around punctuation, «می»,
 * «ها», ZWNJs, Arabic «ي/ك», errors wrong in every context), unless `spelling: false`.
 */
export async function ocrFix(text: string, options?: OcrFixOptions): Promise<OcrFixResult> {
    textArg(text);
    bool("loose", options?.loose);
    bool("spelling", options?.spelling);
    const loose = options?.loose === true;
    const asked = options?.kinds ?? ["joined", "broken"];
    if (!Array.isArray(asked) || asked.some((k) => !OCR_KINDS.includes(k))) throw new TypeError(`vajban: kinds: an array of ${OCR_KINDS.join(", ")}`);
    const kinds = new Set<OcrKind>(asked);
    const applied: OcrSuspect[] = [];
    const skipped: OcrSuspect[] = [];
    let out = text;
    // from the end, so the offsets before each change stay true
    for (const s of [...(await ocr(text))].reverse()) {
        // careful (the default): one guess only, only the spacing, no joined letters set apart
        if (kinds.has(s.kind) && s.suggestions.length && (loose || (s.suggestions.length === 1 && carefulOk(s.text, s.suggestions[0])))) {
            out = out.slice(0, s.start) + s.suggestions[0] + out.slice(s.end);
            applied.unshift(s);
        } else skipped.unshift(s);
    }
    if (options?.spelling === false) return { text: out, applied, skipped, spelling: [] };
    const f = await fix(out, { level: "auto" });
    return { text: f.text, applied, skipped, spelling: f.applied };
}
