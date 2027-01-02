// `copyToClipboard` with made-up programs, so that the real clipboard stays as it is.
import { chmodSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { copyToClipboard } from "@earendil-works/pi-coding-agent";

export default async function () {
	const folder = mkdtempSync(join(tmpdir(), "copies-")), tried = async (text: string) => { try { await copyToClipboard(text); console.log("copied"); } catch (error: any) { console.log(error.message); } };
	try {
		for (const name of ["SSH_CONNECTION", "SSH_CLIENT", "SSH_TTY", "MOSH_CONNECTION", "TERMUX_VERSION", "DISPLAY", "WSL_DISTRO_NAME", "WSLENV"]) delete process.env[name];
		process.env.WAYLAND_DISPLAY = "made-up"; process.env.PATH = folder;
		await tried("nobody takes it");
		for (const name of ["pbcopy", "wl-copy"]) { writeFileSync(join(folder, name), `#!/bin/sh\n/bin/cat > "${folder}/copied"\n`); chmodSync(join(folder, name), 0o755); }
		await tried("höi\n🌊");
		console.log(JSON.stringify(readFileSync(join(folder, "copied"), "utf8")));
	} finally { rmSync(folder, { recursive: true, force: true }); }
}
