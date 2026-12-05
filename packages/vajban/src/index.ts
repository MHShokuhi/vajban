/**
 * The public API: options, one call at a time, and the engine and lexicon loaded on first use. The engine (dist/engine.cjs:
 * the site's rules and pipeline, src/page.ts) is required only when needed, so importing the package costs nothing.
 */
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import type { CheckOptions, FixOptions, FixResult, Issue, EditingRule, OcrSuspect } from "../types/index";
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
