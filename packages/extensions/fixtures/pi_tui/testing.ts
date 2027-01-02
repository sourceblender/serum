// What the tests beside this file need to run in Serum: `assert`, `describe` and `it` as in Node, and a terminal that
// keeps its screen. They load after it and find all of it in `globalThis.testing`. Nothing here decides what is right.
import { TuiAltScreen } from "@earendil-works/pi-tui";

type Case = { name: string; run: (t: Context) => unknown };
// What to do once a case is over, as in Node.
type Context = { after: (run: () => void) => void };
const cases: Case[] = [], names: string[] = [];

const shown = (value: unknown): string => JSON.stringify(value, (_key, one) => one === undefined ? "<undefined>" : typeof one === "function" ? "<function>" : typeof one === "number" && !Number.isFinite(one) ? `<${one}>` : one) ?? String(value);
const fail = (what: string, actual: unknown, expected: unknown, why?: string): never => {
	throw new Error(`${why ? `${why}: ` : ""}${shown(actual)} ${what} ${shown(expected)}`);
};
const same = (a: any, b: any): boolean => {
	if (Object.is(a, b)) return true;
	if (typeof a !== "object" || typeof b !== "object" || !a || !b || Object.getPrototypeOf(a) !== Object.getPrototypeOf(b)) return false;
	const keys = Object.keys(a);
	return a.length === b.length && keys.length === Object.keys(b).length && keys.every((key) => Object.hasOwn(b, key) && same(a[key], b[key]));
};
const assert = {
	ok: (value: unknown, why?: string) => { if (!value) fail("should be", value, "truthy", why); },
	// These two compare loosely in Node too.
	equal: (a: unknown, b: unknown, why?: string) => { if (!(a == b)) fail("should equal", a, b, why); },
	notEqual: (a: unknown, b: unknown, why?: string) => { if (a == b) fail("shouldn't equal", a, b, why); },
	strictEqual: (a: unknown, b: unknown, why?: string) => { if (!Object.is(a, b)) fail("should be", a, b, why); },
	notStrictEqual: (a: unknown, b: unknown, why?: string) => { if (Object.is(a, b)) fail("shouldn't be", a, b, why); },
	deepStrictEqual: (a: unknown, b: unknown, why?: string) => { if (!same(a, b)) fail("should be like", a, b, why); },
	match: (text: string, pattern: RegExp, why?: string) => { if (!pattern.test(text)) fail("should match", text, String(pattern), why); },
	throws: (run: () => unknown, pattern: RegExp) => {
		let thrown: unknown;
		try { run(); } catch (error) { thrown = error; }
		if (thrown === undefined || !pattern.test(String(thrown))) fail("should be thrown like", thrown === undefined ? "nothing" : String(thrown), String(pattern));
	},
};
const describe = (name: string, body: () => void) => { names.push(name); body(); names.pop(); };
const it = (name: string, run: (t: Context) => unknown) => { cases.push({ name: [...names, name].join(" > "), run }); };

// Runs all cases and prints what failed, with both values, and how many ran.
const finish = async () => {
	let passed = 0;
	for (const { name, run } of cases) {
		const after: (() => void)[] = [];
		try { await run({ after: (run) => after.push(run) }); passed++; } catch (error) { console.log(`FAILED ${name}: ${error instanceof Error ? error.message : error}`); }
		for (const run of after) run();
		// An extension may only compute for so long without waiting.
		await new Promise((resolve) => setTimeout(resolve, 0));
	}
	console.log(`${passed} of ${cases.length} passed`);
};

type Cell = { text: string; italic: boolean };
type Row = (Cell | undefined)[];
/**
 * The terminal that pi's tests write to, which there is xterm.js. This one knows only what pi's screens send, and throws
 * at anything else instead of guessing. Outside Serum the same cases passed with xterm.js 6.0 in its place.
 * A cell that nobody wrote to is undefined, and an empty text follows a wide one.
 */
class VirtualTerminal {
	private main: Row[] = [];
	private alternate: Row[] | undefined;
	private x = 0;
	private y = 0;
	private kept = { x: 0, y: 0 };
	private italic = false;
	private wraps = true;
	private onInput?: (data: string) => void;
	private onResize?: () => void;
	readonly kittyProtocolActive = true;
	columns: number;
	rows: number;

	constructor(columns = 80, rows = 24) {
		this.columns = columns;
		this.rows = rows;
		this.main = this.blank();
	}

	private blank(): Row[] { return Array.from({ length: this.rows }, () => []); }
	private get lines(): Row[] { return this.alternate ?? this.main; }
	private get top(): number { return this.lines.length - this.rows; }
	private row(): Row { return this.lines[this.top + this.y]!; }

	start(onInput: (data: string) => void, onResize: () => void): void {
		this.onInput = onInput;
		this.onResize = onResize;
		this.put("\x1b[?2004h");
	}
	stop(): void {
		this.put("\x1b[?2004l");
		this.onInput = undefined;
		this.onResize = undefined;
	}
	async drainInput(): Promise<void> {}
	moveBy(lines: number): void { if (lines) this.put(`\x1b[${Math.abs(lines)}${lines > 0 ? "B" : "A"}`); }
	hideCursor(): void { this.put("\x1b[?25l"); }
	showCursor(): void { this.put("\x1b[?25h"); }
	clearLine(): void { this.put("\x1b[K"); }
	clearFromCursor(): void { this.put("\x1b[J"); }
	clearScreen(): void { this.put("\x1b[2J\x1b[H"); }
	setTitle(title: string): void { this.put(`\x1b]0;${title}\x07`); }
	setProgress(): void {}
	setProgramStatus(): void {}

	write(data: string): void { this.put(data); }

	private put(data: string): void {
		const part = /\x1b\[([?<>=]?)([\d;:]*)([A-Za-z])|\x1b[\]_][^\x07\x1b]*(?:\x07|\x1b\\)|[\r\n]|[^\x00-\x1f\x7f]/uy;
		while (part.lastIndex < data.length) {
			const at = part.lastIndex, found = part.exec(data);
			if (!found) throw new Error(`The test terminal doesn't know ${JSON.stringify(data.slice(at, at + 20))}`);
			if (found[3]) this.control(found[1]! + found[3], found[2]!.split(";").map(Number));
			else if (found[0] === "\r") this.x = 0;
			else if (found[0] === "\n") this.feed();
			else if (found[0][0] !== "\x1b") this.print(found[0]);
		}
	}

	private feed(): void {
		if (this.y < this.rows - 1) { this.y++; return; }
		this.lines.push([]);
		if (this.alternate) this.lines.shift();
	}

	private print(text: string): void {
		const row = this.row();
		if (/^[\p{M}\u200b-\u200d]$/u.test(text)) { const before = row[this.x - 1] || row[this.x - 2]; if (before) before.text += text; return; }
		const width = /^[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}\p{Emoji_Presentation}\u3000-\u303e\uff01-\uff60]$/u.test(text) ? 2 : 1;
		if (this.x + width > this.columns) {
			if (this.wraps) { this.x = 0; this.feed(); }
			else if (width === 2) return;
			else this.x = this.columns - 1;
		}
		const line = this.row();
		// Half of a wide character doesn't stay.
		if (line[this.x]?.text === "") line[this.x - 1] = { text: " ", italic: false };
		if (line[this.x + width]?.text === "") line[this.x + width] = { text: " ", italic: false };
		line[this.x] = { text, italic: this.italic };
		if (width === 2) line[this.x + 1] = { text: "", italic: this.italic };
		this.x += width;
	}

	private control(kind: string, numbers: number[]): void {
		const count = Math.max(1, numbers[0]!), row = this.row();
		const clear = (from: number, to: number) => { for (let y = from; y < to; y++) this.lines[this.top + y] = []; };
		switch (kind) {
			case "A": this.y = Math.max(0, this.y - count); break;
			case "B": this.y = Math.min(this.rows - 1, this.y + count); break;
			case "G": this.x = Math.min(this.columns, count) - 1; break;
			case "H": this.y = Math.min(this.rows, count) - 1; this.x = Math.min(this.columns, Math.max(1, numbers[1] ?? 1)) - 1; break;
			case "K":
				if (numbers[0] === 2) this.lines[this.top + this.y] = []; else if (numbers[0] === 0) row.length = Math.min(row.length, this.x); else throw new Error(`EL ${numbers[0]}`);
				break;
			case "J":
				if (numbers[0] === 2) clear(0, this.rows);
				else if (numbers[0] === 3) this.lines.splice(0, this.top);
				else if (numbers[0] === 0) { row.length = Math.min(row.length, this.x); clear(this.y + 1, this.rows); }
				else throw new Error(`ED ${numbers[0]}`);
				break;
			case "m":
				for (let at = 0; at < numbers.length; at++) {
					if (numbers[at] === 38 || numbers[at] === 48) at += numbers[at + 1] === 2 ? 4 : 2;
					else if (numbers[at] === 3) this.italic = true;
					else if (numbers[at] === 0 || numbers[at] === 23) this.italic = false;
				}
				break;
			case "?h": case "?l":
				for (const mode of numbers) {
					if (mode === 7) this.wraps = kind === "?h";
					else if (mode === 1049 && kind === "?h") { this.kept = { x: this.x, y: this.y }; this.alternate = this.blank(); }
					else if (mode === 1049) { this.alternate = undefined; ({ x: this.x, y: this.y } = this.kept); }
					// The cursor, the mouse, the focus, pasting, and frames that appear at once.
					else if (![25, 1000, 1002, 1003, 1004, 1006, 2004, 2026].includes(mode)) throw new Error(`The test terminal doesn't know mode ${mode}`);
				}
				break;
			// How large a cell is in pixels. pi asks where it can show images, and does without an answer.
			case "t": if (numbers[0] !== 16) throw new Error(`The test terminal doesn't know CSI ${numbers.join(";")} t`); break;
			default: throw new Error(`The test terminal doesn't know CSI ${kind}`);
		}
	}

	sendInput(data: string): void { this.onInput?.(data); }
	resize(columns: number, rows: number): void {
		if (columns < this.columns || rows !== this.rows) throw new Error("The test terminal only gets wider");
		this.columns = columns;
		this.onResize?.();
	}
	async flush(): Promise<void> {}
	async flushAndGetViewport(): Promise<string[]> { return this.getViewport(); }
	getViewport(): string[] { return this.getScrollBuffer().slice(-this.rows); }
	getScrollBuffer(): string[] { return this.lines.map((row) => Array.from(row, (cell) => cell?.text ?? " ").join("")); }
	getCursorPosition(): { x: number; y: number } { return { x: this.x, y: this.y }; }
	isItalic(row: number, column: number): boolean { return this.lines[this.top + row]?.[column]?.italic ?? false; }
	async waitForRender(): Promise<void> {
		await new Promise<void>((resolve) => process.nextTick(resolve));
		await new Promise<void>((resolve) => setTimeout(resolve, 20));
		// On a slow machine that's too short: a frame waits up to twice what the ones before it took (pi `getRenderInterval`).
		for (let times = 0; times < 50 && [...asked].some((tui) => tui.renderRequested && !tui.stopped); times++) await new Promise<void>((resolve) => setTimeout(resolve, 10));
		asked.clear();
	}
}

// Who asked for a frame since the last time that somebody waited for one.
const asked = new Set<any>();
let drawing: any = TuiAltScreen.prototype;
while (!Object.hasOwn(drawing, "requestFrame")) drawing = Object.getPrototypeOf(drawing);
const { requestFrame } = drawing;
drawing.requestFrame = function () { asked.add(this); requestFrame.call(this); };

// What the terminal around the tests can do doesn't count. `images.ts` says that this one shows images.
Object.assign(process.env, { PI_IMAGE_PROTOCOL: "none", PI_HYPERLINKS: "0", PI_TRUE_COLOR: "1" });

(globalThis as any).testing = { assert, describe, it, finish, VirtualTerminal };
export default function () {}
