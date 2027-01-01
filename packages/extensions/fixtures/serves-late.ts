// A command brings an MCP server. It is taken back later, when nothing else goes on.
import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";
import { existsSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";

// A busy computer may tell it to stop before it sees that its input ended. Without the first line some shells then skip the second.
const SERVER = String.raw`
trap exit TERM
trap ': >"$1/gone"' EXIT
while read -r line; do : >"$1/there"; done`;

export default function (pi: ExtensionAPI) {
	pi.registerCommand("bring", {
		description: "Brings a server and takes it back",
		handler: async () => {
			const work = async () => {
				const folder = mkdtempSync(`${tmpdir()}/serves-`);
				const came = async (name: string) => {
					for (let tries = 0; tries < 250 && !existsSync(`${folder}/${name}`); tries++) await new Promise((resolve) => setTimeout(resolve, 20));
					return existsSync(`${folder}/${name}`);
				};
				pi.registerMcpServer("late", { command: "/bin/sh", args: ["-c", SERVER, "server", folder] } as any);
				const there = await came("there");
				pi.unregisterMcpServer("late");
				console.error(`there ${there}, gone ${await came("gone")}`);
				rmSync(folder, { recursive: true });
			};
			setTimeout(work, 50);
		},
	});
}
