// Shows each request and its answer, and changes the request by what the prompt says.
import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";

export default function (pi: ExtensionAPI) {
	let mode: unknown;
	pi.on("input", ({ text }) => {
		mode = text;
	});
	pi.on("message_start", ({ message }) => console.log(`start ${message.role}`));
	pi.on("message_end", ({ message }) => console.log(`message ${message.role} ${(message as { errorMessage?: string }).errorMessage ?? ""}`));
	pi.on("before_provider_headers", ({ headers }) => {
		console.log(`headers ${JSON.stringify(headers)}`);
		if (mode === "headers") headers["X-Mine"] = "1";
		if (headers["X-Model"]) Object.assign(headers, { "x-model": null, "X-Two": "b", "X-Api-Key": "theirs" });
		if (mode === "key") headers.Authorization = "Bearer other";
		if (mode === "no key") headers.authorization = null;
		if (mode === "throws") {
			headers["X-Half"] = "1";
			throw new Error("no headers");
		}
	});
	pi.on("before_provider_headers", ({ headers }) => console.log(`then ${headers["X-Mine"]}`));
	pi.on("before_provider_request", ({ payload }) => {
		const body = payload as Record<string, unknown>;
		console.log(`request ${body.model}`);
		if (mode === "body") return { ...body, temperature: 0.5 };
		if (mode === "bare") return { model: body.model };
		if (mode === "inside") body.temperature = 0.25;
		if (mode === "nothing") return null;
		if (mode === "throws") throw new Error("no request");
	});
	pi.on("before_provider_request", ({ payload }) => console.log(`then ${(payload as { temperature?: number } | null)?.temperature}`));
	pi.on("after_provider_response", ({ status, headers }) => {
		console.log(`response ${status} ${headers["x-request-id"]}`);
		if (mode === "throws") throw new Error("no response");
	});
	pi.on("provider_stream_event", ({ type, provider, api, model, data }) => {
		console.log(`stream ${provider} ${api} ${model} ${Object.keys(data as object).includes("choices")}`);
		if (mode === "throws") throw new Error("no stream");
	});
}
