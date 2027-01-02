// Draws its tools, messages and entries itself, each in another way.
import { Text } from "@earendil-works/pi-tui";
import { DynamicBorder } from "@earendil-works/pi-coding-agent";

export default function (pi: any) {
	// From `half_loaded.ts`, when that was there first.
	try { (globalThis as any).tryAgain?.(); } catch (error) { console.log(String(error)); }
	const tool = (name: string, more: any) => pi.registerTool({
		name, label: name, description: `Does ${name}`, parameters: { type: "object", properties: {} },
		async execute() { return { content: [{ type: "text", text: "done" }], details: {} }; }, ...more,
	});
	const redraws: any = {};
	tool("both", {
		renderCall: (args: any, theme: any, context: any) => {
			context.state.calls = (context.state.calls ?? 0) + 1;
			redraws[context.toolCallId] = context.invalidate;
			const text = context.lastComponent ?? new Text("", 0, 0);
			text.setText(`${theme.fg("toolTitle", theme.bold("both"))} ${args.what} #${context.state.calls}${context.lastComponent ? " again" : ""} ${context.argsComplete} ${context.executionStarted} ${context.cwd.length > 0} ${context.isPartial}`);
			return text;
		},
		renderResult: (result: any, { expanded, isPartial }: any, theme: any, context: any) =>
			new Text(`${theme.fg(context.isError ? "error" : "success", result.content[0].text)} ${JSON.stringify(result.details)} ${expanded} ${isPartial} ${context.durationMs} ${context.showImages} ${context.outputPad} ${context.keyHint("app.tools.expand", "more")} ${context.state.calls}`, 0, 0),
	});
	tool("call_only", { renderCall: (args: any) => new Text(`just ${args.what}`, 0, 0) });
	tool("breaks", { renderCall: () => { throw new Error("no"); }, renderResult: () => ({ render() { throw new Error("no"); } }) });
	tool("empty", { renderCall: () => undefined, renderResult: () => { throw new Error("no"); } });
	tool("frames", { renderShell: "self", renderCall: () => new DynamicBorder((text: string) => `\x1b[31m${text}\x1b[39m`), renderResult: () => new Text("a long line that has to wrap", 1, 0) });
	tool("plain", {});
	// Asks to be drawn again while it's drawn, and counts how often its component was told that something changed.
	let told = 0;
	tool("eager", { renderCall: (_args: any, _theme: any, context: any) => { redraws[context.toolCallId] = context.invalidate; context.invalidate(); return { render: () => [`told ${told}`], invalidate() { told++; } }; } });
	pi.registerToolRenderer((name: string, next: any) => name.startsWith("mcp__") ? next() ?? { renderCall: (_args: any, theme: any) => new Text(theme.fg("toolTitle", name), 0, 0) } : next());
	pi.registerMessageRenderer("card", () => { throw new Error("replaced"); });
	pi.registerMessageRenderer("card", (message: any, { expanded, outputPad }: any, theme: any) => new Text(theme.fg("accent", `${message.content} ${message.details?.n} ${expanded}`), outputPad, 0));
	pi.registerMessageRenderer("nothing", () => undefined);
	pi.registerMessageRenderer("breaks", () => { throw new Error("no"); });
	const counted = (what: string) => { let n = 0; return () => { const mine = ++n; return { render: (width: number) => [`${what} ${mine} at ${width}`], invalidate() {} }; }; };
	pi.registerMessageRenderer("counted", counted("message"));
	pi.registerEntryRenderer("counted", counted("entry"));
	pi.registerToolRenderer((name: string, next: any) => name.startsWith("filled_") ? next() ?? { renderCall: () => new Text(`filled ${name}`, 0, 0) } : next());
	pi.registerEntryRenderer("note", (entry: any, { expanded }: any, theme: any) => new Text(theme.fg("dim", `${entry.data.text} ${expanded}`), 0, 0));
	pi.registerEntryRenderer("nothing", () => undefined);
	pi.registerEntryRenderer("breaks", () => { throw new Error("broken on purpose"); });
	pi.registerCommand("redraw", { handler: async (id: string) => { redraws[id](); redraws[id](); } });
}
