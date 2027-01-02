// Pi's `packages/tui/test/tui-render.test.ts` (MIT, see LICENSE-Pi), for an extension in Serum.
// The cases about when to draw, the cursor, styles and rows that are used again, without images. The others are about how pi writes its own
// main screen, which Serum does itself.
import { type Component, CURSOR_MARKER, Input, renderFakeCursor, sliceByColumn, type Terminal, type TUI, TuiMainScreen } from "@earendil-works/pi-tui";

const { assert, describe, finish, it, VirtualTerminal } = (globalThis as any).testing;
type VirtualTerminal = any;
type TestContext = { after: (run: () => void) => void };

class TestComponent implements Component {
	lines: string[] = [];
	render(_width: number): string[] {
		return this.lines;
	}
	invalidate(): void {}
}

class InputComponent extends TestComponent {
	renderCount = 0;

	override render(width: number): string[] {
		this.renderCount += 1;
		return super.render(width);
	}

	handleInput(data: string): void {
		this.lines = [data];
	}
}

const MAX_RENDER_WRITE_CHARS = 1024 * 1024;

class BoundedWriteTerminal implements Terminal {
	readonly writes: string[] = [];
	columns = 80;
	rows = 24;
	readonly kittyProtocolActive = false;

	start(_onInput: (data: string) => void, _onResize: () => void): void {}
	stop(): void {}
	async drainInput(_maxMs?: number, _idleMs?: number): Promise<void> {}
	write(data: string): void {
		this.writes.push(data);
	}
	moveBy(_lines: number): void {}
	hideCursor(): void {}
	showCursor(): void {}
	clearLine(): void {}
	clearFromCursor(): void {}
	clearScreen(): void {}
	setTitle(_title: string): void {}
	setProgress(_active: boolean): void {}
	setProgramStatus(): void {}
}

class LoggingVirtualTerminal extends VirtualTerminal {
	private writes: string[] = [];

	override write(data: string): void {
		this.writes.push(data);
		super.write(data);
	}

	getWrites(): string {
		return this.writes.join("");
	}

	clearWrites(): void {
		this.writes = [];
	}
}

async function withEnv<T>(updates: Record<string, string | undefined>, run: () => Promise<T>): Promise<T> {
	const previousValues = new Map<string, string | undefined>();
	for (const [key, value] of Object.entries(updates)) {
		previousValues.set(key, process.env[key]);
		if (value === undefined) {
			delete process.env[key];
		} else {
			process.env[key] = value;
		}
	}

	try {
		return await run();
	} finally {
		for (const [key, value] of previousValues) {
			if (value === undefined) {
				delete process.env[key];
			} else {
				process.env[key] = value;
			}
		}
	}
}

const getCellItalic = (terminal: VirtualTerminal, row: number, col: number): number => Number(terminal.isItalic(row, col));

/** pi's tests stop the time with Node's mocks. Here `Date.now()` is what its screens measure with, and `restore` ends it. */
class FakeClock {
	private now = 1000;
	private timers: { at: number; run: () => void }[] = [];
	private readonly real = { now: Date.now, setTimeout: globalThis.setTimeout, clearTimeout: globalThis.clearTimeout };

	constructor(t: TestContext) {
		Date.now = () => this.now;
		globalThis.setTimeout = ((run: () => void, ms = 0) => { const timer = { at: this.now + ms, run }; this.timers.push(timer); return timer; }) as any;
		globalThis.clearTimeout = ((timer: any) => { this.timers = this.timers.filter((one) => one !== timer); }) as any;
		t.after(() => { Date.now = this.real.now; globalThis.setTimeout = this.real.setTimeout; globalThis.clearTimeout = this.real.clearTimeout; });
	}

	block(ms: number): void {
		this.now += ms;
	}

	advance(ms: number): void {
		this.now += ms;
		const due = this.timers.filter(({ at }) => at <= this.now);
		this.timers = this.timers.filter(({ at }) => at > this.now);
		for (const { run } of due) run();
	}
}

/** A component whose render takes `costMs` on `clock` and records when each render started. */
class SlowComponent extends TestComponent {
	costMs = 40;
	renderStarts: number[] = [];
	private readonly clock: FakeClock;

	constructor(clock: FakeClock) {
		super();
		this.clock = clock;
	}

	override render(width: number): string[] {
		this.renderStarts.push(Date.now());
		this.clock.block(this.costMs);
		return super.render(width);
	}
}

class ViewChangeTui extends TuiMainScreen {
	requestViewChange(): void {
		this.requestViewRender();
	}
}

/**
 * Start a TUI whose last frames took `costs` ms each. The default's median, 40 ms, is neither its last cost nor its
 * average, and its last frame is shorter than the minimum interval, so each rule gives a delay of its own.
 */
function startSlowTui(
	t: TestContext,
	costs = [30, 40, 80, 40, 2],
): { tui: ViewChangeTui; component: SlowComponent; clock: FakeClock } {
	const clock = new FakeClock(t);
	const tui = new ViewChangeTui(new VirtualTerminal(40, 10));
	const component = new SlowComponent(clock);
	component.lines = ["initial"];
	tui.addChild(component);
	tui.start();
	for (const cost of costs) {
		component.costMs = cost;
		tui.renderNow();
	}
	component.costMs = 0;
	return { tui, component, clock };
}

/** Advance `clock` until `component` renders again; the time from the start of its last frame to that one. */
async function nextFrameDelay(component: SlowComponent, clock: FakeClock): Promise<number> {
	const count = component.renderStarts.length;
	const lastFrameStart = component.renderStarts[count - 1]!;
	// A frame request is scheduled on the next tick.
	await new Promise<void>((resolve) => process.nextTick(resolve));
	clock.advance(0);
	for (let ms = 0; component.renderStarts.length === count; ms++) {
		assert.ok(ms < 1000, "no frame within a second");
		clock.advance(1);
	}
	return component.renderStarts[count]! - lastFrameStart;
}

describe("TUI render scheduling", () => {
	it("renders keyboard input without waiting for a throttled frame", async () => {
		const terminal = new VirtualTerminal(40, 10);
		const tui: TUI = new TuiMainScreen(terminal);
		const component = new InputComponent();
		component.lines = ["initial"];
		tui.addChild(component);
		tui.setFocus(component);
		tui.start();
		tui.renderNow();
		const renderCountBeforeInput = component.renderCount;

		// Queue a normal throttled render first. Keyboard input should preempt it.
		component.lines = ["pending"];
		tui.requestRender();
		terminal.sendInput("first");
		terminal.sendInput("second");
		terminal.sendInput("typed");
		await new Promise<void>((resolve) => process.nextTick(resolve));

		assert.strictEqual(component.renderCount, renderCountBeforeInput + 1);
		assert.deepStrictEqual(component.lines, ["typed"]);
		tui.stop();
	});

	it("spaces out content frames by twice their median cost", async (t) => {
		const { tui, component, clock } = startSlowTui(t);

		component.lines = ["next"];
		tui.requestRender();

		// The median of the last five costs is 40 ms; the interval is measured from the start of the last frame.
		assert.strictEqual(await nextFrameDelay(component, clock), 80);
		tui.stop();
	});

	it("does not space out frames after a single slow frame", async (t) => {
		// The median of the last five costs is 2 ms; their average would make the interval about 70 ms.
		const { tui, component, clock } = startSlowTui(t, [160, 2, 2, 2, 2]);

		component.lines = ["next"];
		tui.requestRender();

		assert.strictEqual(await nextFrameDelay(component, clock), 16);
		tui.stop();
	});

	it("renders a view change at the minimum interval after expensive frames", async (t) => {
		const { tui, component, clock } = startSlowTui(t);

		tui.requestViewChange();

		assert.strictEqual(await nextFrameDelay(component, clock), 16);
		tui.stop();
	});

	it("lets a view change preempt a content frame waiting for its longer interval", async (t) => {
		const { tui, component, clock } = startSlowTui(t);

		component.lines = ["next"];
		tui.requestRender();
		await new Promise<void>((resolve) => process.nextTick(resolve));
		tui.requestViewChange();

		assert.strictEqual(await nextFrameDelay(component, clock), 16);
		tui.stop();
	});
});

describe("TUI differential rendering", () => {
	it("resets styles after each rendered line", async () => {
		const terminal = new VirtualTerminal(20, 6);
		const tui: TUI = new TuiMainScreen(terminal);
		const component = new TestComponent();
		tui.addChild(component);

		component.lines = ["\x1b[3mItalic", "Plain"];
		tui.start();
		await terminal.waitForRender();

		assert.strictEqual(getCellItalic(terminal, 1, 0), 0);
		tui.stop();
	});
});

describe("TUI bounded render output", () => {
	it("does not write duplicate cursor markers to the terminal", () => {
		const terminal = new BoundedWriteTerminal();
		const tui = new TuiMainScreen(terminal);
		const component = new TestComponent();
		// Regression for #9257: terminals may render the payload of a leaked APC marker.
		component.lines = [`\x1b[31m界🙂\x1b[0m${CURSOR_MARKER} world${CURSOR_MARKER}`];
		tui.addChild(component);

		tui.renderNow();

		const output = terminal.writes.join("");
		assert.ok(output.includes("\x1b[31m界🙂\x1b[0m world"), "visible styled text should be preserved");
		assert.ok(!output.includes(CURSOR_MARKER), "internal cursor markers must not reach the terminal");
		assert.ok(output.includes("\x1b[5G"), "the first marker should keep the cursor at visible column 4");
	});

	it("does not write cursor markers from other visible or scrollback lines", () => {
		const terminal = new BoundedWriteTerminal();
		terminal.rows = 2;
		const tui = new TuiMainScreen(terminal);
		const component = new TestComponent();
		// Regression for #9257: cursor extraction must not leave markers on other rendered lines.
		component.lines = [`offscreen${CURSOR_MARKER}`, `a${CURSOR_MARKER}`, `visible-b${CURSOR_MARKER}`];
		tui.addChild(component);

		tui.renderNow();

		const output = terminal.writes.join("");
		assert.ok(output.includes("offscreen"), "full renders should preserve scrollback content");
		assert.ok(output.includes("a"), "full renders should preserve other visible lines");
		assert.ok(!output.includes(CURSOR_MARKER), "internal cursor markers must not reach the terminal");
		assert.ok(output.includes("\x1b[10G"), "the bottom visible marker should determine the cursor column");
	});
});

/** Set each environment variable to `value`, returning a function that restores the previous state. */
function overrideEnv(names: readonly string[], value: string): () => void {
	const previousValues = names.map((name) => [name, process.env[name]] as const);
	for (const name of names) {
		process.env[name] = value;
	}
	return () => {
		for (const [name, previousValue] of previousValues) {
			if (previousValue === undefined) delete process.env[name];
			else process.env[name] = previousValue;
		}
	};
}

/** Counts the lines made ready for the terminal per frame. */
class CountingTuiMainScreen extends TuiMainScreen {
	preparedLines = 0;

	protected override prepareTextLine(line: string): string {
		this.preparedLines += 1;
		return super.prepareTextLine(line);
	}
}

// #6665: a frame must not process every transcript line again.
describe("TUI line reuse", () => {
	it("prepares only changed rows and the bottom screen", async () => {
		const terminal = new LoggingVirtualTerminal(20, 5);
		const tui = new CountingTuiMainScreen(terminal);
		const component = new TestComponent();
		tui.addChild(component);
		component.lines = Array.from({ length: 30 }, (_, i) => `Line ${i}`);
		tui.start();
		await terminal.waitForRender();

		tui.preparedLines = 0;
		component.lines = [...component.lines.slice(0, 29), "Status"];
		tui.requestRender();
		await terminal.waitForRender();
		assert.strictEqual(tui.preparedLines, 5);
		assert.deepStrictEqual(terminal.getViewport(), ["Line 25", "Line 26", "Line 27", "Line 28", "Status"]);

		// A changed line above the screen is prepared again and redrawn.
		tui.preparedLines = 0;
		terminal.clearWrites();
		component.lines = ["Changed 0", ...component.lines.slice(1)];
		tui.requestRender();
		await terminal.waitForRender();
		assert.strictEqual(tui.preparedLines, 6);
		assert.ok(terminal.getWrites().includes("Changed 0"));

		tui.stop();
	});

	it("clears a removed trailing empty line and appends after it", async () => {
		const terminal = new LoggingVirtualTerminal(20, 5);
		const tui: TUI = new TuiMainScreen(terminal);
		const component = new TestComponent();
		tui.addChild(component);
		component.lines = ["top", "a", ""];
		tui.start();
		await terminal.waitForRender();

		// The removed row stores "" (lines are kept without their reset), so it must still count as changed.
		terminal.clearWrites();
		component.lines = ["top", "a"];
		tui.requestRender();
		await terminal.waitForRender();
		assert.ok(terminal.getWrites().includes("\x1b[2K"), "the removed row is cleared");
		component.lines = ["top", "a", "b"];
		tui.requestRender();
		await terminal.waitForRender();
		assert.deepStrictEqual(terminal.getViewport(), ["top", "a", "b", "", ""]);

		tui.stop();
	});

	it("resolves fake cursors above the screen again when the hardware cursor setting changes", async () => {
		const terminal = new LoggingVirtualTerminal(20, 5);
		const tui: TUI = new TuiMainScreen(terminal);
		const input = new Input();
		input.setValue("abc");
		input.handleInput("\x01"); // Ctrl+A: the cursor on "a"
		const filler = new TestComponent();
		filler.lines = Array.from({ length: 10 }, (_, i) => `Line ${i}`);
		tui.addChild(input);
		tui.addChild(filler);
		tui.setFocus(input);
		tui.start();
		await terminal.waitForRender();
		tui.requestRender();
		await terminal.waitForRender();

		terminal.clearWrites();
		tui.setShowHardwareCursor(true);
		await terminal.waitForRender();
		assert.ok(terminal.getWrites().includes("> abc"), "the input row is drawn again without its fake cursor");
		assert.ok(!terminal.getWrites().includes("\x1b[7m"));

		tui.stop();
	});

	it("restores the rows an overlay covered once it closes", async () => {
		const terminal = new VirtualTerminal(20, 5);
		const tui: TUI = new TuiMainScreen(terminal);
		const component = new TestComponent();
		tui.addChild(component);
		component.lines = Array.from({ length: 30 }, (_, i) => `Line ${i}`);
		tui.start();
		await terminal.waitForRender();

		const overlay = new TestComponent();
		overlay.lines = ["OVERLAY"];
		const handle = tui.showOverlay(overlay, { width: 10, anchor: "top-left" });
		await terminal.waitForRender();
		assert.ok(terminal.getViewport()[0]?.startsWith("OVERLAY"));

		handle.hide();
		await terminal.waitForRender();
		assert.deepStrictEqual(terminal.getViewport(), ["Line 25", "Line 26", "Line 27", "Line 28", "Line 29"]);

		tui.stop();
	});
});

describe("TUI fake cursor", () => {
	it("draws the focused fake cursor in reverse video and omits it when the hardware cursor is shown", async () => {
		const terminal = new LoggingVirtualTerminal(20, 5);
		const tui: TUI = new TuiMainScreen(terminal);
		const input = new Input();
		input.setValue("abc");
		input.handleInput("\x01"); // Ctrl+A: the cursor on "a"
		tui.addChild(input);
		tui.setFocus(input);
		tui.start();
		await terminal.waitForRender();
		assert.ok(terminal.getWrites().includes("> \x1b[7ma\x1b[27mbc"));

		terminal.clearWrites();
		tui.setShowHardwareCursor(true);
		await terminal.waitForRender();
		assert.ok(!terminal.getWrites().includes("\x1b[7m"));
		assert.ok(!terminal.getWrites().includes("\x1b_pi:"));

		tui.stop();
	});

	it("keeps the fake cursor of an unfocused input when the hardware cursor is shown", async () => {
		const terminal = new LoggingVirtualTerminal(20, 5);
		const tui: TUI = new TuiMainScreen(terminal, true);
		const input = new Input();
		input.setValue("abc");
		input.handleInput("\x01"); // Ctrl+A: the cursor on "a"
		tui.addChild(input);
		tui.start();
		await terminal.waitForRender();
		assert.ok(terminal.getWrites().includes("> \x1b[7ma\x1b[27mbc"));
		tui.stop();
	});

	it("omits the focused fake cursor when truncation dropped its end marker", async () => {
		const terminal = new LoggingVirtualTerminal(20, 5);
		const tui: TUI = new TuiMainScreen(terminal, true);
		const base = new TestComponent();
		base.lines = [sliceByColumn(`ab${CURSOR_MARKER}${renderFakeCursor("c")}def`, 0, 3, true)];
		tui.addChild(base);
		tui.start();
		await terminal.waitForRender();
		assert.ok(!terminal.getWrites().includes("\x1b[7m"));
		assert.ok(terminal.getWrites().endsWith("\x1b[3G"));
		tui.stop();
	});

	it("keeps the cursor when an overlay ends directly left of it", async () => {
		for (const showHardwareCursor of [false, true]) {
			const terminal = new LoggingVirtualTerminal(20, 5);
			const tui: TUI = new TuiMainScreen(terminal, showHardwareCursor);
			const base = new TestComponent();
			base.lines = [`abc${CURSOR_MARKER}${renderFakeCursor("d")}ef`];
			tui.addChild(base);
			const overlay = new TestComponent();
			overlay.lines = ["XXX"];
			tui.showOverlay(overlay, { row: 0, col: 0, width: 3 });
			tui.start();
			await terminal.waitForRender();

			const writes = terminal.getWrites();
			assert.ok(writes.includes("XXX"));
			assert.strictEqual(writes.includes("\x1b[7md"), !showHardwareCursor);
			// The hardware cursor is positioned at column 4 in both modes
			assert.ok(writes.endsWith("\x1b[4G"));
			tui.stop();
		}
	});
});

export default finish;
