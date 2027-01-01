// What the checklist says of pi's components and none of pi's own tests covers. What is right was read from pi 1.12.0's
// source, and the same cases pass with its package outside Serum.
import { Box, CancellableLoader, type Component, Container, CURSOR_MARKER, colorToHex, type Focusable, HStack, Input, Loader, mixColors, MouseRegion, parseColor, renderFakeCursor, ScrollView, SelectList, SettingsList, Spacer, Text, TuiAltScreen, type TuiMouseEvent, TuiMainScreen, visibleWidth, VStack } from "@earendil-works/pi-tui";

const { assert, describe, finish, it, VirtualTerminal } = (globalThis as any).testing;
const plain = (text: string) => text;
const listTheme = { selectedPrefix: plain, selectedText: plain, description: plain, scrollInfo: plain, noMatch: plain };
const settingsTheme = { label: plain, value: plain, description: plain, cursor: "> ", hint: plain };
const later = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
const press: TuiMouseEvent = { type: "press", button: "left", x: 1, y: 0, screenX: 1, screenY: 0, width: 10, height: 1, shift: false, alt: false, ctrl: false };

describe("Text, Box and Spacer", () => {
	it("pads text on all sides and paints the whole area", () => {
		const text = new Text("one two three", 1, 1, (line) => `<${line}>`);
		assert.deepStrictEqual(text.render(9), ["<         >", "< one two >", "< three   >", "<         >"]);
		assert.deepStrictEqual(new Text("  ", 1, 1).render(9), []);
	});

	it("pads and paints what is in a box", () => {
		const box = new Box(2, 1, (line) => `<${line}>`);
		assert.deepStrictEqual(box.render(8), []);
		box.addChild(new Text("a", 0, 0));
		box.addChild(new Spacer(1));
		box.addChild(new Text("b", 0, 0));
		assert.deepStrictEqual(box.render(8), ["<        >", "<  a     >", "<        >", "<  b     >", "<        >"]);
	});
});

describe("Input", () => {
	it("stops at Chinese punctuation when it deletes words", () => {
		const input = new Input();
		input.setValue("hello。世，");
		for (const left of ["hello。世", "hello。", "hello", ""]) { input.handleInput("\x17"); assert.strictEqual(input.getValue(), left); }
		input.setValue("。世，hello");
		input.handleInput("\x01");
		for (const left of ["世，hello", "，hello", "hello", ""]) { input.handleInput("\x1bd"); assert.strictEqual(input.getValue(), left); }
	});
});

describe("lists", () => {
	it("filters a select list by the beginning of the value", () => {
		const list = new SelectList(["alpha", "beta", "alps"].map((value) => ({ value, label: value.toUpperCase() })), 5, listTheme);
		list.handleInput("\x1b[B");
		list.setFilter("AL");
		assert.deepStrictEqual(list.render(40).map((line) => line.trimEnd()), ["→ ALPHA", "  ALPS"]);
		assert.strictEqual(list.getSelectedItem()?.value, "alpha");
		list.setFilter("x");
		assert.strictEqual(list.getSelectedItem(), null);
		assert.match(list.render(40)[0]!, /No matching/);
	});

	it("opens the submenu of a setting with Enter and with Space, and takes its value", () => {
		for (const key of ["\r", " "]) {
			const changes: string[] = [];
			let done: ((value?: string) => void) | undefined;
			const list = new SettingsList(
				[{ id: "theme", label: "Theme", currentValue: "dark", submenu: (value, close) => { done = close; return new Text(`now ${value}`, 0, 0); } }],
				5, settingsTheme, (id, value) => changes.push(`${id}=${value}`), () => {},
			);
			list.handleInput(key);
			assert.strictEqual(list.render(40)[0]!.trimEnd(), "now dark");
			done!("light");
			assert.deepStrictEqual(changes, ["theme=light"]);
			assert.match(list.render(40)[0]!, /^> Theme\s+light/);
		}
	});
});

describe("loaders", () => {
	const frames = { frames: ["a", "b"], intervalMs: 10 };
	it("turns its frames and asks for a render each time, until it stops", async () => {
		let renders = 0;
		const loader = new Loader({ requestRender: () => { renders++; } } as any, plain, (text) => `<${text}>`, "Busy", frames);
		try {
			const first = loader.render(20).map((line) => line.trimEnd());
			assert.deepStrictEqual(first, ["", " a <Busy>"]);
			const seen = new Set<string>(), before = renders;
			for (let i = 0; i < 20 && seen.size < 2; i++) { await later(10); seen.add(loader.render(20)[1]!.trimEnd()); }
			assert.deepStrictEqual([...seen].sort(), [" a <Busy>", " b <Busy>"]);
			assert.ok(renders > before);
			loader.setMessage("More");
			assert.match(loader.render(20)[1]!, /^ [ab] <More>/);
		} finally { loader.stop(); }
		const stopped = renders;
		await later(40);
		assert.strictEqual(renders, stopped);
	});

	it("has pi's spinner, or none", () => {
		const loader = new Loader({ requestRender: () => {} } as any, (text) => `[${text}]`, plain);
		assert.strictEqual(loader.render(30)[1]!.trimEnd(), " [⠋] Loading...");
		loader.setIndicator({ frames: [] });
		assert.strictEqual(loader.render(30)[1]!.trimEnd(), " Loading...");
		loader.stop();
	});

	it("aborts its signal on Escape and nothing else", () => {
		const loader = new CancellableLoader({ requestRender: () => {} } as any, plain, plain, "Busy");
		let told = 0;
		loader.onAbort = () => { told++; };
		loader.signal.addEventListener("abort", () => { told += 10; });
		loader.handleInput("x");
		assert.deepStrictEqual([told, loader.aborted, loader.signal.aborted], [0, false, false]);
		loader.handleInput("\x1b");
		assert.deepStrictEqual([told, loader.aborted, loader.signal.aborted], [11, true, true]);
		loader.dispose();
	});
});

describe("MouseRegion", () => {
	it("draws its child as it is, and hears only what the child doesn't handle", () => {
		const heard: string[] = [];
		const child = (handled: boolean): Component => ({ render: () => ["child"], invalidate: () => heard.push("invalidate"), handleMouse: () => { heard.push("child"); return handled ? { handled } : undefined; } });
		const region = (handled: boolean) => new MouseRegion(child(handled), () => { heard.push("region"); return { handled: true }; });
		assert.deepStrictEqual(region(true).render(10), ["child"]);
		region(true).handleMouse(press);
		assert.deepStrictEqual(heard, ["child"]);
		region(false).handleMouse(press);
		region(false).invalidate();
		assert.deepStrictEqual(heard, ["child", "child", "region", "invalidate"]);
	});
});

describe("the cursor", () => {
	class Dialog extends Container implements Focusable {
		readonly input = new Input();
		private held = false;
		constructor() { super(); this.addChild(new Text("Name:", 0, 0)); this.addChild(this.input); }
		get focused(): boolean { return this.held; }
		set focused(value: boolean) { this.held = value; this.input.focused = value; }
		handleInput(data: string): void { this.input.handleInput(data); }
	}

	it("marks the cursor only while it has the focus", () => {
		const dialog = new Dialog();
		assert.ok(!dialog.render(20).join("").includes(CURSOR_MARKER));
		dialog.focused = true;
		assert.ok(dialog.render(20)[1]!.startsWith(`> ${CURSOR_MARKER}`));
		assert.strictEqual(visibleWidth(renderFakeCursor("x") + CURSOR_MARKER), 1);
	});

	it("puts the terminal's cursor into the input inside a container that passes the focus on", async () => {
		const terminal = new VirtualTerminal(20, 5), tui = new TuiMainScreen(terminal, true), dialog = new Dialog();
		tui.addChild(dialog);
		tui.setFocus(dialog);
		tui.start();
		try {
			terminal.sendInput("漢");
			terminal.sendInput("b");
			await terminal.waitForRender();
			assert.deepStrictEqual(terminal.getCursorPosition(), { x: 5, y: 1 });
		} finally { tui.stop(); }
	});
});

describe("stacks and scrolling", () => {
	it("uses maximum sizes, and asks for visibility with the size of the screen", async () => {
		const terminal = new VirtualTerminal(10, 4), tui = new TuiAltScreen(terminal), asked: unknown[] = [];
		tui.setLayoutRoot(new VStack([
			{ component: new Text("top", 0, 0), basis: 0, grow: 1, maxSize: 1 },
			{ component: new HStack([{ component: new Text("l", 0, 0), basis: 0, grow: 1, maxSize: 3 }, { component: new Text("r", 0, 0), basis: 1 }]), basis: 1 },
			{ component: new Text("never", 0, 0), visible: (viewport) => { asked.push(viewport); return false; } },
			{ component: new ScrollView(new Text("1\n2\n3", 0, 0)), basis: 0, grow: 1 },
		]));
		tui.start();
		try {
			await terminal.waitForRender();
			assert.deepStrictEqual(terminal.getViewport().map((line: string) => line.trimEnd()), ["top", "l  r", "1", "2"]);
			assert.deepStrictEqual(asked[0], { width: 10, height: 4 });
		} finally { tui.stop(); }
	});
});

describe("overlays", () => {
	it("are in the middle and at most 80 columns wide unless told otherwise, and can depend on the size of the screen", async () => {
		const asked: number[] = [], terminal = new VirtualTerminal(100, 5), tui = new TuiMainScreen(terminal);
		const overlay = (mark: string): Component => ({ render: (width) => { asked.push(width); return [mark.repeat(width)]; }, invalidate: () => {} });
		tui.start();
		try {
			tui.showOverlay(overlay("x"));
			tui.showOverlay(overlay("y"), { anchor: "top-left", width: 3, visible: (width, height) => width >= 120 && height === 5 });
			await terminal.waitForRender();
			assert.deepStrictEqual(terminal.getViewport().map((line: string) => line.trimEnd()), ["", "", `${" ".repeat(10)}${"x".repeat(80)}`, "", ""]);
			assert.deepStrictEqual([...new Set(asked)], [80]);
			terminal.resize(120, 5);
			await terminal.waitForRender();
			assert.strictEqual(terminal.getViewport()[0]!.trimEnd(), "yyy");
		} finally { tui.stop(); }
	});
});

describe("mouse handlers", () => {
	it("can ask for a render, which one that only handled the event doesn't get", async () => {
		const terminal = new VirtualTerminal(10, 2), tui = new TuiAltScreen(terminal);
		let renders = 0, render = false;
		tui.addChild({ render: () => { renders++; return [`${renders}`]; }, invalidate: () => {}, handleMouse: () => ({ handled: true, render }) });
		tui.start();
		try {
			await terminal.waitForRender();
			const before = renders;
			terminal.sendInput("\x1b[<35;1;1M");
			await terminal.waitForRender();
			assert.strictEqual(renders, before);
			render = true;
			terminal.sendInput("\x1b[<35;2;1M");
			await terminal.waitForRender();
			assert.ok(renders > before);
		} finally { tui.stop(); }
	});
});

describe("mixColors", () => {
	it("mixes in sRGB and in OKLCH, and refuses an amount that isn't a share", () => {
		const red = parseColor("#ff0000"), blue = parseColor("#0000ff");
		assert.strictEqual(colorToHex(mixColors(red, blue, 0.5, "srgb")), "#800080");
		assert.strictEqual(colorToHex(mixColors(red, blue, 0)), "#ff0000");
		assert.strictEqual(colorToHex(mixColors(red, blue, 1)), "#0000ff");
		assert.strictEqual(colorToHex(mixColors(red, blue, 0.5)), "#b200b8");
		assert.throws(() => mixColors(red, blue, 1.5), /amount must be between 0 and 1/);
	});
});

export default finish;
