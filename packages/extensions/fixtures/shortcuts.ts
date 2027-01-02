// Shortcuts: free ones, one in place of something that Serum's prompt does, and one that is reserved.
export default function (pi: any) {
	const say = (what: string) => async (ctx: any) => ctx.ui.notify(`${what} ${ctx.mode} ${ctx.isIdle()} ${ctx.newSession === undefined}`, "info");
	pi.registerShortcut("ctrl+shift+u", { description: "Free", handler: () => {} });
	pi.registerShortcut("ctrl+shift+u", { description: "Free one", handler: say("free") });
	pi.registerShortcut("Alt+Q", { handler: say("first") });
	pi.registerShortcut("ctrl+y", { description: "No yank", handler: say("yank") });
	pi.registerShortcut("ctrl+l", { description: "Reserved", handler: say("never") });
	pi.registerShortcut("alt+w", { handler() { throw new Error("broke"); } });
	pi.registerShortcut("alt+e", { handler: async () => { throw new Error("broke later"); } });
	pi.registerCommand("late", { handler: async () => pi.registerShortcut("alt+r", { description: "Late", handler: say("late") }) });
	pi.registerCommand("keys", { handler: async (_: string, ctx: any) => void ctx.ui.custom((_t: any, _h: any, keys: any) => ({ render: () => [`yank is ${keys.getKeys("tui.editor.yank")}`], invalidate() {} })) });
}
