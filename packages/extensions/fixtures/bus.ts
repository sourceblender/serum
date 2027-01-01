// Hears what `bus-sends.ts` says, and says what it heard.
import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";

export default function (pi: ExtensionAPI) {
	const heard: unknown[] = [];
	pi.events.on("told", (data) => { heard.push(data); });
	pi.events.on("told", () => { throw new Error("no good"); });
	pi.events.on("told", async () => { await new Promise((resolve) => setTimeout(resolve, 5)); throw new Error("no good later"); });
	const off = pi.events.on("told", () => { heard.push("once"); off(); });
	pi.events.on("list", (data) => { (data as unknown[]).push(...heard); });
	try { pi.getSettings(); } catch (error) { heard.push((error as Error).message.split(".")[0]); }
	pi.registerTool({
		name: "old", label: "Old", description: "Takes an old form", parameters: { type: "object", properties: { at: { type: "number" } }, required: ["at"] } as any,
		prepareArguments: (args: any) => ("where" in args ? { at: args.where } : args),
		execute: async (_id, args: any) => ({ content: [{ type: "text", text: `at ${JSON.stringify(args)} of ${heard.length}` }], details: {} }),
	});
	pi.registerTool({
		name: "new", label: "New", description: "Counts with it", parameters: { type: "object", properties: {} } as any,
		execute: async () => { heard.push("new"); return { content: [{ type: "text", text: `now ${heard.length}` }], details: {} }; },
	});
}
