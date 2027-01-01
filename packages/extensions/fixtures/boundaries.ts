// Adds to the conversation when a turn ends and before the run settles. What it does is the prompt's first word. This file runs in
// pi as well, where it wrote the same lines.
const say = (...words: any[]) => console.error("@ " + words.join(" "));
const text = (content: any): string => (typeof content === "string" ? content : (content ?? []).map((block: any) => block.text ?? `[${block.type}]`).join("|"));
const short = (message: any) => `${message.role}:${message.role === "system" ? "…" : text(message.content ?? message.summary).trim().split("\n").pop()}`;
const look = (event: any) => {
	const { contextMessages, llmMessages, contextEntries, pendingMessages, canContinue } = event.context;
	say(event.type, event.outcome, `goes:${event.continue} can:${canContinue} drafts:${Array.isArray(event.entries) ? event.entries.map(({ type }: any) => type) : event.entries}`);
	say(" sees", contextMessages.map(short).join(", "), `(${contextEntries.length} entries, ${llmMessages.length} for the model)`);
	if (pendingMessages.length) say(" waits", pendingMessages.map(short).join(", "));
};
const note = (content: any, more: any = {}) => ({ type: "custom_message", customType: "n", content, display: true, ...more });
const edit = (targetId: string, replacement: any) => ({ type: "context_edit", targetId, replacement });
const cut = (firstKeptEntryId: any) => ({ type: "compaction", summary: "SUM", firstKeptEntryId, details: { a: 1 } });
const sent = { customType: "s", content: "sent", display: true };

export default (pi: any) => {
	let what = "";
	const first: Record<string, (event: any, ctx: any) => any> = {
		"turn-note-go": () => ({ entries: [note([{ type: "text", text: "x" }, { type: "text", text: "y" }], { details: { k: 1 } })], continue: true }),
		"turn-note": () => ({ entries: [note("more"), { type: "custom", customType: "c", data: { n: 1 } }] }),
		"turn-replaced": (e) => ({ entries: [edit(e.messageEntryId, null), note("again")], continue: "yes" }),
		"turn-omitted-go": (e) => ({ entries: [edit(e.messageEntryId, null)], continue: true }),
		"turn-result": (e) => ({ entries: [edit(e.toolResultEntryIds[0], { content: "one" }), edit(e.toolResultEntryIds[0], { content: "two" })] }),
		"turn-cut": (e) => ({ entries: [cut(e.messageEntryId), note("go")], continue: true }),
		"turn-cut-all": () => ({ entries: [cut(null), note("go")], continue: true }),
		"turn-go-alone": () => ({ continue: true }),
		"turn-no": () => ({ continue: false }),
		"turn-bad-target": () => ({ entries: [note("more"), edit("nope", null)], continue: true }),
		"turn-bad-edit": (e) => ({ entries: [edit(e.messageEntryId, { content: 3 })] }),
		"turn-bad-list": () => ({ entries: 3, continue: true }),
		"turn-odd": (e) => ({ entries: [{ type: "label", targetId: e.messageEntryId, label: "x" }, note("more")], continue: true }),
		"turn-bad-then-good": () => ({ entries: 3, continue: true }),
		"turn-chain": () => ({ entries: [note("one")], continue: true }),
		"turn-chain-no": () => ({ entries: [note("one")], continue: true }),
		"turn-throws": () => ({ entries: [note("one")], continue: true }),
		"turn-pushes": (e) => { e.entries.push(note("pushed")); e.continue = true; },
		"turn-steers": () => { pi.sendUserMessage("steered", { deliverAs: "steer" }); return { entries: [note("more")], continue: true }; },
		"turn-sends": () => { pi.sendMessage(sent); return { entries: [note("more")] }; },
		"turn-sends-quietly": () => { pi.sendMessage(sent, { triggerTurn: false }); return { continue: true }; },
		"settle-note-go": () => ({ entries: [note("more")], continue: true }),
		"settle-note": () => ({ entries: [note("more")] }),
		"settle-go-alone": () => ({ continue: true }),
		"settle-omitted-go": (_, ctx) => ({ entries: [edit(ctx.sessionManager.getLeafId(), null)], continue: true }),
		"settle-sends": () => { pi.sendMessage(sent); },
		"settle-follows": () => { pi.sendUserMessage("later", { deliverAs: "followUp" }); return { entries: [note("more")], continue: true }; },
		"settle-only-follows": () => { pi.sendUserMessage("later", { deliverAs: "followUp" }); },
		"settle-bad": () => ({ entries: [edit("nope", null)], continue: true }),
		"settle-aborts": (_, ctx) => { ctx.abort(); return { entries: [note("more")], continue: true }; },
		"settle-aborts-follows": (_, ctx) => { pi.sendUserMessage("later", { deliverAs: "followUp" }); ctx.abort(); return { entries: [note("more")], continue: true }; },
		"failed-turn": () => ({ entries: [note("more")], continue: true }),
		"failed-settle": () => ({ entries: [note("more")], continue: true }),
		"failed-omitted": (e) => ({ entries: [edit(e.messageEntryId, null)] }),
	};
	const second: Record<string, (event: any) => any> = {
		"turn-note": () => undefined,
		"turn-bad-then-good": () => ({ entries: [note("fine")] }),
		"turn-chain": (e) => ({ entries: [...e.entries, note("two")] }),
		"turn-chain-no": () => ({ continue: false }),
		"turn-throws": () => { throw new Error("oops"); },
		"turn-sends": () => undefined,
	};
	pi.on("before_agent_start", (event: any) => { what = event.prompt.split(" ")[0]; });
	pi.on("message_end", ({ message }: any) => {
		if (what.startsWith("failed") && message.role === "assistant" && text(message.content) === "first") return { message: { ...message, stopReason: "error", errorMessage: what === "failed-omitted" ? "overloaded" : "no" } };
	});
	for (const type of ["turn_end", "agent_before_settle"]) {
		let done = false, isNext = false;
		// A failed reply comes after one with a tool call, and the others start with the first turn.
		const isMine = (event: any) => !done && (type === "turn_end") === !what.includes("settle") && (!what.startsWith("failed") || event.outcome === "error");
		pi.on(type, (event: any, ctx: any) => {
			look(event);
			isNext = isMine(event);
			if (!isNext) return;
			done = true;
			return first[what]?.(event, ctx);
		});
		pi.on(type, (event: any) => {
			if (!isNext || !second[what]) return;
			look(event);
			return second[what](event);
		});
	}
	pi.on("agent_settled", ({ aborted }: any) => say("settled", aborted));
};
