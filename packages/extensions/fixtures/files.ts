// Notes in a file of its own, as many of pi's examples keep them: Node's modules under each of their names.
import * as fs from "node:fs";
import { readFile, writeFile } from "fs/promises";
import os from "os";
import path, { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";

const here = dirname(fileURLToPath(import.meta.url));

export default function (pi: ExtensionAPI) {
	pi.registerTool({
		name: "files",
		label: "Files",
		description: "Keeps a note",
		parameters: { type: "object", properties: { folder: { type: "string" } } },
		async execute(_id, { folder }: { folder: string }) {
			const lines: unknown[] = [fs.existsSync(join(here, "files.ts")), path.isAbsolute(os.tmpdir()), process.cwd() === path.resolve(".")];
			fs.mkdirSync(join(folder, "a/b"), { recursive: true });
			await writeFile(join(folder, "a/note.txt"), "h\u00e9llo\0 \ud800", { encoding: "utf-8", mode: 0o600 });
			lines.push(await readFile(join(folder, "a/note.txt"), "utf8") === "h\u00e9llo\0 \ufffd", (fs.statSync(join(folder, "a/note.txt")).mode & 0o777).toString(8));
			fs.writeFileSync(join(folder, "broken"), new Uint8Array([0x41, 0xe2, 0x82, 0xff, 0x42]));
			lines.push(fs.readFileSync(join(folder, "broken"), "utf8") === "A\ufffd\ufffdB", fs.readFileSync(join(folder, "broken")).toString("base64"));
			lines.push(fs.readdirSync(folder, { withFileTypes: true }).map((entry) => `${entry.name}:${entry.isDirectory()}`).join());
			for (const run of [() => fs.readFileSync(folder), () => fs.rmdirSync(join(folder, "a")), () => fs.readFileSync(join(folder, "pipe")), () => fs.readFileSync("/dev/zero"), () => (fs as any).openAsBlob(folder)])
				try { lines.push(`read ${run()?.length} bytes`); } catch (error: any) { lines.push(error.message.replaceAll(folder, "")); }
			for (const to of ["a/note.txt", "copy"]) { fs.copyFileSync(join(folder, "a/note.txt"), join(folder, to)); lines.push(fs.statSync(join(folder, to)).size); }
			fs.rmSync(join(folder, "a"), { recursive: true });
			lines.push(fs.existsSync(join(folder, "a")));
			return { content: [{ type: "text", text: lines.join("\n") }], details: {} };
		},
	});
}
