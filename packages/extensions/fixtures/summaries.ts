// Writes the summary itself, or has a say in it, by what follows `/compact`.
import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";

export default function (pi: ExtensionAPI) {
	// Stops it where the words say: before its request, or a little later.
	let arm: string | undefined;
	pi.on("before_provider_headers", (_event, ctx) => {
		if (arm === "headers") ctx.abort();
		if (arm === "timer") setTimeout(() => ctx.abort(), 200);
		arm = undefined;
	});
	pi.on("session_before_compact", ({ preparation, branchEntries, customInstructions, reason, willRetry, signal }, ctx) => {
		const { messagesToSummarize, turnPrefixMessages, isSplitTurn, firstKeptEntryId, tokensBefore, fileOps, settings } = preparation;
		console.log(`before ${reason} ${willRetry} ${messagesToSummarize.map(({ role }) => role)} ${turnPrefixMessages.length} ${isSplitTurn}`);
		console.log(`files ${[...fileOps.read]}/${[...fileOps.written]}/${[...fileOps.edited]} keep ${settings.keepRecentTokens} ${signal.aborted} idle ${ctx.isIdle()}`);
		if (!branchEntries.some(({ id }) => id === firstKeptEntryId)) throw new Error("nothing is kept");
		arm = customInstructions;
		if (customInstructions === "mine") return { compaction: { summary: "MY SUMMARY", firstKeptEntryId, tokensBefore, details: { by: "me" } } };
		if (customInstructions === "cancel") return { cancel: true };
		if (customInstructions === "stop") return ctx.abort();
		if (customInstructions === "broken") throw new Error("no summary today");
		if (customInstructions === "odd") return { compaction: {} as never };
	});
	pi.on("session_before_compact", ({ customInstructions }) => {
		console.log(`second ${customInstructions}`);
	});
	pi.on("session_compact", ({ compactionEntry, fromExtension, reason }, ctx) => {
		const { summary, fromHook, id, details } = compactionEntry;
		console.log(`after ${reason} ${fromExtension} ${fromHook} ${id === ctx.sessionManager.getLeafId()} ${summary.slice(0, 10)} ${JSON.stringify(details)} idle ${ctx.isIdle()}`);
	});
	pi.on("session_compact_failed", ({ reason, aborted, errorMessage, fromExtension, willRetry }, ctx) => {
		console.log(`failed ${reason} ${aborted} ${errorMessage} ${fromExtension} ${willRetry} idle ${ctx.isIdle()}`);
	});
}
