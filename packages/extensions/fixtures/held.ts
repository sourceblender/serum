// Something goes wrong while a command waits for `/free`, and when no command runs at all.
export default function (pi: any) {
	const words = ["no bus", "no bus again", "no bus at last"];
	let free = () => {};
	pi.events.on("bus", () => { throw new Error(words.shift()); });
	const command = (name: string, handler: any) => pi.registerCommand(name, { handler });
	command("hold", async () => { await new Promise<void>((go) => { free = go; }); });
	command("free", async () => { free(); });
	command("bus", async () => { pi.events.emit("bus", 1); });
	command("late", async () => { setTimeout(() => pi.events.emit("bus", 1), 50); });
	command("bye", async (_args: string, ctx: any) => { ctx.shutdown(); });
}
