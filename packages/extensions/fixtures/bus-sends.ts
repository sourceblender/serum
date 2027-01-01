// Talks to `bus.ts`, which is loaded before.
import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";

export default function (pi: ExtensionAPI) {
	pi.events.emit("told", "while loading");
	pi.on("before_agent_start", async () => {
		const shared = { n: 1 };
		pi.events.emit("told", shared);
		shared.n = 2;
		pi.events.emit("nobody", 1);
		const list: unknown[] = [];
		pi.events.emit("list", list);
		await new Promise((resolve) => setTimeout(resolve, 40));
		const mine = pi.getSettings() as any;
		mine.retry.enabled = "changed";
		console.error(JSON.stringify([list, pi.getSettings()]));
	});
}
