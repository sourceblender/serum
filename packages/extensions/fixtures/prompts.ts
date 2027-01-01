// Changes what the user typed and what the model is told, by the words in the prompt.
import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";

export default function (pi: ExtensionAPI) {
	pi.on("input", ({ text, source, streamingBehavior }) => {
		if (source === "extension") console.log(`asked ${text} ${streamingBehavior ?? "now"}`);
		if (text.startsWith("answer")) return { action: "handled" };
		if (text.startsWith("broken")) throw new Error("no input");
		if (text.startsWith("loud")) return { action: "transform", text: text.toUpperCase() };
	});
	pi.on("input", ({ text }) => text.startsWith("LOUD") ? { action: "transform", text: `${text}!` } : { action: "continue" });
	pi.on("before_agent_start", async (event, ctx) => {
		const options = event.systemPromptOptions, prompt = event.messageType === "user" ? event.prompt : "";
		if (prompt.includes("slow")) await new Promise((done) => setTimeout(done, 400));
		if (prompt.includes("fewer")) options.selectedTools = ["grep", "nope", "read"];
		if (prompt.includes("just-bash")) options.selectedTools = ["bash"];
		if (prompt.includes("section")) options.sections.extra = "be kind";
		if (prompt.includes("nameless")) options.sections["No Name"] = "x";
		if (prompt.includes("hint")) return { message: { customType: "hint", content: "a hint", display: true } };
		if (prompt.includes("only")) return { systemPrompt: "Only this" };
		if (ctx.getSystemPrompt() !== event.systemPrompt) throw new Error("two prompts");
	});
	pi.on("before_agent_start", (event) => {
		if (event.systemPrompt.includes("<extra>\nbe kind\n</extra>")) console.log("sees the section");
		if (event.systemPrompt === "Only this") return { systemPrompt: "Only this, twice" };
	});
	pi.registerCommand("both", {
		handler: async () => {
			pi.sendUserMessage("loud one");
			pi.sendUserMessage("two", { deliverAs: "followUp" });
		},
	});
}
