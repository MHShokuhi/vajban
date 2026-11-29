// The bot's words, shared by the handlers.
import { fix } from "./vajban.js";

export const WELCOME =
    "سلام! من واج‌بانم 🌿\n\n" +
    "متن فارسی‌تان را بفرستید تا غلط‌های قطعی املا و نگارشش را بر پایهٔ «دستور خطّ فارسی» فرهنگستان درست کنم.\n\n" +
    "در هر چتی هم می‌توانید بنویسید ‎@vajban_bot‎ و بعد متنتان، تا نسخهٔ درست‌شده را بفرستید.\n\n" +
    "برای دیدن همهٔ پیشنهادها با توضیح: vajban.com";

const MAX = 3500; // a Telegram message holds 4096 characters
const SHOW = 10;

const ZWNJ = "‌";
const arabicLetters = (s) => s.replace(/[يى]/g, "ی").replace(/ك/g, "ک");
const arabicDigits = (s) => s.replace(/[٠-٩]/g, (d) => String.fromCharCode(d.charCodeAt(0) + 0x6f0 - 0x660));
const noJoiners = (s) => s.replace(/[‌‍​⁠﻿ـ\s]/g, "");

/** Why a change that looks the same was made, in a few words; "" when the change can be seen. */
function hidden(from, to) {
    const why = [];
    let a = from;
    if (arabicLetters(a) !== a) {
        const y = /[يى]/.test(a), k = /ك/.test(a);
        why.push(y && k ? "ی و ک عربی" : y ? "ی عربی" : "ک عربی");
        a = arabicLetters(a);
    }
    if (arabicDigits(a) !== a) {
        why.push("رقم عربی");
        a = arabicDigits(a);
    }
    if (a !== to && noJoiners(a) === noJoiners(to)) {
        const z = (s) => (s.match(/‌/g) ?? []).length;
        why.push(z(to) > z(a) ? "نیم‌فاصله" : z(to) < z(a) ? "نیم‌فاصلهٔ اضافه" : /ـ/.test(a) ? "کشیده" : "فاصله");
        a = to;
    }
    return a === to ? why.join("، ") : "";
}

/** The changed stretches between two texts, word by word (a longest common subsequence of their words). */
function changes(before, after) {
    const A = before.split(/(?<=\s)|(?=\s)/), B = after.split(/(?<=\s)|(?=\s)/);
    const n = A.length, m = B.length;
    const L = Array.from({ length: n + 1 }, () => new Uint16Array(m + 1));
    for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) L[i][j] = A[i] === B[j] ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1]);
    // hunks [from, to, the unchanged text before it]. Hunks with only spaces between them form a run; a run with a word
    // added or removed is one change («خانه ی ما ،» ← «خانۀ ما،»), any other run stays word by word («اين» ← «این»).
    const raw = [];
    let i = 0, j = 0, a = "", b = "", gap = "";
    const flush = () => {
        if (a || b) raw.push([a, b, gap]), (gap = "");
        a = b = "";
    };
    while (i < n || j < m) {
        if (i < n && j < m && A[i] === B[j]) { flush(); gap += A[i]; i++; j++; }
        else if (j < m && (i === n || L[i][j + 1] >= L[i + 1][j])) b += B[j++];
        else a += A[i++];
    }
    flush();
    const out = [];
    for (let k = 0; k < raw.length; ) {
        let e = k + 1;
        while (e < raw.length && /^\s*$/.test(raw[e][2])) e++;
        const run = raw.slice(k, e);
        if (run.length > 1 && run.some(([x, y]) => !x.trim() || !y.trim()))
            out.push(...byLetters(run.map(([x], q) => (q ? run[q][2] : "") + x).join(""), run.map(([, y], q) => (q ? run[q][2] : "") + y).join("")));
        else for (const [x, y] of run) out.push([x, y]);
        k = e;
    }
    return out.map(([x, y]) => [x.trim() || x, y.trim() || y]);
}

/** A run whose words were added or removed, cut into whole-word changes by a letter-level comparison:
 *  «خانه ی ما ،» ← «خانۀ ما،» gives «خانه ی» ← «خانۀ» and «ما ،» ← «ما،». */
function byLetters(x, y) {
    if (x.length * y.length > 250_000) return [[x, y]];
    const n = x.length, m = y.length;
    const L = Array.from({ length: n + 1 }, () => new Uint16Array(m + 1));
    for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) L[i][j] = x[i] === y[j] ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1]);
    const hunks = [];
    let i = 0, j = 0, h = null;
    while (i < n || j < m) {
        if (i < n && j < m && x[i] === y[j]) { if (h) hunks.push(h), (h = null); i++; j++; continue; }
        h ??= [i, i, j, j];
        if (i < n && (j === m || L[i + 1][j] >= L[i][j + 1])) h[1] = ++i;
        else h[3] = ++j;
    }
    if (h) hunks.push(h);
    // out to whole words (the letters around a hunk are the same in both texts), then join what touches
    const words = [];
    for (let [a0, a1, b0, b1] of hunks) {
        while (a0 > 0 && b0 > 0 && !/\s/.test(x[a0 - 1])) a0--, b0--;
        while (a1 < n && b1 < m && !/\s/.test(x[a1])) a1++, b1++;
        const last = words[words.length - 1];
        if (last && a0 <= last[1]) (last[1] = Math.max(last[1], a1)), (last[3] = Math.max(last[3], b1));
        else words.push([a0, a1, b0, b1]);
    }
    return words.map(([a0, a1, b0, b1]) => [x.slice(a0, a1), y.slice(b0, b1)]);
}

const visible = (s) => (/^\s+$/.test(s) ? "فاصله" : s.replace(/\n/g, "⏎"));

/** The fixed text and a short note of what changed, or null when nothing certain was wrong. */
export async function fixed(text) {
    const source = text.slice(0, MAX);
    const r = await fix(source);
    if (!r.applied.length || r.text === source) return null;
    const list = changes(source, r.text).map(([from, to]) => {
        const why = hidden(from, to);
        return `«${visible(from)}» ← «${visible(to)}»${why ? ` (${why})` : ""}`;
    });
    const more = list.length > SHOW ? `\n… و ${list.length - SHOW} مورد دیگر` : "";
    return { text: r.text, note: `${list.length} اصلاح:\n${list.slice(0, SHOW).join("\n")}${more}` };
}
