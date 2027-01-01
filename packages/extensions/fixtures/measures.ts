// Says what the model sees of the conversation, and how much of its window that takes.
import { buildContextEntries, buildSessionContext, getLatestCompactionEntry, type ExtensionAPI } from "@earendil-works/pi-coding-agent";

export default function (pi: ExtensionAPI) {
	pi.registerCommand("measure", {
		handler: async (_args, ctx) => {
			const session = ctx.sessionManager, { entries, ...rest } = session.buildSessionProjection();
			const ids = session.buildContextEntries().map((entry) => entry.id);
			// The same from a list of entries.
			const again = buildSessionContext(session.getEntries(), session.getLeafId()), same = buildContextEntries(session.getEntries(), session.getLeafId()).map((entry) => entry.id);
			const odd = JSON.stringify(again) !== JSON.stringify(rest) || same.join() !== ids.join() || entries.map((entry) => entry.sourceEntry.id).join() !== ids.join()
				// Without a leaf it's the last entry, and `null` is the start, where nothing was said yet.
				|| JSON.stringify(buildSessionContext(session.getEntries())) !== JSON.stringify(buildSessionContext(session.getEntries(), session.getEntries().at(-1)?.id))
				|| getLatestCompactionEntry(session.getBranch())?.id !== (entries[0]?.sourceEntry.type === "compaction" ? ids[0] : undefined);
			pi.sendUserMessage(JSON.stringify({ used: ctx.getContextUsage(), ids, ...rest, ...(odd && { odd }) }));
		},
	});
}
