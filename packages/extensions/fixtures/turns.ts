// Listens to the start of a turn and to nothing else that counts them.
export default function (pi: any) {
	const seen: number[] = [];
	pi.on("turn_start", (event: any) => { seen.push(event.turnIndex); });
	pi.on("session_shutdown", () => { throw new Error(`turns ${seen}`); });
}
