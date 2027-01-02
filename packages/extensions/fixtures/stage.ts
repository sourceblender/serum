// Components in place of the prompt, on top of the chat and around it. Each command says what its component answered.
import { CustomEditor } from "@earendil-works/pi-coding-agent";
import { Container, CURSOR_MARKER, type Focusable, matchesKey, renderFakeCursor, Text, TuiAltScreen } from "@earendil-works/pi-tui";

// Says every key it gets, and ends with "q".
class Panel implements Focusable {
	focused = false;
	keys = "";
	disposed = 0;
	constructor(private name: string, private done: (value: any) => void, private height = 1) {}
	render(width: number) { return [`${this.name} ${width} ${this.focused ? "on" : "off"} [${this.keys}]`, ...Array.from({ length: this.height - 1 }, (_, at) => `row ${at}`)]; }
	handleInput(data: string) { if (data === "q") this.done(this.keys); else this.keys += matchesKey(data, "up") ? "^" : data; }
	handleMouse(event: any) { if (event.type !== "press") return; this.keys += `(${event.x},${event.y})`; return { handled: true, focus: true }; }
	invalidate() {}
	dispose() { console.log(`${this.name} disposed`); }
}

export default function (pi: any) {
	const says = (what: unknown) => console.log(JSON.stringify(what) ?? "undefined");
	const command = (name: string, handler: any) => pi.registerCommand(name, { handler });
	const panel = (ctx: any, name: string, options?: any, height = 1) => ctx.ui.custom((_tui: any, _theme: any, _keys: any, done: any) => new Panel(name, done, height), options);
	command("inline", async (_: string, ctx: any) => says(await panel(ctx, "inline")));
	// Hears where the pointer goes until the button is up, also outside.
	command("dragged", async (_: string, ctx: any) => says(await ctx.ui.custom((_t: any, _h: any, _k: any, done: any) => {
		const went: string[] = [];
		return {
			render: () => [went.join(" "), "", ""], invalidate() {},
			handleMouse(event: any) {
				if (event.type === "release") done(went);
				else went.push(`${event.type} ${event.x},${event.y}`);
				return { handled: true, capture: event.type === "press", render: true };
			},
		};
	})));
	command("counts", async (_: string, ctx: any) => says(await ctx.ui.confirm("Quick?", "", { timeout: 1900 })));
	// Keeps "x", makes "a" a "b", and stops at "!".
	command("listens", async (_: string, ctx: any) => {
		await new Promise<void>((stopped) => {
			const stop = ctx.ui.onTerminalInput((data: string) => {
				if (data === "!") { stop(); stop(); stopped(); }
				if (data === "?") throw new Error("odd key");
				return data === "x" || data === "!" ? { consume: true } : data === "a" ? { data: "b" } : undefined;
			});
		});
		says("stopped");
	});
	pi.registerShortcut("f8", { handler: (ctx: any) => ctx.ui.notify("shortcut") });
	// A prompt of its own: "!" makes it loud, and everything else is pi's.
	command("own_prompt", async (_: string, ctx: any) => {
		class Loud extends CustomEditor {
			handleInput(data: string) { if (data === "!") this.setText(this.getText().toUpperCase()); else super.handleInput(data); }
			render(width: number) { return [`loud ${this.getText()}`]; }
		}
		const make = (tui: any, theme: any, keys: any) => new Loud(tui, theme, keys);
		ctx.ui.setEditorComponent(make);
		says([ctx.ui.getEditorComponent() === make, ctx.ui.getEditorText()]);
		await ctx.ui.confirm("Over it?", "");
		says(ctx.ui.getEditorText());
	});
	// "#" completes numbers, and everything else is as it was, in capitals.
	command("completes", async (_: string, ctx: any) => {
		ctx.ui.addAutocompleteProvider((before: any) => ({
			...before, triggerCharacters: ["$"],
			async getSuggestions(lines: string[], line: number, column: number, options: any) {
				const token = lines[line].slice(0, column).match(/[#$]\d*$/)?.[0];
				if (token) return { prefix: token, items: ["1", "12"].map((number) => ({ value: token[0] + number, label: number, description: "a number" })) };
				const found = await before.getSuggestions(lines, line, column, options);
				return found && { ...found, items: found.items.map((item: any) => ({ ...item, label: item.label.toUpperCase() })) };
			},
		}));
	});
	pi.registerCommand("skills", {
		description: "Load skills", handler: async () => {
			pi.registerCommand("later", { description: "Came later", handler: async () => {}, getArgumentCompletions: () => "not-an-array" as any });
		},
		getArgumentCompletions: async (prefix) => {
			await new Promise((over) => setTimeout(over, 5));
			return prefix.startsWith("s") ? [{ value: "skill-a", label: "skill-a", description: "The first" }] : null;
		},
	});
	command("default_prompt", async (_: string, ctx: any) => { ctx.ui.setEditorComponent(undefined); says([ctx.ui.getEditorComponent() ?? null, ctx.ui.getEditorText()]); });
	command("themed", async (_: string, ctx: any) => says(await ctx.ui.custom((tui: any, theme: any, keys: any, done: any) => {
		const box = new Container();
		box.addChild(new Text(theme.fg("accent", `${tui.mode} ${tui.terminal.columns}x${tui.terminal.rows} ${keys.getKeys("tui.select.confirm")}`), 0, 0));
		return Object.assign(box, { handleInput: done });
	})));
	command("waits", async (_: string, ctx: any) => {
		const over = panel(ctx, "over", { overlay: true, blocked: { kind: "auth", message: "Sign in" } });
		says([await panel(ctx, "inline", { blocked: { kind: "permission", message: "May I?" } }), await over]);
	});
	command("at_once", async (_: string, ctx: any) => says(await ctx.ui.custom((_t: any, _h: any, _k: any, done: any) => { done("early"); return new Text("never"); })));
	command("fails", async (_: string, ctx: any) => { try { await ctx.ui.custom(() => { throw new Error("no component"); }); } catch (error: any) { says(error.message); } });
	command("breaks", async (_: string, ctx: any) => says(await ctx.ui.custom(() => ({ render() { throw new Error("can't draw"); }, invalidate() {} })) ?? "nothing"));
	command("stacked", async (_: string, ctx: any) => says(await Promise.all([
		ctx.ui.select("Under", ["a"]).then((answer: any) => { says(["select", answer]); return answer; }),
		panel(ctx, "middle"), panel(ctx, "top"),
	])));
	command("covered", async (_: string, ctx: any) => {
		const under = panel(ctx, "under");
		await new Promise((resolve) => setTimeout(resolve, 5));
		says([await ctx.ui.confirm("Above?", ""), await under]);
	});
	command("overlay", async (_: string, ctx: any) => says(await panel(ctx, "overlay", { overlay: true, overlayOptions: { width: 20, anchor: "top-right", margin: 1 } }, 2)));
	command("two", async (_: string, ctx: any) => says(await Promise.all([
		panel(ctx, "low", { overlay: true, overlayOptions: () => ({ width: "50%", row: 1, col: 2 }) }),
		panel(ctx, "high", { overlay: true, overlayOptions: { width: 10, maxHeight: 2, row: 3, col: 0 } }, 5),
	])));
	command("passive", async (_: string, ctx: any) => {
		let handle: any;
		const open = panel(ctx, "passive", { overlay: true, overlayOptions: { width: 20, nonCapturing: true }, onHandle: (one: any) => { handle = one; } });
		await new Promise((resolve) => setTimeout(resolve, 1));
		says([handle.isFocused(), handle.isHidden()]);
		handle.focus();
		says(handle.isFocused());
		handle.unfocus();
		says(handle.isFocused());
		handle.setHidden(true);
		says(handle.isHidden());
		handle.setHidden(false);
		handle.focus();
		says(await open);
	});
	command("narrow", async (_: string, ctx: any) => says(await panel(ctx, "narrow", { overlay: true, overlayOptions: { width: 20, visible: (columns: number) => columns >= 50 } })));
	command("around", (_: string, ctx: any) => {
		let ticks = 0;
		ctx.ui.setHeader((_tui: any, theme: any) => ({ render: () => [theme.bold("my header"), `expanded ${ctx.ui.getToolsExpanded()}`], invalidate() {}, setExpanded(all: boolean) { says(["header", all]); } }));
		ctx.ui.setFooter((tui: any, _theme: any, data: any) => {
			const stop = data.onBranchChange(() => { says(["branch", data.getGitBranch()]); tui.requestRender(); });
			return { render: (width: number) => [`${data.getGitBranch()} ${data.getAvailableProviderCount()} ${[...data.getExtensionStatuses().values()]} ${width}`], invalidate() {}, dispose() { stop(); says("footer gone"); } };
		});
		ctx.ui.setStatus("s", "ready");
		ctx.ui.setWidget("tick", (tui: any) => {
			const timer = setInterval(() => { if (ticks < 2) { ticks++; tui.requestRender(); } }, 20);
			return { render: () => [`tick ${ticks}`], invalidate() {}, dispose() { clearInterval(timer); } };
		});
		ctx.ui.setWidget("under", () => new Text("below", 0, 0), { placement: "belowEditor" });
	});
	command("plain", (_: string, ctx: any) => { ctx.ui.setHeader(undefined); ctx.ui.setFooter(undefined); ctx.ui.setWidget("tick", undefined); ctx.ui.setWidget("under", ["line"]); });
	command("editor", (_: string, ctx: any) => { says(ctx.ui.getEditorText()); ctx.ui.setEditorText("mine"); says(ctx.ui.getEditorText()); ctx.ui.setToolsExpanded(true); says(ctx.ui.getToolsExpanded()); });
	// A line to fill in. "o" opens another one on top, "c" turns the terminal's cursor on or off, and Enter closes the topmost.
	command("writes", async (_: string, ctx: any) => {
		const line = (label: string, end: string, open?: () => void) => (_tui: any, _theme: any, _keys: any, done: any) => {
			let text = "";
			return {
				focused: false,
				render() { return [`${label}${text}${this.focused ? CURSOR_MARKER : ""}${renderFakeCursor(" ")}${end}`]; }, invalidate() {},
				handleInput(data: string) { if (data === "\r") done(text); else if (data === "o" && open) open(); else if (data === "c") _tui.setShowHardwareCursor(!_tui.getShowHardwareCursor()); else { text += data; _tui.requestRender(); } },
			};
		};
		await ctx.ui.custom(line("name: ", "/end", () => { void ctx.ui.custom(line("> ", ""), { overlay: true, overlayOptions: { width: 20, row: 2, col: 3 } }); }));
	});
	// Methods that were taken off the screen still work, and its own are called in their place.
	command("wraps", async (_: string, ctx: any) => {
		let asked = 0, drawn = 0;
		await ctx.ui.custom((tui: any, _theme: any, _keys: any, done: any) => {
			const { requestRender, getShowHardwareCursor } = tui;
			tui.requestRender = (...how: any[]) => { asked++; requestRender(...how); };
			says([tui.terminal.columns, tui instanceof TuiAltScreen, getShowHardwareCursor() === false]);
			tui.requestRender();
			return { render: () => [`drawn ${drawn}`], invalidate() { drawn = 1; }, handleInput(data: string) { if (data === "q") done(); else { drawn++; tui.requestRender(); } } };
		});
		says(asked > 1 ? "its own was called" : asked);
	});
	// Asks for a hundred drawings at once.
	command("hurries", async (_: string, ctx: any) => {
		let drawn = 0;
		await ctx.ui.custom((tui: any, _theme: any, _keys: any, done: any) => ({
			render: () => [`${++drawn}`], invalidate() {},
			handleInput(data: string) { if (data === "q") { says(drawn); done(); } else for (let at = 0; at < 100; at++) tui.requestRender(); },
		}));
	});
}
