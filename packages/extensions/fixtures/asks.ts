// One command for each way to ask the user, and for each way a question ends.
export default function (pi: any) {
	const says = (what: unknown) => console.log(JSON.stringify(what) ?? "undefined");
	const command = (name: string, handler: any) => pi.registerCommand(name, { handler });
	command("choose", async (_: string, ctx: any) => says(await ctx.ui.select("Which one?", ["red", "blue"])));
	command("confirm", async (_: string, ctx: any) => says(await ctx.ui.confirm("Delete it?", "This can't be undone.")));
	command("kind", async (_: string, ctx: any) => says(await ctx.ui.select("Deploy to production?", ["Deploy", "Cancel"], { blockedKind: "permission" })));
	command("line", async (_: string, ctx: any) => says(await ctx.ui.input("Your name?", "Ada")));
	command("lines", async (_: string, ctx: any) => says(await ctx.ui.editor("Edit it", "one\ntwo")));
	command("both", async (_: string, ctx: any) => says(await Promise.all([ctx.ui.select("First?", ["1"]), ctx.ui.input("Second?")])));
	command("soon", async (_: string, ctx: any) => says(await ctx.ui.confirm("Quick?", "", { timeout: 30 })));
	command("abort", async (_: string, ctx: any) => {
		const stop = new AbortController();
		setTimeout(() => stop.abort(), 30);
		says(await ctx.ui.input("Still there?", "", { signal: stop.signal }));
		says(await ctx.ui.input("Too late", "", { signal: stop.signal }));
	});
	command("notices", (_: string, ctx: any) => {
		ctx.ui.notify("plain");
		ctx.ui.notify("careful", "warning");
		ctx.ui.notify("broken", "error");
	});
	command("status", (what: string, ctx: any) => {
		ctx.ui.setStatus("b", ctx.ui.theme.fg("accent", ctx.ui.theme.bold("two\n  lines")));
		ctx.ui.setStatus("a", "first");
		ctx.ui.setStatus("c", "gone");
		ctx.ui.setStatus("c", undefined);
		if (what === "again") ctx.ui.setStatus("a", "changed");
	});
	command("widgets", (what: string, ctx: any) => {
		ctx.ui.setWidget("under", ["below"], { placement: "belowEditor" });
		ctx.ui.setWidget("plan", ["one", "", "two"]);
		ctx.ui.setWidget("gone", ["gone"]);
		ctx.ui.setWidget("gone", undefined);
		ctx.ui.setWidget("long", Array.from({ length: 30 }, (_, at) => `line ${at}`));
		// Done once it's drawn, so the chat doesn't end before.
		if (what === "component") return new Promise<void>((drawn) => ctx.ui.setWidget("long", () => ({
			render(width: number) { drawn(); return [`drawn ${width}`]; }, invalidate() {},
		})));
	});
	command("prompt", (_: string, ctx: any) => {
		ctx.ui.setTitle("my title");
		process.stdout.write("\x1b]777;notify;a;b\x07");
		ctx.ui.setWorkingMessage("Thinking hard");
		ctx.ui.setEditorText("old");
		ctx.ui.setEditorText("dear ");
		ctx.ui.pasteToEditor("Ada\tL");
	});
	command("working", (what: string, ctx: any) => {
		ctx.ui.setWorkingMessage("Thinking hard");
		if (what === "hidden") ctx.ui.setWorkingVisible(false);
		if (what === "default") ctx.ui.setWorkingMessage();
		if (what === "label") ctx.ui.setHiddenThinkingLabel("Pondering");
		if (what === "no label") { ctx.ui.setHiddenThinkingLabel("Pondering"); ctx.ui.setHiddenThinkingLabel(); }
		if (what === "moving") ctx.ui.setWorkingIndicator({ frames: ["\x1b[31m●\x1b[39m", "○"], intervalMs: 100 });
		if (what === "pi's") ctx.ui.setWorkingIndicator({ intervalMs: 0 });
		if (what === "gone") { ctx.ui.setWorkingIndicator({}); ctx.ui.setWorkingIndicator({ frames: [] }); }
		if (what === "usual") { ctx.ui.setWorkingIndicator({}); ctx.ui.setWorkingIndicator(); }
	});
	pi.on("session_before_switch", async (event: any, ctx: any) =>
		event.targetSessionFile.includes("ask") ? { cancel: !(await ctx.ui.confirm("Leave?", "")) } : undefined);
	pi.on("session_shutdown", async (_: any, ctx: any) => {
		if (ctx.hasUI) says(["end", await ctx.ui.confirm("Really?", "")]);
		ctx.ui.notify("bye");
	});
}
