// Answers a model that asked for a look at the screen, which takes a picture.
import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";

export default function (pi: ExtensionAPI) {
	pi.on("before_provider_request", ({ payload }: any) => ({
		...payload,
		input: [{ type: "computer_call_output", call_id: "1", output: { type: "computer_screenshot", image_url: "data:image/png;base64,AAAA" } }],
	}));
}
