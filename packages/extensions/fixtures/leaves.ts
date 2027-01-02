// Commands that go elsewhere in the session's tree, with a summary and without one.
export default (pi: any) => {
	const first = (ctx: any) => ctx.sessionManager.getEntries().find((entry: any) => entry.message?.role === "user").id;
	pi.on("session_before_tree", (_event: any, ctx: any) => ctx.ui.notify("leaving"));
	pi.registerCommand("leave", {
		handler: async (_args: string, ctx: any) => {
			await ctx.navigateTree(first(ctx), { summarize: true, customInstructions: "hold" });
			ctx.ui.notify("left");
		},
	});
	pi.registerCommand("back", {
		handler: async (_args: string, ctx: any) => {
			await ctx.navigateTree(first(ctx)).catch((error: Error) => ctx.ui.notify(error.message));
		},
	});
};
