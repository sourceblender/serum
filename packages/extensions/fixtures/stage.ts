// Components in place of the prompt, on top of the chat and around it. Each command says what its component answered.
import { Container, type Focusable, matchesKey, Text } from "@earendil-works/pi-tui";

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
	command("themed", async (_: string, ctx: any) => says(await ctx.ui.custom((tui: any, theme: any, keys: any, done: any) => {
		const box = new Container();
		box.addChild(new Text(theme.fg("accent", `${tui.mode} ${tui.terminal.columns}x${tui.terminal.rows} ${keys.getKeys("tui.select.confirm")}`), 0, 0));
		return Object.assign(box, { handleInput: done });
	})));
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
}
