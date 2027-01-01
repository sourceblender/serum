// Shows the colors that it's given, and chooses other themes.
import { colorToHex, mixColors, Text } from "@earendil-works/pi-tui";
import { Theme } from "@earendil-works/pi-coding-agent";

const shown = (theme: any) => JSON.stringify({
	name: theme.name, mode: theme.getColorMode(), appearance: theme.appearance,
	codes: Object.fromEntries(Object.keys(theme.colors).map((token) => {
		let code; try { code = theme.getFgAnsi(token); } catch { code = theme.getBgAnsi(token); }
		return [token, [code, colorToHex(theme.colors[token])]];
	})),
	mixed: colorToHex(mixColors(theme.colors.accent, theme.colors.error, 0.3)),
	styled: theme.fg("dim", "a") + theme.bg("selectedBg", "b") + theme.style("d", { fg: "accent", bg: "selectedBg", italic: true }),
});

export default function (pi: any) {
	let draws = 0;
	pi.registerTool({
		name: "swatch", label: "swatch", description: "Shows a color", parameters: { type: "object", properties: {} },
		async execute() { return { content: [{ type: "text", text: "done" }], details: {} }; },
		renderCall: (args: any, theme: any) => args.all ? { render: () => [shown(theme)], invalidate() {} } : new Text(`${theme.name} ${theme.fg("accent", "x")} ${++draws}`, 0, 0),
	});
	pi.registerCommand("status", { handler: async (_args: string, ctx: any) => { ctx.ui.setStatus("a", ctx.ui.theme.fg("accent", "on")); ctx.ui.setWidget("w", [ctx.ui.theme.fg("error", "red") + " plain"]); } });
	// Everything that stays on the screen, and keeps what it drew until it's told.
	pi.registerCommand("stay", { handler: async (_args: string, ctx: any) => {
		const part = (_tui: any, theme: any) => { let kept: string[] | undefined; return { render: () => kept ??= [`${theme.name} ${theme.fg("accent", "x")}`], invalidate() { kept = undefined; } }; };
		ctx.ui.setHeader(part); ctx.ui.setFooter(part); ctx.ui.setWidget("w", part);
		ctx.ui.custom(part, { overlay: true });
		ctx.ui.custom(part);
	} });
	pi.registerCommand("themes", { handler: async (_args: string, ctx: any) => {
		console.log(ctx.ui.getAllThemes().map((one: any) => `${one.name}${one.path ? `=${one.path}` : ""}`).join(" "));
		console.log(`${ctx.ui.getTheme("light")?.getFgAnsi("accent") === undefined} ${ctx.ui.getTheme("nowhere")}`);
	} });
	pi.registerCommand("wear", { handler: async (name: string, ctx: any) => { console.log(`${JSON.stringify(ctx.ui.setTheme(name))} ${ctx.ui.theme.name}`); } });
	pi.registerCommand("make", { handler: async (_args: string, ctx: any) => {
		const { fg, bg } = { fg: {} as any, bg: {} as any };
		for (const token of Object.keys(ctx.ui.theme.colors)) (token.endsWith("Bg") ? bg : fg)[token] = "#123456";
		console.log(`${JSON.stringify(ctx.ui.setTheme(new Theme({ ...fg, text: "", dim: 140 }, bg, "truecolor")))} ${ctx.ui.theme.getFgAnsi("accent") === "\x1b[38;2;18;52;86m"}`);
	} });
}
