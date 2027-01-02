// Draws random texts with pi's components. `test_data/pi_tui.txt` is what pi 1.12.0 makes of them.
import { Text, visibleWidth, Markdown, truncateToWidth, wrapTextWithAnsi, Input, SelectList, setCapabilities } from "@earendil-works/pi-tui";
import { getMarkdownTheme, getSelectListTheme, highlightCode } from "@earendil-works/pi-coding-agent";
export default function () {
	const pool = ["a", "hello", "world", " ", "  ", "\t", "\n", "漢字", "かな", "한글", "é", "e\u0301", "👨‍👩‍👧", "👍🏽", "🇩🇪", "❤️", "❤", "\x1b[31m", "\x1b[0m", "\x1b[1m", "\x1b]8;;http://x.y\x07", "\x1b]8;;\x07", "**", "`", "- ", "# ", "|", "---", "> ", "1. ", "```\n", "ที่นี่", "किताब", "नमस्ते", "\u200b", "①", "…", "—", "[a](http://b.c)", "averyveryverylongwordindeed", "\ud800", "ﷺ"];
	let r = 11; const rnd = (k: number) => (r = (r * 48271) % 2147483647) % k;
	const some = (n: number) => { let s = ""; for (let k = rnd(n) + 1; k--;) s += pool[rnd(pool.length)]; return s; };
	const lines: string[] = [], put = (...all: unknown[]) => lines.push(JSON.stringify(all));
	const theme = getMarkdownTheme();
	for (let i = 0; i < 90; i++) {
		// Terminals with links that can be clicked, and those without, wherever this runs.
		setCapabilities({ images: null, trueColor: true, hyperlinks: i % 2 === 0 });
		const s = some(14), w = 2 + rnd(40);
		put(s, w, visibleWidth(s), truncateToWidth(s, w), truncateToWidth(s, w, "…", true), wrapTextWithAnsi(s, w));
		put(new Text(s, rnd(3), rnd(2)).render(w + 6), new Markdown(s, rnd(2), 0, theme).render(w + 10));
	}
	for (let i = 0; i < 30; i++) {
		// Without languages whose words only a dictionary knows.
		const s = some(8).replace(/[\x1b\n\t\ud800]|[\p{Script=Han}\p{Script=Hiragana}\p{Script=Thai}]\p{M}*/gu, ""), input = new Input(); input.setValue(s);
		for (const key of ["\x1bb", "\x1b[D", "\x7f", "\x1bf", "x", "\x17"]) { input.handleInput(key); put(s, key, input.getValue()); }
		put(input.render(20));
	}
	const list = new SelectList([{ value: "a", label: "Apple", description: "red" }, { value: "b", label: "漢字 pear" }], 5, getSelectListTheme());
	list.handleInput("\x1b[B"); put(list.render(30));
	for (const lang of ["ts", "python", "bash", "json", "rust", "go", "css", "nope"]) put(highlightCode("# hi\nconst x = { \"a\": 'b', n: 12 }; // no\ndef f(a): return a\nfn main() { println!(\"x\"); }", lang));
	console.log(lines.join("\n"));
}
