// Brings a skill, a prompt file and a theme along, and shows what can be typed.
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";

const here = join(dirname(fileURLToPath(import.meta.url)), "brought");

export default function (pi: ExtensionAPI) {
	const typed = () => pi.getCommands().map(({ name, sourceInfo }) => `${name} ${sourceInfo.source}`).join(", ");
	pi.on("session_start", () => console.log(`start: ${typed()}`));
	pi.on("resources_discover", ({ reason, cwd }, ctx) => {
		console.log(`discover: ${reason} ${cwd === ctx.cwd}`);
		return { skillPaths: [join(here, "SKILL.md")], promptPaths: [join(here, "more"), "nowhere.md"], themePaths: [join(here, "themes"), "nowhere.json"] };
	});
	pi.on("resources_discover", async () => {
		throw new Error("nothing to bring");
	});
	pi.on("resources_discover", () => ({ skillPaths: [7] }) as never);
	pi.on("before_agent_start", ({ systemPromptOptions }) => {
		console.log(`then: ${typed()}; ${systemPromptOptions.skills?.map(({ name, sourceInfo }) => `${name} ${sourceInfo.source}`)}`);
	});
}
