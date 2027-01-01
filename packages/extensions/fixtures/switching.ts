// Tells of every change of the model and the session, and keeps some sessions from being left.
export default function (pi: any) {
	const now = (ctx: any) => `${ctx.model.provider}/${ctx.model.id} ${ctx.thinkingLevel}=${pi.getThinkingLevel()}`;
	pi.on("session_start", (_: any, ctx: any) => console.log(`start ${now(ctx)} ${JSON.stringify(ctx.model)}`));
	pi.on("model_select", (event: any, ctx: any) => console.log(`model ${event.previousModel.id}>${event.model.id} ${event.source} ${now(ctx)}`));
	pi.on("thinking_level_select", (event: any, ctx: any) => console.log(`level ${event.previousLevel}>${event.level} ${now(ctx)}`));
	pi.on("session_info_changed", () => { throw new Error("no names"); });
	pi.on("session_info_changed", (event: any) => console.log(`name ${event.name}`));
	pi.on("session_before_switch", (event: any) => {
		if (event.targetSessionFile.includes("boom")) throw new Error("boom");
		if (event.targetSessionFile.includes("stay")) return { cancel: true };
	});
	pi.on("session_before_switch", (event: any) => console.log(`asked ${event.reason} ${event.targetSessionFile}`));
	pi.registerCommand("call", { handler: async (args: string) => pi.setSessionName(args) });
}
