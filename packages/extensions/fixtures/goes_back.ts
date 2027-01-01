// /back goes to the first message of the user, and has what is left summed up.
import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";

export default function (pi: ExtensionAPI) {
	pi.registerCommand("back", {
		handler: async (_args, ctx) => {
			const first = ctx.sessionManager.getEntries().find((entry: any) => entry.type === "message" && entry.message.role === "user");
			const { cancelled } = await ctx.navigateTree(first!.id, { summarize: true });
			console.error(`back ${cancelled ? "no" : "yes"}`);
		},
	});
}
