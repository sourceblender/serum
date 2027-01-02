// What a client without a terminal is asked and told: by commands `/go <way>`, by a tool, and at the event that `--ask-at` names,
// the first start of a session with `--ask-at startup`.
export default function (pi: any) {
	const say = (...words: any[]) => console.error(["@", ...words].join(" "));
	const show = (value: any) => value === undefined ? "nothing" : JSON.stringify(value);
	const ways: Record<string, (ui: any, ctx: any) => any> = {
		select: (ui) => ui.select("Which?", ["a", "b"]),
		choose_late: (ui) => ui.select("Which?", ["a"], { timeout: 30 }),
		confirm: (ui) => ui.confirm("Sure?", "Really"),
		confirm_late: (ui) => ui.confirm("Sure?", "Really", { timeout: 30 }),
		bare: (ui) => ui.confirm("Sure?"),
		input: (ui) => ui.input("Name?", "nobody"),
		bare_input: (ui) => ui.input("Name?"),
		editor: (ui) => ui.editor("Text?", "one\ntwo"),
		bare_editor: (ui) => ui.editor("Text?"),
		stopped: (ui) => ui.select("Gone?", ["a"], { signal: AbortSignal.abort() }),
		stops: async (ui) => { const stop = new AbortController(); setTimeout(() => stop.abort(), 60); return await ui.input("Gone?", "", { signal: stop.signal }); },
		two: (ui) => Promise.all([ui.select("First?", ["a"]), ui.confirm("Second?", "")]),
		notify: (ui) => { ui.notify("plain"); ui.notify("bad", "error"); ui.notify("odd", "warning"); },
		status: (ui) => { ui.setStatus("k", "busy"); ui.setStatus("k", undefined); },
		widget: (ui) => { ui.setWidget("w", ["a", "b"]); ui.setWidget("w", ["c"], { placement: "belowEditor" }); ui.setWidget("w", undefined); ui.setWidget("w", () => ({ render: () => [] })); ui.setWidget("long", Array.from({ length: 12 }, (_, at) => `${at}`)); },
		title: (ui) => { ui.setTitle("serum - here"); },
		text: (ui) => { ui.setEditorText("draft"); ui.pasteToEditor("more"); return [ui.getEditorText()]; },
		terminal: async (ui) => {
			ui.setWorkingMessage("x"); ui.setWorkingVisible(false); ui.setWorkingIndicator({ frames: ["a"] }); ui.setHiddenThinkingLabel("x"); ui.setFooter(() => {}); ui.setHeader(() => {});
			ui.addAutocompleteProvider(() => {}); ui.setEditorComponent(() => {}); ui.setToolsExpanded(true); ui.onTerminalInput(() => {})();
			return [await ui.custom(() => {}), ui.getEditorComponent(), ui.getToolsExpanded(), ui.getAllThemes(), ui.getTheme("dark"), ui.setTheme("dark"), typeof ui.theme.fg("accent", "x")];
		},
		mode: (_ui, ctx) => [ctx.mode, ctx.hasUI],
		later: (ui) => { void ui.input("Later?").then((said: any) => say("later", show(said))); },
		hangs: (ui) => ui.input("Nobody?"),
		broken: async (ui) => { ui.notify("first"); await ui.confirm("Sure?", "x"); throw new Error("after"); },
	};
	pi.registerTool({ name: "ask", description: "x", parameters: { type: "object", properties: {} }, async execute(_id: string, _args: any, _signal: any, _update: any, ctx: any) { return { content: [{ type: "text", text: show(await ctx.ui.input("From a tool?")) }], details: {} }; } });
	pi.registerFlag("ask-at", { type: "string", description: "x" });
	for (const name of ["session_before_switch", "session_shutdown", "session_start", "before_agent_start", "input", "tool_call", "agent_end", "ui_prompt_start", "ui_prompt_end"])
		pi.on(name, async (event: any, ctx: any) => {
			if (name.startsWith("ui_")) { if (pi.getFlag("ask-at")) say(name, event.kind, event.title); return; }
			if (pi.getFlag("ask-at") !== (event.reason === "startup" ? "startup" : name)) return;
			ctx.ui.notify(`${name} ${event.reason ?? ""}`);
			const said = await ctx.ui.confirm(name + "?", "x");
			say(name, show(said));
			if (name === "session_before_switch") return { cancel: !said };
			if (name === "tool_call" && !said) return { block: true, reason: "no" };
		});
	pi.registerCommand("go", { handler: async (way: string, ctx: any) => { say("got", show(await ways[way](ctx.ui, ctx))); } });
}
