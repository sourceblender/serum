// Marks, goes back and renames, and notes each name it hears of.
import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";

export default function (pi: ExtensionAPI) {
	const said = (ctx: any) => ctx.sessionManager.getEntries().filter((entry: any) => entry.message?.role === "user");
	pi.on("session_info_changed", ({ name }, ctx) => { pi.appendEntry("heard", `${name} ${ctx.sessionManager.getSessionName()}`); });
	pi.registerCommand("mark", { description: "Marks the first prompt", handler: async (_args, ctx) => { pi.setLabel(said(ctx)[0].id, "here"); } });
	pi.registerCommand("back", { handler: async (args, ctx) => { await ctx.navigateTree(said(ctx)[Number(args)].id); } });
	pi.registerCommand("call", { handler: async (args) => { pi.setSessionName(args); } });
}
