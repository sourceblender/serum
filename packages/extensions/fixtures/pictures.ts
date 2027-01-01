// Puts pictures into what the model is sent: into the conversation, and into the finished request.
import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";

export default function (pi: ExtensionAPI) {
	const picture = (data: string) => ({ type: "image" as const, data, mimeType: "image/png" });
	pi.on("context", ({ messages }) => ({
		messages: [...messages, { role: "user" as const, content: [picture("AAAA"), picture("BBBB")], timestamp: 1 }],
	}));
	pi.on("before_provider_request", ({ payload }: any) => ({
		...payload,
		messages: [...payload.messages, { role: "user", content: [{ type: "text", text: "see" }, { type: "image_url", image_url: { url: "data:image/png;base64,CCCC" } }] }],
	}));
}
