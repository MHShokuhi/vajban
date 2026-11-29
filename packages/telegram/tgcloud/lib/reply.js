// The bot's words, shared by the handlers.
import { fix } from "./vajban.js";

export const WELCOME =
    "سلام! من واج‌بانم 🌿\n\n" +
    "متن فارسی‌تان را بفرستید تا غلط‌های قطعی املا و نگارشش را بر پایهٔ «دستور خطّ فارسی» فرهنگستان درست کنم.\n\n" +
    "در هر چتی هم می‌توانید بنویسید ‎@vajban_bot‎ و بعد متنتان، تا نسخهٔ درست‌شده را بفرستید.\n\n" +
    "برای دیدن همهٔ پیشنهادها با توضیح: vajban.com";

const MAX = 3500; // a Telegram message holds 4096 characters

/** The fixed text and a short note of what changed, or null when nothing certain was wrong. */
export async function fixed(text) {
    const r = await fix(text.slice(0, MAX));
    if (!r.applied.length) return null;
    const shown = r.applied.slice(0, 8).map((i) => `«${i.text}» ← «${i.replacements[0] ?? ""}»`);
    const more = r.applied.length > 8 ? `\n… و ${r.applied.length - 8} مورد دیگر` : "";
    return { text: r.text, note: `${r.applied.length} اصلاح:\n${shown.join("\n")}${more}` };
}
