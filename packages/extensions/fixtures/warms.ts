// Has its say on requests that only keep the cache warm. The second one is sent for it, and the third isn't.
export default function (pi: any) {
	let times = 0;
	pi.on("cache_warming_decision", (event: any) => {
		times++;
		const { type, action, continuationProbability } = event;
		console.error(`${type} ${times} ${action} ${continuationProbability} ${event.warmCost < event.missCost}`);
		return { action: "stop" };
	});
	pi.on("cache_warming_decision", () => { throw new Error("no idea"); });
	pi.on("cache_warming_decision", () => (times < 3 ? { action: "warm" } : undefined));
	pi.on("before_provider_headers", (event: any) => { event.headers["x-mine"] = "1"; });
	pi.on("before_provider_request", (event: any) => ({ ...event.payload, user: "me" }));
	pi.on("after_provider_response", (event: any) => console.error(`response ${event.status}`));
}
