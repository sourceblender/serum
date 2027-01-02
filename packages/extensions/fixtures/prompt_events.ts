// Says when pi waits for the user, in commands `/go <way>`.
export default function (pi: any) {
	const say = (...words: any[]) => console.error(["@", ...words].join(" "));
	for (const name of ["ui_prompt_start", "ui_prompt_end"]) {
		pi.on(name, ({ type, ...event }: any, ctx: any) => { say(type.slice(10), JSON.stringify(event), ctx.hasUI); });
	}
	pi.on("ui_prompt_start", ({ title }: any) => { if (title === "broken") throw new Error("no start"); });
	pi.on("ui_prompt_end", async ({ title }: any) => { if (title === "slow") { await new Promise((done) => setTimeout(done, 40)); say("slow is over"); } });
	const ways: Record<string, (ui: any) => any> = {
		select: (ui) => ui.select("Which?", ["a", "b"]),
		confirm: (ui) => ui.confirm("Sure?", "Really"),
		input: (ui) => ui.input("Name?", "nobody"),
		editor: (ui) => ui.editor("Text?", "old"),
		custom: (ui) => ui.custom(() => ({ render: () => [], invalidate() {} })),
		untitled: (ui) => ui.input("", ""),
		two: (ui) => Promise.all([ui.select("First?", ["a"]), ui.confirm("Second?", "")]),
		row: async (ui) => [await ui.input("One?"), await ui.input("Two?")],
		stopped: (ui) => ui.select("Gone?", ["a"], { signal: AbortSignal.abort() }),
		late: (ui) => ui.select("Late?", ["a"], { timeout: 30 }),
		broken: (ui) => ui.input("broken"),
		slow: (ui) => ui.input("slow"),
		notify: (ui) => ui.notify("hello"),
	};
	pi.registerCommand("go", { handler: async (way: string, ctx: any) => { say("go", way); say("got", JSON.stringify(await ways[way](ctx.ui)) ?? "nothing"); } });
}
