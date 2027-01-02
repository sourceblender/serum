export default function (pi: any) {
	pi.registerShortcut("alt+q", { description: "Second", handler: (ctx: any) => ctx.ui.notify("second", "warning") });
	pi.registerShortcut("f8", { description: "Custom", handler: (ctx: any) => ctx.ui.notify("eight", "error") });
	pi.registerShortcut("Shift+Ctrl+D", { handler: (ctx) => ctx.ui.notify("never") });
}
