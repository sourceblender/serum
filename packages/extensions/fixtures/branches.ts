// Has a say when the user goes to another part of the conversation, by the wish in `customInstructions`.
import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";

export default function (pi: ExtensionAPI) {
	pi.on("session_before_tree", ({ preparation, signal }, ctx) => {
		const { targetId, oldLeafId, commonAncestorId, entriesToSummarize, userWantsSummary, customInstructions, replaceInstructions, label } = preparation;
		const kind = (id: string | null) => { const entry: any = id && ctx.sessionManager.getEntry(id); return entry ? entry.message?.role ?? entry.type : id; };
		console.log(`before ${kind(targetId)} ${kind(oldLeafId)} ${kind(commonAncestorId)} [${entriesToSummarize.map(({ id }) => kind(id))}] ${userWantsSummary} ${customInstructions} ${replaceInstructions} ${label} ${oldLeafId === ctx.sessionManager.getLeafId()} ${signal.aborted} ${ctx.isIdle()}`);
		if (customInstructions === "mine") return { summary: { summary: "MY BRANCH", details: { by: "me" }, usage: { input: 70, output: 7, cacheRead: 0, cacheWrite: 0, totalTokens: 77, cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, total: 2 } } }, label: "theirs" };
		if (customInstructions === "empty") return { summary: { summary: "" } };
		if (customInstructions === "null") return { summary: null } as any;
		if (customInstructions === "stop") return ctx.abort();
		if (customInstructions === "cancel") return { cancel: true };
		if (customInstructions === "broken") throw new Error("no move today");
		if (customInstructions === "other" || customInstructions === "both") return { customInstructions: "Only the colors", replaceInstructions: true };
		if (customInstructions === "name") return { label: "named" };
	});
	pi.on("session_before_tree", ({ preparation }) => {
		console.log(`second ${preparation.customInstructions}`);
		// Only what the last one gives counts.
		if (preparation.customInstructions === "both") return { label: "last" };
	});
	pi.on("session_tree", ({ newLeafId, oldLeafId, summaryEntry, fromExtension }, ctx) => {
		const text = summaryEntry && `${summaryEntry.summary.slice(-9)} ${summaryEntry.fromHook} ${JSON.stringify(summaryEntry.details)} ${summaryEntry.usage?.cost.total} ${summaryEntry.parentId === null}`;
		const leaf: any = newLeafId && ctx.sessionManager.getEntry(newLeafId);
		console.log(`after ${leaf ? leaf.message?.role ?? leaf.type : newLeafId} ${leaf?.label} ${newLeafId === ctx.sessionManager.getLeafId()} ${!!oldLeafId && oldLeafId !== newLeafId} ${text} ${fromExtension} ${ctx.isIdle()}`);
	});
}
