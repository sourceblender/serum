// One command for each way to ask the user, and for each way a question ends.
export default function (pi: any) {
	const says = (what: unknown) => console.log(JSON.stringify(what) ?? "undefined");
	const command = (name: string, handler: any) => pi.registerCommand(name, { handler });
	command("choose", async (_: string, ctx: any) => says(await ctx.ui.select("Which one?", ["red", "blue"])));
	command("confirm", async (_: string, ctx: any) => says(await ctx.ui.confirm("Delete it?", "This can't be undone.")));
	command("line", async (_: string, ctx: any) => says(await ctx.ui.input("Your name?", "Ada")));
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
	pi.on("session_before_switch", async (event: any, ctx: any) =>
		event.targetSessionFile.includes("ask") ? { cancel: !(await ctx.ui.confirm("Leave?", "")) } : undefined);
	pi.on("session_shutdown", async (_: any, ctx: any) => {
		if (ctx.hasUI) says(["end", await ctx.ui.confirm("Really?", "")]);
		ctx.ui.notify("bye");
	});
}
