// Its timer is due before the handler is done, and fails right after.
export default function (pi: any) {
	pi.on("agent_start", () => {
		setTimeout(() => { throw new Error("just after"); }, 1);
		const until = Date.now() + 5;
		while (Date.now() < until);
	});
}
