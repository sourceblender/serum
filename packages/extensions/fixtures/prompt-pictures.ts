// Sends pictures, and changes those of a prompt.
import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";

// 5 by 4 pixels. The model can't have it as it is, so Serum makes a PNG of it.
const bmp = { type: "image" as const, mimeType: "image/bmp", data: "Qk12AAAAAAAAADYAAAAoAAAABQAAAAQAAAABABgAAAAAAEAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA==" };
const words = (text: string) => ({ type: "text" as const, text });

export default function (pi: ExtensionAPI) {
	pi.registerCommand("several", { handler: async () => { pi.sendUserMessage([words("a"), bmp, words("b"), bmp]); } });
	pi.registerCommand("queues", { handler: async () => {
		pi.sendUserMessage("first");
		pi.sendUserMessage([words("now"), bmp], { deliverAs: "steer" });
		pi.sendUserMessage([words("then"), bmp], { deliverAs: "followUp" });
	} });
	pi.on("input", ({ text }) => {
		if (text === "swap") return { action: "transform", text: "swapped", images: [bmp] };
		if (text === "keep") return { action: "transform", text: "kept" };
		if (text === "drop") return { action: "transform", text: "dropped", images: [] };
	});
	pi.on("input", ({ text, images }) => text === "told" || text === "swapped" ? { action: "transform", text: `${text} ${images?.map((one) => one.mimeType)}` } : undefined);
	pi.on("before_agent_start", ({ prompt, images }) => prompt === "start" ? { message: { customType: "sees", content: `sees ${images?.map((one) => one.mimeType)}`, display: true } } : undefined);
}
