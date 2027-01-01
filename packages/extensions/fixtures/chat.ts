// Tells what it hears in a chat.
export default function (pi: any) {
	pi.on("session_start", (event: any, ctx: any) => console.log(`start ${event.reason} ${event.previousSessionFile ?? "-"} ${ctx.mode}`));
	pi.on("session_shutdown", (event: any) => console.log(`end ${event.reason} ${event.targetSessionFile ?? "-"}`));
	pi.registerCommand("hello", {
		description: "Greets, and asks the model",
		handler: async (args: string) => {
			console.log(`hello ${args}`);
			pi.sendUserMessage("from the command");
		},
	});
}
