# واج‌بان (vajban)

<div dir="rtl">

**واج‌بان، نگهبان سخن:** بررسی و اصلاح املای فارسی بر پایهٔ **دستور خطّ فارسی** و **فرهنگ املایی** فرهنگستان زبان و ادب فارسی. این بسته موتور همان سایت [vajban.com](https://vajban.com) است، برای Node.js: همان قاعده‌ها، همان رنگ‌ها (قرمز، زرد، آبی)، همان پیام‌های فارسی و همان «درست‌کن». نسخهٔ بسته همیشه با نسخهٔ سایت یکی است.

- **غلط قطعی** (قرمز): کتاب می‌گوید غلط است، مثل «ي» عربی، «کتاب ها» با فاصله، «با این وجود».
- **شاید غلط** (زرد): نویسنده تصمیم می‌گیرد، مثل حدس مدل آماری یا غلط تایپی احتمالی.
- **پیشنهاد** (آبی): غلط نیست، توصیه است.

**حریم خصوصی:** همه‌چیز روی دستگاه خودتان اجرا می‌شود. متن به هیچ جا فرستاده نمی‌شود و بسته به شبکه وصل نمی‌شود.

## نصب

```sh
npm install vajban
```

نیازمند Node.js ۲۲ یا بالاتر است. بسته هیچ وابستگی‌ای ندارد.

## استفاده در کد

</div>

```js
import { check, fix } from "vajban"; // یا: const { check, fix } = require("vajban");

const issues = await check("او ميرود و کتاب ها را مي خواند.");
```

<div dir="rtl">

خروجی (بخشی از آن):

</div>

```json
[
  {
    "start": 3,
    "end": 8,
    "text": "ميرود",
    "severity": "error",
    "message": "«ي» حرف عربی است؛ باید «ی» فارسی نوشته شود",
    "rule": "normalize-characters",
    "source": "دستور خط، جدول‌های ۱ و ۲ (نشانه‌های خط فارسی)، ص ۲۹–۳۳",
    "replacements": ["میرود"],
    "auto": true
  },
  {
    "start": 11,
    "end": 18,
    "text": "کتاب ها",
    "severity": "error",
    "message": "«ها»ی جمع با فاصلۀ کامل نوشته نمی‌شود",
    "rule": "plural-ha",
    "source": "دستور خط، «ها (نشانۀ جمع)»، ص ۴۰",
    "replacements": ["کتاب‌ها"],
    "auto": true
  }
]
```

```js
const { text } = await fix("او ميرود و کتاب ها را مي خواند. با این وجود خسته ام.");
// "او می‌رود و کتاب‌ها را می‌خواند. باوجوداین خسته‌ام."

await fix("او ميرود و کتاب ها را مي خواند. با این وجود خسته ام.", { level: "auto" });
// { text: "او می‌رود و کتاب‌ها را می‌خواند. با این وجود خسته ام.", applied: [...] }
```

<div dir="rtl">

- `check(text, options?)` همهٔ کارت‌های سایت را برمی‌گرداند. `auto: true` یعنی سایت این یکی را بی‌پرسش (با «اصلاح خودکار») درست می‌کند.
- `fix(text, options?)` همان کاری را می‌کند که «درست‌کن» سایت بعد از چسباندن متن: اصلاح‌های خودکار تایپی و سپس همهٔ غلط‌های قطعی. هیچ‌وقت کارت زرد یا آبی، و هیچ‌وقت کارتی را که دو جواب دارد، اعمال نمی‌کند. با `level: "auto"` فقط اصلاح‌های خودکار تایپی.
- `ocr(text)` برای متن OCR: فقط کلمه‌های مشکوک، هرکدام با دسته و حدسی برای درستش ([متن OCR](#متن-ocr-کتاب-و-صفحهٔ-اسکن‌شده) را ببینید). متن را تغییر نمی‌دهد.
- `ready()` اختیاری است: قاعده‌ها و واژه‌نامه را از پیش بار می‌کند (کمتر از یک ثانیه).

## خط فرمان

</div>

```sh
npx vajban notes.txt          # بررسی
npx vajban --fix notes.txt    # «درست‌کن»، در خود فایل
cat notes.txt | npx vajban    # از ورودی استاندارد
```

```text
notes.txt
  1:4   error      normalize-characters  ميرود → میرود
        «ی» عربی ← «ی» فارسی
        «ي» حرف عربی است؛ باید «ی» فارسی نوشته شود
        دستور خط، جدول‌های ۱ و ۲ (نشانه‌های خط فارسی)، ص ۲۹–۳۳
  1:12  error      plural-ha             کتاب ها → کتاب‌ها
        «ها»ی جمع با فاصلۀ کامل نوشته نمی‌شود
        دستور خط، «ها (نشانۀ جمع)»، ص ۴۰
  1:23  error      normalize-characters  مي → می
        «ی» عربی ← «ی» فارسی
        «ي» حرف عربی است؛ باید «ی» فارسی نوشته شود
        دستور خط، جدول‌های ۱ و ۲ (نشانه‌های خط فارسی)، ص ۲۹–۳۳
  2:1   error      phrases               با این وجود → باوجوداین
        «با این وجود» نادرست است؛ «باوجوداین»، «با این همه» یا «با این وصف»
        نگارش و ویرایش، احمد سمیعی گیلانی، ص ۱۵۵
  2:18  error      copula-attachment     خسته ام → خسته‌ام
        «ام» پس از «ه»ی غیرملفوظ با نیم‌فاصله نوشته می‌شود: «خسته‌ام»
        دستور خط، «مجموعۀ ام، ای، است، ایم، اید، اند»، ص ۴۲

5 errors, 0 warnings, 0 suggestions
```

<div dir="rtl">

اگر غلط قطعی پیدا شود، کد خروج ۱ است (برای CI). همهٔ گزینه‌ها: `npx vajban --help`.

## متن OCR (کتاب و صفحهٔ اسکن‌شده)

اصلاح کل متن OCR با قاعده‌های معمولی کار را خراب‌تر می‌کند، چون قاعده‌ها به کلمه‌ها اعتماد می‌کنند و کلمه‌های OCR جور دیگری غلط‌اند. حالت `--ocr` چیزی را عوض نمی‌کند. فقط کلمه‌هایی را فهرست می‌کند که هیچ بخشی از واج‌بان آن‌ها را نمی‌شناسد، و کلمه‌های آشنایی که به احتمال زیاد دو کلمهٔ چسبیده‌اند («راکه»)، با چند کلمهٔ پیش و پس از آن‌ها و حدسی برای درستشان. بیشتر متن OCR درست است، پس فهرست کوتاه است و می‌شود فقط همین‌ها را برای یک مدل قوی فرستاد.

</div>

```sh
npx vajban --ocr book.txt                       # فهرست کلمه‌های مشکوک
npx vajban --ocr --json book.txt                # همراه با متن اطراف، برای فرستادن به مدل
npx vajban --ocr --kinds broken,letters,unknown book.txt
```

```text
book.txt
  1:50  joined   راکه → را که
        چسبیده: …یکی از این پیش آمدها می‌پردازم، آنچه راکه ازارتباط وقایع در نظرم مانده بنویسم.…
  1:55  joined   ازارتباط → از ارتباط
        چسبیده: …از این پیش آمدها می‌پردازم، آنچه راکه ازارتباط وقایع در نظرم مانده بنویسم. ولی…
  2:5   joined   یادگارچشمهای → یادگار چشمهای
        چسبیده: …وقایع در نظرم مانده بنویسم. ولی یادگارچشمهای جادوثی یا شرارهٔ کشندهٔ چشمهایش در…
  2:18  letters  جادوثی → جادویی
        حرف: …در نظرم مانده بنویسم. ولی یادگارچشمهای جادوثی یا شرارهٔ کشندهٔ چشمهایش در زندگی من…
  3:29  broken   شرو ع → شروع
        شکسته: …من ماند. بعضی هستند که از بیست سالگی شرو ع بجان کندن می‌کنند.…

5 suspect words: 1 broken, 3 joined, 1 letters
```

<div dir="rtl">

پنج دسته:

- `broken` (شکسته): کلمه‌ای که فاصله وسطش افتاده: «شرو ع» ← «شروع»، «جلور فتم» ← «جلو رفتم»؛
- `joined` (چسبیده): کلمه‌هایی که فاصلهٔ بینشان افتاده: «ازارتباط» ← «از ارتباط»، «راکه» ← «را که»؛ یا به جای فاصله نیم‌فاصله گرفته‌اند: «حمامی‌که» ← «حمامی که»؛
- `letters` (حرف): حرف‌هایی که OCR با هم اشتباه می‌گیرد («جادوثی» ← «جادویی»، «چراع» ← «چراغ»)، «س» اضافه («خسودم» ← «خودم») و حرف آخرِ افتاده («ترسنا» ← «ترسناک»)؛
- `old` (املای قدیم): «ب» چسبیده و کلمه‌های چسبیده، آن‌طور که کتاب‌های چاپ قدیم می‌نوشتند («بدیوار»، «یکنفر»): احتمالاً غلط OCR نیست؛
- `unknown` (ناشناخته): چیزی پیدا نشد؛ کلمهٔ نادر، نام، یا کلمه‌ای که OCR بیش از حد خرابش کرده. کار مدل همین‌جاست.

پیشنهادها حدس‌اند و باید در متن سنجیده شوند. در کد: `await ocr(text)`، و در MCP ابزار `find_ocr_errors`.

## استفاده در هوش مصنوعی (MCP)

واج‌بان یک سرور MCP هم دارد تا Claude، Cursor، VS Code و هر برنامهٔ هوش مصنوعی دیگری که MCP را می‌شناسد، متن فارسی را با همین موتور بررسی و اصلاح کند. همه‌چیز روی کامپیوتر خودتان اجرا می‌شود و متن جایی فرستاده نمی‌شود. Node.js 22 یا بالاتر لازم است.

در تنظیمات MCP برنامه (مثلاً `claude_desktop_config.json` یا `.cursor/mcp.json`):

```json
{
  "mcpServers": {
    "vajban": { "command": "npx", "args": ["-y", "vajban", "mcp"] }
  }
}
```

در Claude Code: `claude mcp add vajban -- npx -y vajban mcp`

سه ابزار می‌دهد:

- `check_persian_text`: همهٔ ایرادها با رنگ (قرمز، زرد، آبی)، توضیح فارسی، منبع کتاب و پیشنهاد اصلاح؛
- `fix_persian_text`: متن اصلاح‌شده، مثل «درست‌کن» سایت (فقط اصلاح‌های قطعی)، با فهرست تغییرها؛
- `find_ocr_errors`: برای متن OCR، فقط کلمه‌های مشکوک با متن اطرافشان، تا مدل فقط همان‌ها را اصلاح کند.

## تنظیم‌ها

همان تنظیم‌های سایت، با همان پیش‌فرض‌ها:

| گزینه | مقدار | پیش‌فرض | معنا |
| --- | --- | --- | --- |
| `plural` | `"required-only"`، `"recommended"`، `"apart"` | `"recommended"` | «ها»ی جمع: فقط جاهای الزامی، پیشنهاد جدانویسی، همیشه جدا |
| `colloquial` | `true`، `false` | `false` | «کل متن محاوره‌ای است» |
| `editing` | `true`، `false`، یا `{ "phrases": false, … }` | `true` | ویرایش زبانی (همه، هیچ، یا تک‌تک قاعده‌ها) |
| `register` | `"auto"`، `"formal"`، `"spoken"` | `"auto"` | گونهٔ متن، جمله‌به‌جمله (سایت همیشه `"auto"`) |
| `level` (فقط `fix`) | `"certain"`، `"auto"` | `"certain"` | «درست‌کن»، یا فقط اصلاح‌های خودکار |
| `digits` (فقط `fix`) | `true`، `false` | `false` | «همۀ عددها»: عددها با رقم فارسی |

## دقت

دقت سایت روی آزمونی قفل‌شده از متن‌های واقعی سنجیده و منتشر می‌شود: [vajban.com/about#accuracy](https://vajban.com/about#accuracy). این بسته همان نتیجه‌ها را می‌دهد؛ آزمون برابری بسته، بیش از ۱۷۰۰ متن را هم در صفحهٔ سایت و هم در بسته بررسی می‌کند و باید همه یکی باشند.

## مجوز

- استفادهٔ **غیرتجاری** رایگان است: [PolyForm Noncommercial 1.0.0](https://polyformproject.org/licenses/noncommercial/1.0.0) (فایل `LICENSE`).
- برای استفادهٔ **تجاری** باید مجوز خرید: Berahmand@gmail.com، [berahmand.com](https://berahmand.com).
- فایل‌های داده (`dist/data`) از منابع دیگرند و مجوز خودشان را دارند (دادهٔ فرهنگستان فقط برای استفادهٔ رایگان و غیرتجاری با ذکر منبع): `THIRD_PARTY_NOTICES.md`.

</div>

---

## English

**vajban** checks and fixes Persian (Farsi) orthography by the Persian Academy's *Dastur-e Khatt-e Farsi* and *Farhang-e Emla'i*. It is the engine of [vajban.com](https://vajban.com), packaged for Node.js: the same rules, the same severities (red, yellow, blue), the same merging and conflict handling, and the same Persian messages. The package version is always the site version whose results it gives.

**Privacy:** everything runs locally. No text is sent anywhere; the package makes no network requests.

### Install

```sh
npm install vajban
```

Node.js 22 or later. No dependencies. ESM and CommonJS, with TypeScript types.

### API

```js
import { check, fix } from "vajban"; // or: const { check, fix } = require("vajban");

const issues = await check("او ميرود و کتاب ها را مي خواند.");
// [{ start: 3, end: 8, text: "ميرود", severity: "error", rule: "normalize-characters",
//    message: "«ي» حرف عربی است؛ باید «ی» فارسی نوشته شود", source: "دستور خط، … ص ۲۹–۳۳",
//    replacements: ["میرود"], auto: true }, …]

const { text, applied } = await fix("او ميرود و کتاب ها را مي خواند. با این وجود خسته ام.");
// text: "او می‌رود و کتاب‌ها را می‌خواند. باوجوداین خسته‌ام."
```

- **`check(text, options?) → Promise<Issue[]>`**: every card the site shows, in text order.
- **`fix(text, options?) → Promise<{ text, applied }>`**: what the site's «درست‌کن» makes after a paste: the silent typing fixes, then every certain (red) fix. Never a yellow or blue finding, never a red one with two answers. `applied` lists the fixes in the order they were made; each one's `start`/`end` refer to the text just before it.
- **`ocr(text) → Promise<OcrSuspect[]>`**: for OCR text, only the suspect words, each `{ start, end, text, kind, suggestions }` (see Command line). Changes nothing.
- **`ready() → Promise<void>`**: optional; loads the rules and the spelling lexicon ahead of the first call (under a second).
- **`editingRules`**, **`version`**.

An **`Issue`** is `{ start, end, text, severity, message, rule, source, replacements, auto, confidence? }`:

| Field | |
| --- | --- |
| `start`, `end`, `text` | the flagged span (UTF-16 offsets) and its text |
| `severity` | `"error"` (red: the book says it is wrong), `"warning"` (yellow: the writer judges), `"suggestion"` (blue: a recommendation) |
| `message` | the explanation, in Persian, as on the site |
| `rule`, `source` | the rule, and the book and page it follows (Persian) |
| `replacements` | each a full replacement for `text` (empty when there is no fix) |
| `auto` | the site fixes it silently while typing («اصلاح خودکار») |
| `confidence` | a statistical model's confidence in percent, when it is a model's guess |

Calls are queued internally, so concurrent calls are safe. Text is checked as given; the site only ever sees `"\n"` line breaks, so convert `"\r\n"` first (the CLI does this for you).

### Options

The site's settings, with the site's defaults:

| Option | Values | Default | |
| --- | --- | --- | --- |
| `plural` | `"required-only"`, `"recommended"`, `"apart"` | `"recommended"` | plural «ها»: only where required, recommend writing it apart, always apart |
| `colloquial` | boolean | `false` | the whole text is colloquial: spoken words are never flagged |
| `editing` | `true`, `false`, or `{ [rule]: boolean }` | `true` | language editing (ویرایش زبانی): all, none, or single rules off |
| `register` | `"auto"`, `"formal"`, `"spoken"` | `"auto"` | found per sentence (the site always uses `"auto"`) |
| `level` (`fix` only) | `"certain"`, `"auto"` | `"certain"` | «درست‌کن», or only the silent typing fixes |
| `digits` (`fix` only) | boolean | `false` | also write numbers in Persian digits («همۀ عددها») |

Invalid options throw a `TypeError`.

### Command line

```sh
npx vajban notes.txt                 # check
npx vajban --fix notes.txt           # fix in place («درست‌کن»)
npx vajban --fix --stdout notes.txt  # print the fixed text
cat notes.txt | npx vajban --json    # stdin, JSON output
```

For OCR text (a scanned book): `npx vajban --ocr book.txt` changes nothing and lists only the words no part of the checker accounts for, and known words likelier two run together, each with its kind (`broken`: cut by a space; `joined`: words run together, or a space printed as a ZWNJ; `letters`: letters OCR confuses, an «س» too many, a last letter lost; `old`: «ب» or words joined as old books print them; `unknown`: nothing found), guesses for what it may be, and the words around it, so only those need a strong model. `--json` for the list as data, `--kinds <list>` to keep some kinds; in code, `await ocr(text)`. Correcting OCR text with `--fix` makes it worse: the rules trust the words.

Options: `--fix`, `--stdout`, `--level certain|auto`, `--digits`, `--json`, `--plural <mode>`, `--colloquial`, `--register <r>`, `--no-editing`, `--editing-off <rules>`, `--ocr`, `--kinds <list>`, `--color`/`--no-color`, `--version`, `--help`. The exit status is 1 when an error (red) is found (after `--fix`: when one is left), 2 on a usage or file error, else 0. The output puts the position and severity first and each Persian part between left-to-right marks, so terminals with and without bidi support keep it in order.

### MCP server

`npx -y vajban mcp` runs a Model Context Protocol server on stdio, with three tools: `check_persian_text` (every issue,
with severity, explanation, source and replacements), `fix_persian_text` (the certain fixes, as the site's
«درست‌کن») and `find_ocr_errors` (for OCR text: only the suspect words, with the words around them). Add it to Claude Desktop, Cursor or VS Code as
`{ "mcpServers": { "vajban": { "command": "npx", "args": ["-y", "vajban", "mcp"] } } }`, or in Claude Code with
`claude mcp add vajban -- npx -y vajban mcp`. Everything runs locally.

### Accuracy

The site's accuracy is measured on a locked test of real texts and published at [vajban.com/about#accuracy](https://vajban.com/about#accuracy). The package gives the same results: its parity test runs over 1,700 texts through both the site's page and the package and requires them to be identical.

### License

- Free for **noncommercial** use under the [PolyForm Noncommercial License 1.0.0](https://polyformproject.org/licenses/noncommercial/1.0.0) (`LICENSE`).
- **Commercial** use requires a paid license: Berahmand@gmail.com, [berahmand.com](https://berahmand.com).
- The data files (`dist/data`) come from other sources and keep their own licenses (the Persian Academy's data: free noncommercial use with attribution; Wikipedia-derived data: CC BY-SA 4.0); see `THIRD_PARTY_NOTICES.md`.
