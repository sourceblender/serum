// Texts for every format, with whether pi accepts them: half accepted, half refused.
// Usage: node --experimental-strip-types formats.ts SEED COUNT_PER_FORMAT OUT
import { writeFileSync } from "node:fs";
import { formats } from "./src/formats/index.ts";
let state = Number(process.argv[2]) >>> 0;
const count = Number(process.argv[3]);
const random = () => { state = (state + 0x6d2b79f5) >>> 0; let t = state; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const pick = <T>(all: ArrayLike<T>): T => all[Math.floor(random() * all.length)];

const times = ["23:59:60Z", "08:30:06.283185Z", "15:59:60.123-08:00", "12:00:00+01:00", "00:29:60+00:30", "01:29:60+01:30", "24:00:00Z", "12:00:00", "12:60:00z", "12:00:00+24:00", "12:00:00.Z", "12:00:00+0100"];
const dates = ["2020-02-29", "2021-02-29", "1900-02-29", "2000-02-29", "2024-04-31", "0000-12-31", "2024-13-01", "2024-1-01", "2024-00-10"];
const ip4 = ["127.0.0.1", "255.255.255.255", "256.1.1.1", "01.2.3.4", "1.2.3", "0x7f.1", "1.2.3.4.5", "999"];
const ip6 = ["::1", "::", "1:2:3:4:5:6:7:8", "1::8", "::ffff:192.168.0.1", "1:2:3:4:5:6:1.2.3.4", "2001:DB8::a", "1::2::3", "12345::", "::1%eth0", "1:2:3:4:5:6:7::", "::2:3:4:5:6:7:8"];
const hosts = ["example.com", "a-b.c", "-a.com", "a-.com", "xn--4gbwdl.xn--wgbh1c", "xn--X", "ab--cd.e", "a".repeat(63) + ".b", "a".repeat(64), "a..b", "a.", "xn--ihqwcrb4cv8a8dqg056pqjye", "XN--NXASMQ6B", "xn--0ca24w", "1.2", "a_b.c"];
const idn = ["실례.테스트", "l·l", "a·l", "α͵β", "א׳ב", "א״", "क्‌ष", "क्‍ष", "a‌b", "بي‌بي", "・ア", "・a", "〮한", "ـa", "߷a", "ΐ", "e\u0301.com", "ＡＢ.com", "a。b", "a．b", "a｡b", "ا٠b", "א1a", "אa", "1א", "א.b", "א.1b", "ا٠1", "ß.de", "ς", "a\u00adb", "̀a", "日本.jp", "ü".repeat(50), "ü".repeat(60), "🐲.com", "xn--a.ü", "܀ܐ", "ހ", "〇", "。", "xn--mgba.ß", "ẹ̀", "각", "\u1100\u1161\u11a8", "q\u0323\u0307", "q\u0307\u0323"];
const mails = ["a@b.c", "\"a b\"@c.d", "a.b@c", ".a@b", "a..b@c", "a@[127.0.0.1]", "a@[IPv6:::1]", "a@[256.0.0.1]", "A+b@C-d.e", "a@-b", "a@b-", "a@", "\"a\\\"b\"@c", "\"é\"@c.d", "ſ@b.c", "a@K.c", "a\n@b", "te~st@x.y"];
const uris = ["http://a.b/c?d#e", "http://u:p@h:80/p", "urn:a:b", "//h/p", "/a/b", "a/b:c", "a:b", "?q", "#f", "", "http://[::1]/", "http://[v1.a:b]/", "http://[v1.]/", "HTTP://EXAMPLE.com", "mailto:a@b.c", "http:// a", "http://a%20b/c", "a%zzb", "%41", "http//e.com", "file:///c:/x", "http://a:99999/", "http://256.1.1.1/", "http://1.2.3/", "http://a/<b>", "http://ü.de/ß?ñ#ö", "\\\\a\\b", "tel:+1-2", "ldap://[2001:db8::7]/c=GB?o?o", "http://", "http:", "https:a", "a://", "http://a@b@c/", "data:,x", "http://xn--a/", "http://a..b/", "http://%zz/", "http://a^b/", "x://a b", "http://[1:2]/", "http://0x7f.1/", "ws://a:/", "http://\u00ad/", "a:/b/../c", "http://a\u3002b/"];
const pointers = ["", "/a/b", "/a~0b~1c", "/~", "/~2", "a", "/a//b", "#", "#/a%20b", "#/a%2", "#a", "0", "1/a", "01/a", "0#", "120/f~0", "-1/a", "0##", "/é", "#/~0~1", "#/~"];
const templates = ["http://e.com/{a}", "{+a,b:3}", "{/a*}", "{?x,y}", "{a.b}", "{a:0}", "{a:10000}", "{", "}", "{}", "{a*b}", "a%20b", "a%2", "{%41}", "{a b}", "é{x}", "<a>", "{#a}", "{a,}", "ſ{ſ}"];
const patterns = ["^a+$", "(?<a>x)\\k<a>", "[a-z]", "[z-a]", "a{1,2}", "a{2,1}", "\\d{3}-?", "(?=a)b", "(?=a)*", "(?<=a)b", "(?i:a)", "(?i-s:a)", "(?ii:a)", "\\p{L}", "\\p{Script=Greek}", "\\p{greek}", "\\u{1F432}", "\\ud83d\\udc32", "[\\w-a]", "a**", "a+?", "(a", "a)", "[a", "\\", "\\a", "\\1(a)", "\\2(a)", "(?P<a>x)", "(?<a>x)|(?<a>y)", "(?<a>x)(?<a>y)", "{", "}", "]", "\\cA", "\\c1", "\\0", "\\01", "[\\b\\-]", "\\-", "|", "()", "(?:)", "[]", "[^]", "\\x4", "\\x41", "(?<é>a)", "(?<1>a)", "(?<\\u0061>)", "\\p{gc=Lu}", "\\P{ASCII}", "a|*", "$^", "\\b+", "(?!a)", "\\k<b>", "((?<a>x)|(?<a>y))z", "((?<a>x)|(?<a>y))(?<a>z)"];
const uuids = ["2eb8aa08-aa98-11ea-b4aa-73b441d16380", "2EB8AA08-AA98-11EA-B4AA-73B441D16380", "2eb8aa08aa9811eab4aa73b441d16380", "2eb8aa08-aa98-11ea-b4aa73b441d16380"];
const durations = ["P4DT12H30M5S", "P4Y", "PT0S", "P1M", "PT1M", "P4W", "P", "PT", "P1YT", "P1Y2W", "P2D1Y", "P1D2H", "PT1D", "P1Y1D", "P1Y2M3DT4H5M6S", "p1y"];
const seeds: Record<string, string[]> = {
	date: dates, time: times, "date-time": dates.flatMap((d) => times.slice(0, 6).map((t) => d + pick("Tt ") + t)), duration: durations, email: mails, "idn-email": [...mails, ...idn.map((h) => `ü@${h}`)],
	hostname: hosts, "idn-hostname": [...hosts, ...idn, ...idn], ipv4: ip4, ipv6: ip6, uri: [...uris, ...ip6.map((a) => `http://[${a}]/x`)], "uri-reference": [...uris, ...ip4.map((a) => `//${a}:1`)], iri: uris, "iri-reference": uris, url: uris,
	uuid: uuids, "json-pointer": pointers, "json-pointer-uri-fragment": pointers, "relative-json-pointer": pointers, "uri-template": templates, regex: patterns,
};
const extra = Array.from("aZ09-._~:/?#[]@!$&'()*+,;=%{}|\\^`<>\" \n\u0000\u007fTtZzPxnké·ü×٣٠ߊאب्\u200c\u200d・ア漢ſK🐲\u0301\u0345\u00ad。");
// Serum's URL parser doesn't check writing direction or joiners in a host (docs/CLONE-MAP.md).
const plain = extra.filter((c) => !/[\u0590-\u08ff\u200c\u200d]/u.test(c));
function mutate(text: string, other: string, extra: string[]): string {
	const c = Array.from(text), at = Math.floor(random() * (c.length + 1)), n = 1 + Math.floor(random() * 2);
	switch (Math.floor(random() * 8)) {
		case 0: c.splice(at, n); break;
		case 1: c.splice(at, 0, pick(extra)); break;
		case 2: c.splice(at, 1, pick(extra)); break;
		case 3: if (c.length) c.splice(at, 0, pick(c)); break;
		case 4: { const o = Array.from(other), from = Math.floor(random() * o.length); c.splice(at, n, ...o.slice(from, from + 1 + Math.floor(random() * 6))); break; }
		case 5: if (at + 1 < c.length) [c[at], c[at + 1]] = [c[at + 1], c[at]]; break;
		case 6: if (c.length) c[at % c.length] = pick("0123456789"); break;
		default: return random() < 0.5 ? text + other : text.toUpperCase();
	}
	return c.join("");
}
const lines = Object.entries(formats).map(([format, check]) => {
	const yes = new Set<string>(), no = new Set<string>(), pool = [...seeds[format]];
	const add = (text: string) => { if (/\p{Cs}/u.test(text)) return; (check(text) ? yes : no).add(text); };
	pool.forEach(add);
	for (let i = 0; i < count * 40 && (yes.size < count / 2 || no.size < count / 2); i++) {
		let text = random() < 0.5 && yes.size ? pick([...yes].slice(-200)) : pick(pool);
		for (let k = 1 + Math.floor(random() * 2); k > 0; k--) text = mutate(text, pick(pool), ["url", "iri", "iri-reference"].includes(format) ? plain : extra);
		if (text.length < 300 && (check(text) ? yes : no).size < count / 2) add(text);
	}
	return JSON.stringify({ format, valid: [...yes], invalid: [...no] });
});
writeFileSync(process.argv[4], `${lines.join("\n")}\n`);
