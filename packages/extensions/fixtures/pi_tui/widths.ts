// Pi's tests of how text is measured and cut (MIT, see LICENSE-Pi), for an extension in Serum: `visible-width`,
// `truncate-to-width`, `tab-width`, `slice-graphemes`, `regression-regional-indicator-width`,
// `regression-overlay-cjk-boundary` and `regression-slice-by-column-ansi-order` in `packages/tui/test`.
// `sliceWithWidth` isn't exported, so it is made of `sliceByColumn` and `visibleWidth`. Left out are the cases of functions that
// extensions can't get at (`extractSegments`, `getGraphemeCellRange`, `normalizeTerminalOutput`, `compositeTuiLine`), and those that count calls.
import { CURSOR_MARKER, sliceByColumn, truncateToWidth, visibleWidth, wrapTextWithAnsi } from "@earendil-works/pi-tui";

const { assert, describe, finish, it } = (globalThis as any).testing;
const sliceWithWidth = (line: string, start: number, length: number, strict = false) => {
	const text = sliceByColumn(line, start, length, strict);
	return { text, width: visibleWidth(text) };
};

describe("visible-width: visibleWidth", () => {
	it("measures styled ASCII without counting escape sequences", () => {
		assert.strictEqual(visibleWidth("\x1b[38;5;4mhello\x1b[39m world"), 11);
		assert.strictEqual(visibleWidth("\x1b]8;;https://example.com\x07link\x1b]8;;\x07"), 4);
		assert.strictEqual(visibleWidth("\x1b]133;A\x1b\\prompt"), 6);
		assert.strictEqual(visibleWidth("\x1b_pi:c\x07cursor"), 6);
	});

	it("counts tabs as three columns in styled text", () => {
		assert.strictEqual(visibleWidth("\x1b[1ma\tb\x1b[22m"), 5);
	});

	it("measures styled non-ASCII text", () => {
		assert.strictEqual(visibleWidth("\x1b[31m日本\x1b[39m ok"), 7);
		assert.strictEqual(visibleWidth("\x1b[31m─→\x1b[39m"), 2);
	});

	it("treats unterminated escape sequences as zero-width control characters", () => {
		assert.strictEqual(visibleWidth("\x1b[31"), 3);
		assert.strictEqual(visibleWidth("a\x1b"), 1);
	});
});

describe("visible-width: visibleWidth of framed lines", () => {
	it("counts every box drawing and block element as one column", () => {
		let blocks = "";
		for (let code = 0x2500; code <= 0x259f; code++) blocks += String.fromCharCode(code);
		assert.strictEqual(visibleWidth(blocks), 160);
		assert.strictEqual(visibleWidth("╭─╮\t█░"), 8);
		assert.strictEqual(visibleWidth("\x1b]8;;https://example.com\x07│link│\x1b]8;;\x07"), 6);
	});

	it("keeps complex graphemes on the Unicode width path", () => {
		assert.strictEqual(visibleWidth("│\u0301│"), 2);
		assert.strictEqual(visibleWidth("─\u093e"), 2);
		assert.strictEqual(visibleWidth("│日本│"), 6);
		assert.strictEqual(visibleWidth("│👩‍💻│"), 4);
		assert.strictEqual(visibleWidth("│❤️│"), 4);
		assert.strictEqual(visibleWidth("café e\u0301 →"), 8);
	});
});

describe("truncate-to-width: truncateToWidth", () => {
	it("keeps output within width for very large unicode input", () => {
		const text = "🙂界".repeat(100_000);
		const truncated = truncateToWidth(text, 40, "…");

		assert.ok(visibleWidth(truncated) <= 40);
		assert.strictEqual(truncated.endsWith("…\x1b[0m"), true);
	});

	it("preserves ANSI styling for kept text and resets before and after ellipsis", () => {
		const text = `\x1b[31m${"hello ".repeat(1000)}\x1b[0m`;
		const truncated = truncateToWidth(text, 20, "…");

		assert.ok(visibleWidth(truncated) <= 20);
		assert.strictEqual(truncated.includes("\x1b[31m"), true);
		assert.strictEqual(truncated.endsWith("\x1b[0m…\x1b[0m"), true);
	});

	it("closes a BEL-terminated OSC 8 link when truncating its label", () => {
		const open = "\x1b]8;;https://example.com\x07";
		const close = "\x1b]8;;\x07";
		const text = `${open}some-longer-label-here${close}`;

		assert.strictEqual(truncateToWidth(text, 15), `${open}some-longer-${close}\x1b[0m...\x1b[0m`);
	});

	it("handles malformed ANSI escape prefixes without hanging", () => {
		const text = `abc\x1bnot-ansi ${"🙂".repeat(1000)}`;
		const truncated = truncateToWidth(text, 20, "…");

		assert.ok(visibleWidth(truncated) <= 20);
	});

	it("clips wide ellipsis safely and brackets it with resets", () => {
		assert.strictEqual(truncateToWidth("abcdef", 1, "🙂"), "");
		assert.strictEqual(truncateToWidth("abcdef", 2, "🙂"), "\x1b[0m🙂\x1b[0m");
		assert.ok(visibleWidth(truncateToWidth("abcdef", 2, "🙂")) <= 2);
	});

	it("returns the original text when it already fits even if ellipsis is too wide", () => {
		assert.strictEqual(truncateToWidth("a", 2, "🙂"), "a");
		assert.strictEqual(truncateToWidth("界", 2, "🙂"), "界");
	});

	it("pads truncated output to requested width", () => {
		const truncated = truncateToWidth("🙂界🙂界🙂界", 8, "…", true);
		assert.strictEqual(visibleWidth(truncated), 8);
	});

	it("adds a trailing reset when truncating without an ellipsis", () => {
		const truncated = truncateToWidth(`\x1b[31m${"hello".repeat(100)}`, 10, "");
		assert.ok(visibleWidth(truncated) <= 10);
		assert.strictEqual(truncated.endsWith("\x1b[0m"), true);
	});

	it("keeps a contiguous prefix instead of skipping a wide grapheme and resuming later", () => {
		const truncated = truncateToWidth("🙂\t界 \x1b_abc\x07", 7, "…", true);
		assert.strictEqual(truncated, "🙂\t\x1b[0m…\x1b[0m ");
	});
});

describe("truncate-to-width: visibleWidth", () => {
	it("counts tabs inline and skips ANSI inline", () => {
		assert.strictEqual(visibleWidth("\t\x1b[31m界\x1b[0m"), 5);
	});

	it("counts Indic conjunct spacing code points within grapheme clusters", () => {
		assert.strictEqual(visibleWidth("र्क"), 2);
		assert.strictEqual(visibleWidth("नेटवर्क"), 5);
		assert.strictEqual(visibleWidth("सर्वाधिकार सुरक्षित। ऑर्डर पर क्लिक करें"), 33);
		assert.strictEqual(visibleWidth("র্ক"), 2);
		assert.strictEqual(visibleWidth("ર્ક"), 2);
		assert.strictEqual(visibleWidth("ର୍କ"), 2);
		assert.strictEqual(visibleWidth("ర్క"), 2);
		assert.strictEqual(visibleWidth("ര്‍ക"), 2);
	});

	it("keeps ordinary combining marks zero-width", () => {
		assert.strictEqual(visibleWidth("e\u0301"), 1);
		assert.strictEqual(visibleWidth("čřžůú"), 5);
		assert.strictEqual(visibleWidth("שָׁ"), 1);
		assert.strictEqual(visibleWidth("بّ"), 1);
		assert.strictEqual(visibleWidth("རྐ"), 1);
		assert.strictEqual(visibleWidth("ᜠ᜴"), 1);
		assert.strictEqual(visibleWidth("가〮"), 2);
		assert.strictEqual(visibleWidth("가〯"), 2);
	});

	it("keeps CJK and Japanese width accounting unchanged", () => {
		assert.strictEqual(visibleWidth("网络"), 4);
		assert.strictEqual(visibleWidth("ネットワーク"), 12);
		assert.strictEqual(visibleWidth("が"), 2);
		assert.strictEqual(visibleWidth("か\u3099"), 2);
	});

	it("counts Myanmar marks that terminals allocate cells for", () => {
		assert.strictEqual(visibleWidth("ကာ"), 2);
		assert.strictEqual(visibleWidth("ကေ"), 2);
		assert.strictEqual(visibleWidth("က်"), 2);
		assert.strictEqual(visibleWidth("ကျ"), 2);
		assert.strictEqual(visibleWidth("ကြ"), 2);
		assert.strictEqual(visibleWidth("ကဳ"), 2);
		assert.strictEqual(visibleWidth("ကဴ"), 2);
		assert.strictEqual(visibleWidth("ကဵ"), 2);
		assert.strictEqual(visibleWidth("ကး"), 2);
		assert.strictEqual(visibleWidth("ကို"), 1);
		assert.strictEqual(visibleWidth("က္"), 1);
	});

	it("keeps Thai and Lao AM clusters at their normal cell width", () => {
		assert.strictEqual(visibleWidth("ำ"), 1);
		assert.strictEqual(visibleWidth("ຳ"), 1);
		assert.strictEqual(visibleWidth("กำ"), 2);
		assert.strictEqual(visibleWidth("ກຳ"), 2);
	});
});

describe("tab-width: tab width accounting", () => {
	it("keeps slice helper widths consistent with visible width", () => {
		const text = "out 192M\t.pi/skill-tests/results-ha";
		const slice = sliceWithWidth(text, 0, 10, true);

		assert.strictEqual(slice.text, "out 192M");
		assert.strictEqual(slice.width, 8);
		assert.strictEqual(visibleWidth(slice.text), slice.width);
	});

	it("does not carry cursor markers into later slices", () => {
		// Regression for #9332: APC markers are positional metadata, not persistent style.
		const line = `ab${CURSOR_MARKER}cdefghij`;

		assert.deepStrictEqual(sliceWithWidth(line, 4, 2, true), { text: "ef", width: 2 });
		assert.deepStrictEqual(sliceWithWidth(line, 6, 4, true), { text: "ghij", width: 4 });
	});

	it("continues to carry persistent styling into later slices", () => {
		// Regression for #9332: excluding APC must not disable persistent SGR styling.
		const line = "\x1b[31mabcdefghij\x1b[0m";

		assert.deepStrictEqual(sliceWithWidth(line, 4, 2, true), { text: "\x1b[31mef", width: 2 });
	});
});

describe("slice-graphemes: grapheme slicing", () => {
	it("slices box drawing, arrows and CJK by cell", () => {
		const line = "│ a → 中文 ✓ │";
		assert.deepStrictEqual(sliceWithWidth(line, 0, 6, true), { text: "│ a → ", width: 6 });
		assert.deepStrictEqual(sliceWithWidth(line, 6, 4, true), { text: "中文", width: 4 });
		assert.deepStrictEqual(sliceWithWidth(line, 7, 3, true), { text: "文", width: 2 });
	});

	it("keeps clusters that join standalone characters", () => {
		// A ZWJ joins the heart to the preceding emoji; the combining accent joins its base letter.
		const family = "x👨\u200d❤y";
		assert.strictEqual(sliceWithWidth(family, 1, 2, true).text, "👨\u200d❤");
		const accented = "→e\u0301→";
		assert.deepStrictEqual(sliceWithWidth(accented, 1, 1, true), { text: "e\u0301", width: 1 });
	});

	// #6665: Greek and Cyrillic are standalone, except the Cyrillic combining marks U+0483..U+0489.
	it("slices Greek and Cyrillic by cell and keeps Cyrillic combining marks on their base", () => {
		assert.deepStrictEqual(sliceWithWidth("привет αβγ", 2, 6, true), { text: "ивет α", width: 6 });
		const titlo = "→ж\u0483→";
		assert.deepStrictEqual(sliceWithWidth(titlo, 1, 1, true), { text: "ж\u0483", width: 1 });
	});

	// #6665: wrapping, truncation and overlay compositing use the same split as slicing.
	it("wraps, truncates and composites without splitting clusters", () => {
		assert.deepStrictEqual(wrapTextWithAnsi("привет мир", 6), ["привет", "мир"]);
		assert.deepStrictEqual(wrapTextWithAnsi("ае\u0301бвгд", 3), ["ае\u0301б", "вгд"]);
		assert.strictEqual(truncateToWidth("Ελληνικά κείμενο", 8, "…"), "Ελληνικ\x1b[0m…\x1b[0m");
		assert.strictEqual(truncateToWidth("ж\u0483ж\u0483ж\u0483", 2, ""), "ж\u0483ж\u0483\x1b[0m");
	});
});

describe("regression-regional-indicator-width: regional indicator width regression", () => {
	it("treats partial flag grapheme as full-width to avoid streaming render drift", () => {
		// Repro context:
		// During streaming, "🇨🇳" often appears as an intermediate "🇨" first.
		// If "🇨" is measured as width 1 while terminal renders it as width 2,
		// differential rendering can drift and leave stale characters on screen.
		const partialFlag = "🇨";
		const listLine = "      - 🇨";

		assert.strictEqual(visibleWidth(partialFlag), 2);
		assert.strictEqual(visibleWidth(listLine), 10);
	});

	it("wraps intermediate partial-flag list line before overflow", () => {
		// Width 9 cannot fit "      - 🇨" if 🇨 is width 2 (8 + 2 = 10).
		// This must wrap to avoid terminal auto-wrap mismatch.
		const wrapped = wrapTextWithAnsi("      - 🇨", 9);

		assert.strictEqual(wrapped.length, 2);
		assert.strictEqual(visibleWidth(wrapped[0] || ""), 7);
		assert.strictEqual(visibleWidth(wrapped[1] || ""), 2);
	});

	it("treats all regional-indicator singleton graphemes as width 2", () => {
		for (let cp = 0x1f1e6; cp <= 0x1f1ff; cp++) {
			const regionalIndicator = String.fromCodePoint(cp);
			assert.strictEqual(
				visibleWidth(regionalIndicator),
				2,
				`Expected ${regionalIndicator} (U+${cp.toString(16).toUpperCase()}) to be width 2`,
			);
		}
	});

	it("keeps full flag pairs at width 2", () => {
		const samples = ["🇯🇵", "🇺🇸", "🇬🇧", "🇨🇳", "🇩🇪", "🇫🇷"];
		for (const flag of samples) {
			assert.strictEqual(visibleWidth(flag), 2, `Expected ${flag} to be width 2`);
		}
	});

	it("keeps common streaming emoji intermediates at stable width", () => {
		const samples = ["👍", "👍🏻", "✅", "⚡", "⚡️", "👨", "👨‍💻", "🏳️‍🌈"];
		for (const sample of samples) {
			assert.strictEqual(visibleWidth(sample), 2, `Expected ${sample} to be width 2`);
		}
	});
});

describe("regression-overlay-cjk-boundary: overlay CJK boundary regression", () => {
});

describe("regression-slice-by-column-ansi-order: sliceByColumn ANSI order regression", () => {
	it("keeps a reset at the slice start after earlier style codes", () => {
		const line = "\x1b[32mfoo\x1b[39m bar";
		assert.strictEqual(sliceByColumn(line, 3, 4, true), "\x1b[32m\x1b[39m bar");
	});

	it("does not leak color into text after a highlighted token", () => {
		const line = "Another \x1b[35malpha\x1b[39m line with \x1b[35mbeta\x1b[39m later.";
		const after = sliceByColumn(line, 13, 100, true);
		assert.strictEqual(after, "\x1b[35m\x1b[39m line with \x1b[35mbeta\x1b[39m later.");
	});
});

export default finish;
