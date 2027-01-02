// Takes the terminal, as pi's example `interactive-shell.ts` does, and writes down how far it is: nothing else gets out meanwhile.
import { spawnSync } from "node:child_process";
import { appendFileSync } from "node:fs";

export default (pi: any) => {
	const command = (name: string, run: (tui: any, mark: (text: string) => void, done: (value?: any) => void) => any) => pi.registerCommand(name, {
		handler: async (file: string, ctx: any) => {
			const mark = (text: string) => appendFileSync(file, `${text}\n`);
			try { await ctx.ui.custom((tui: any, _theme: any, _keys: any, done: any) => { run(tui, mark, done); return { render: () => [], invalidate() {} }; }); } catch (error: any) { mark(`failed: ${error.message}`); }
		},
	});
	let left: any;
	command("takes", (tui, mark, done) => {
		mark("asks"); tui.stop(); tui.stop();
		mark("has it"); spawnSync("sleep", ["0.4"]);
		mark("is done"); tui.start(); tui.start(); done();
	});
	command("falls", (tui, mark) => { mark("asks"); tui.stop(); mark("has it"); throw new Error("fell over"); });
	command("keeps", (tui, mark, done) => { mark("asks"); tui.stop(); mark("has it"); left = tui; done(); });
	command("late", (_tui, mark, done) => { left.start(); mark("gave back late"); done(); });
};
