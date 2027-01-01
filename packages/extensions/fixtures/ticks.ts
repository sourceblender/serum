// Does things on its own while the model is busy: nobody calls it then. A test puts its own folder for FOLDER.
import { writeFileSync } from "node:fs";
export default function (pi: any) {
	pi.on("agent_start", () => {
		let left = 3;
		const ticking = setInterval(async () => {
			if (--left > 0) return;
			clearInterval(ticking);
			const { stdout } = await pi.exec("echo", ["by itself"]);
			pi.registerTool({ name: "ticked", description: stdout.trim(), parameters: { type: "object", properties: {} }, async execute() { return { content: [] }; } });
			console.log("ticked");
			// Serum passes the line on after the next timer, so the file comes with the one after that.
			setTimeout(() => setTimeout(() => writeFileSync("FOLDER/ticked", ""), 1), 1);
		}, 5);
		setTimeout(() => { throw new Error("out of step"); }, 1);
		setTimeout(async () => { throw new Error("out of reach"); }, 2);
	});
}
