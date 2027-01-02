// Makes intl_data.blood again, in packages/extensions: what English calls time zones, currencies, units, regions and languages, and
// in which order characters are sorted. All of it is asked from Node 24's `Intl`. Run it with `node intl_data.mjs`.
import { readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

if (!process.version.startsWith("v24.")) throw new Error("this needs Node 24");
const out = {}, WINTER = Date.UTC(2027, 0, 15), SUMMER = Date.UTC(2027, 6, 15);

// --- Time zones: those with the same names share a line, `standard|daylight|generic|short names:zones`. After a zone stands the place
// that its own time is called after, when it isn't the end of its name.
const named = (timeZone, timeZoneName, at) => new Intl.DateTimeFormat("en-US", { timeZone, timeZoneName, hour: "numeric" }).formatToParts(at).find((one) => one.type === "timeZoneName").value;
const offset = (timeZone, at) => { const [, sign, h, m = 0] = /GMT(?:([+-])(\d+)(?::(\d+))?)?/.exec(named(timeZone, "shortOffset", at)); return sign ? (sign === "-" ? -1 : 1) * (h * 60 + +m) : 0; };
const lines = new Map(), zones = Intl.supportedValuesOf("timeZone");
for (const zone of zones) {
	const [cold, warm] = offset(zone, WINTER) <= offset(zone, SUMMER) ? [WINTER, SUMMER] : [SUMMER, WINTER], short = (at) => { const name = named(zone, "short", at); return /^GMT[+-]/.test(name) ? "" : name; };
	const line = [named(zone, "long", cold), named(zone, "long", warm), named(zone, "longGeneric", cold), short(cold), short(warm)], own = named(zone, "shortGeneric", cold), place = / Time$/.test(own) ? own.slice(0, -5) : undefined;
	const key = [...line, place === undefined ? own : ""].join("|");
	lines.set(key, [...lines.get(key) ?? [], place === undefined || place === zone.split("/").at(-1).replaceAll("_", " ") ? zone : `${zone}=${place}`]);
}
out.zones = [...lines].map(([line, all]) => `${line}:${all.join(";")}`);
// Other names for them.
const found = (folder, inside = "") => readdirSync(join(folder, inside), { withFileTypes: true }).flatMap((one) => one.isDirectory() ? found(folder, join(inside, one.name)) : [join(inside, one.name)]);
const others = new Map();
for (const name of found("/usr/share/zoneinfo")) {
	let real;
	try { real = new Intl.DateTimeFormat("en-US", { timeZone: name }).resolvedOptions().timeZone; } catch { continue; }
	if (real !== name && /^[A-Z]/.test(name)) others.set(real, [...others.get(real) ?? [], name]);
}
out.others = [...others].map(([real, all]) => `${real}:${all.sort().join(" ")}`).sort();

// --- Currencies: `code|symbol|narrow symbol|digits|one|several`
const part = (options, type, value = 2) => new Intl.NumberFormat("en-US", options).formatToParts(value).find((one) => one.type === type)?.value;
out.currencies = Intl.supportedValuesOf("currency").map((currency) => {
	const style = { style: "currency", currency }, symbol = part(style, "currency"), narrow = part({ ...style, currencyDisplay: "narrowSymbol" }, "currency"), digits = new Intl.NumberFormat("en-US", style).resolvedOptions().maximumFractionDigits;
	const name = (value) => part({ ...style, currencyDisplay: "name", maximumFractionDigits: 0 }, "currency", value);
	return [currency, symbol === currency ? "" : symbol, narrow === symbol ? "" : narrow, digits === 2 ? "" : digits, name(1), name(2) === `${name(1)}s` ? "" : name(2)].join("|");
});

// --- Units: `name|` and for short, narrow and long what stands around one and around several, with `#` for the number
const around = (options, value) => new Intl.NumberFormat("en-US", { style: "unit", ...options }).formatToParts(value).map((one) => one.type === "integer" ? "#" : one.value).join("");
out.units = Intl.supportedValuesOf("unit").map((unit) => [unit, ...["short", "narrow", "long"].flatMap((unitDisplay) => [1, 2].map((value) => around({ unit, unitDisplay }, value)))].join("|"));
out.per = ["short", "narrow", "long"].map((unitDisplay) => ["second", "minute", "hour", "day", "week", "month", "year", "liter", "kilometer", "mile", "meter"].map((unit) => around({ unit: `bit-per-${unit}`, unitDisplay }, 2)).join("|"));

// --- Before and after now: `unit|` and for long, short and narrow: ago one, ago several, in one, in several; then the words with `numeric: "auto"`
const UNITS = ["second", "minute", "hour", "day", "week", "month", "quarter", "year"], STYLES = ["long", "short", "narrow"];
const since = (style, numeric, value, unit) => new Intl.RelativeTimeFormat("en-US", { style, numeric }).formatToParts(value, unit).map((one) => one.type === "integer" ? "#" : one.value).join("");
out.since = UNITS.map((unit) => [unit, ...STYLES.flatMap((style) => [-1, -2, 1, 2].map((value) => since(style, "always", value, unit))), ...STYLES.flatMap((style) => [-1, 0, 1].map((value) => { const text = since(style, "auto", value, unit); return text.includes("#") ? "" : text; }))].join("|"));

// --- Names of regions, languages and scripts
const names = (type, codes) => { const all = new Intl.DisplayNames("en-US", { type, fallback: "none" }); return codes.flatMap((code) => { let name; try { name = all.of(code); } catch {} return name ? [`${code}=${name}`] : []; }); };
const letters = [..."abcdefghijklmnopqrstuvwxyz"], pairs = letters.flatMap((a) => letters.map((b) => a + b)), triples = pairs.flatMap((a) => letters.map((b) => a + b));
out.regions = names("region", [...pairs.map((one) => one.toUpperCase()), ...Array.from({ length: 1000 }, (_, i) => String(i).padStart(3, "0"))]);
const plain = names("language", [...pairs, ...triples]).filter((one) => new Intl.Locale(one.split("=")[0]).language === one.split("=")[0]);
out.languages = [...plain, ...names("language", ["en-US", "en-GB", "en-AU", "en-CA", "es-419", "es-ES", "es-MX", "fr-CA", "fr-CH", "pt-BR", "pt-PT", "de-AT", "de-CH", "nl-BE", "zh-Hans", "zh-Hant", "ro-MD", "sw-CD", "ar-001", "fa-AF"])];
out.scripts = names("script", ["Latn", "Cyrl", "Grek", "Arab", "Hebr", "Hans", "Hant", "Hani", "Jpan", "Kore", "Hang", "Hira", "Kana", "Deva", "Beng", "Thai", "Armn", "Geor", "Taml", "Telu", "Ethi", "Khmr", "Laoo", "Mymr", "Sinh", "Tibt", "Mong", "Zyyy", "Zsye"]);

// --- The order of characters. Every one is as far from the last as the number in base 36 says; before it stands `!` for another
// character, `^` for the same one with an accent and `~` for the same one in another form. `+` is a run of `!1`.
const all = new Intl.Collator("en-US"), accents = new Intl.Collator("en-US", { sensitivity: "accent" }), bases = new Intl.Collator("en-US", { sensitivity: "base" });
const LEFT_OUT = /[\p{Cn}\p{Co}\p{Script=Han}\p{Script=Hangul}\p{Script=Tangut}\p{Script=Nushu}\p{Script=Khitan_Small_Script}]/u;
const ignored = [], marks = [], letters_ = [], Z = (n) => n.toString(36);
for (let i = 0; i < 0x1ffff; i++) {
	if (i >= 0xd800 && i < 0xe000) continue;
	const one = String.fromCodePoint(i);
	if (LEFT_OUT.test(one) || one.normalize("NFKD") !== one) continue;
	(all.compare(one, "") === 0 ? ignored : bases.compare(one, "") === 0 ? marks : letters_).push(one);
}
// Those that count as two letters, like `æ`.
const latin = letters_.filter((one) => /^[\p{Script=Latin}]$/u.test(one)), simple = [..."abcdefghijklmnopqrstuvwxyz"];
const two = new Map();
for (const one of latin) for (const a of simple) if (bases.compare(one, a) > 0 && bases.compare(one, `${a}zz`) < 0) for (const b of simple) if (bases.compare(one, a + b) === 0) two.set(one, a + b);
const line = (list, isMarks) => {
	let text = "", before = 0, run = 0;
	const end = () => { if (run) text += `+${Z(run)}`; run = 0; };
	list.sort((a, b) => all.compare(a, b) || (a < b ? -1 : 1)).forEach((one, i) => {
		const at = one.codePointAt(0), last = list[i - 1], far = at - before, kind = last === undefined || (isMarks ? accents : bases).compare(last, one) !== 0 ? "!" : accents.compare(last, one) !== 0 ? "^" : all.compare(last, one) !== 0 ? "~" : "=";
		before = at;
		if (kind === "!" && far === 1) { run++; return; }
		end();
		text += kind + (far < 0 ? "-" : "") + Z(Math.abs(far));
	});
	end();
	return text;
};
out.order = [line([...letters_.filter((one) => !two.has(one)), "가"])];
out.marks = [line(marks, true)];
out.ignored = [line(ignored)];
out.two = [...two].map(([one, letters]) => `${one}${letters}${all.compare(one, letters) === 0 ? "=" : accents.compare(one, letters) === 0 ? "~" : "^"}${one.toLowerCase() === one ? "" : "!"}`);

const text = Object.entries(out).map(([name, all]) => `${name}\n${all.join("\n")}`).join("\n\n");
if (text.includes('"##')) throw new Error("it ends the text");
writeFileSync(process.env.OUT ?? join(import.meta.dirname, "../../intl_data.blood"), `/// What \`intl.blood\` has to know: names and orders in English, from Node 24's ICU. Made by \`vendor/scripts/intl_data.mjs\`; not edited by
/// hand. The data is the Unicode CLDR's, © Unicode, Inc. (\`vendor/scripts/LICENSE-unicode\`).
namespace serum.extensions

const INTL_DATA: str = r##"${text}
"##
`);
for (const [name, all] of Object.entries(out)) console.log(name, all.length, all.join("\n").length);
