// Commands that take until `/free`, or for ever, and others to run beside them.
import type { ExtensionAPI, ExtensionCommandContext } from "@earendil-works/pi-coding-agent";

export default function (pi: ExtensionAPI) {
	let free = () => {}, begins = () => {};
	const freed = new Promise<void>((go) => { free = go; });
	const command = (name: string, handler: (ctx: ExtensionCommandContext) => unknown) =>
		pi.registerCommand(name, { handler: async (_args, ctx) => { await handler(ctx); } });
	pi.on("agent_start", () => begins());
	pi.on("input", ({ text }: any) => text === "eat" ? { action: "handled" } : undefined);
	command("held", async () => { await freed; await new Promise((go) => setTimeout(go, 80)); });
	command("free", () => free());
	command("quick", () => {});
	command("later", () => pi.sendUserMessage("/quick later", { deliverAs: "followUp" }));
	command("says", async (ctx) => {
		const begun = new Promise<void>((go) => { begins = go; });
		pi.sendUserMessage("go on");
		await begun;
		await ctx.waitForIdle();
	});
	command("bye", (ctx) => ctx.shutdown());
}
