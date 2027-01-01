// Writes classes.blood: which characters emphasis and links look at, as marked and marked-cjk-friendly see them. The
// pattern for East Asian ones is taken from pi's own code, in packages/extensions/pi_tui.blood.
// Run with: node packages/markdown/scripts/classes.mjs
import { readFileSync, writeFileSync } from "node:fs";

const bundle = readFileSync(new URL("../../extensions/pi_tui.blood", import.meta.url), "utf8");
const START = "gn=new RegExp(";
const from = bundle.indexOf(START) + START.length;
const eastAsian = new RegExp((0, eval)(bundle.slice(from, bundle.indexOf(',"u")', from))), "u");
const script =
	"[\\p{Script_Extensions=Han}\\p{Script_Extensions=Hiragana}\\p{Script_Extensions=Katakana}" +
	"\\p{Script_Extensions=Hangul}\\p{Script_Extensions=Bopomofo}]";
const endsLink = new RegExp(`(?:(?=\\p{Punctuation})${script}|[，．：；！？（）［］｛｝“”‘’…—])`, "u");
const tests = [/[\p{P}\p{S}]/u, /\s/u, eastAsian, endsLink, /[\p{L}\p{N}]/u];

const runs = [];
let last = -1;
for (let code = 0; code < 0x110000; code++) {
	const isHalf = code >= 0xd800 && code < 0xe000;
	const flags = isHalf ? 0 : tests.reduce((sum, test, i) => sum | (test.test(String.fromCodePoint(code)) ? 1 << i : 0), 0);
	if (flags !== last) runs.push(code * 32 + flags);
	last = flags;
}

const rows = [];
for (let i = 0; i < runs.length; i += 12) rows.push(`    ${runs.slice(i, i + 12).join(", ")},`);
const target = new URL("../classes.blood", import.meta.url);
const head = readFileSync(target, "utf8").split("const KINDS")[0];
writeFileSync(target, `${head}const KINDS: [u64; ${runs.length}] = [\n${rows.join("\n")}\n];\n`);
