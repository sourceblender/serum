// Brings MCP servers: some while it loads, one when the session starts, and others while the model works.
import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";
import { existsSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";

// Has one tool, `hello`, which says "$1". The file "$2" says that someone knows of it.
const SERVER = String.raw`
while read -r line; do
  id=$(printf '%s' "$line" | sed -n 's/.*"id":\([0-9][0-9]*\).*/\1/p')
  case "$line" in
    *'"initialize"'*) said='{"protocolVersion":"2025-06-18","capabilities":{"tools":{}},"serverInfo":{"name":"t","version":"1"}}' ;;
    *'"tools/list"'*) said='{"tools":[{"name":"hello","description":"Says hello","inputSchema":{"type":"object","properties":{}}}]}'; [ -z "$2" ] || : >"$2" ;;
    *'"tools/call"'*) said="{\"content\":[{\"type\":\"text\",\"text\":\"this is $1\"}]}" ;;
    *) continue ;;
  esac
  printf '{"jsonrpc":"2.0","id":%s,"result":%s}\n' "$id" "$said"
done`;
const server = (says: string, more = {}, sign?: string): any => ({ command: "/bin/sh", args: ["-c", SERVER, "server", says, ...(sign ? [sign] : [])], exposure: "direct", ...more });
const http = (more: any): any => ({ url: "https://a.test/mcp", ...more });

const WRONG: [string, any][] = [
	["a b", server("x")], ["", server("x")], ["x", null], ["x", []], ["x", {}], ["x", { type: "sse", url: "https://a.test" }], ["x", { type: "http", command: "a" }], ["x", { command: 5 }],
	["x", server("x", { enabled: "yes" })], ["x", server("x", { protocol: "2025-06-18" })], ["x", server("x", { description: 5 })], ["x", server("x", { timeout: 0 })],
	["x", server("x", { args: [1] })], ["x", server("x", { env: { A: 1 } })], ["x", server("x", { cwd: 1 })], ["x", server("x", { exposure: "all" })],
	["x", server("x", { toolExposure: [] })], ["x", server("x", { toolExposure: { a: "all" } })], ["x", http({ url: "ftp://a" })], ["x", http({ url: "nonsense" })], ["x", http({ headers: { A: 1 } })],
	["x", http({ auth: {} })], ["x", http({ auth: { provider: "" } })], ["x", http({ url: "http://a.test", auth: { provider: "fake" } })],
	["x", http({ oauth: [] })], ["x", http({ oauth: { clientId: 1 } })], ["x", http({ oauth: { clientSecret: 1 } })], ["x", http({ oauth: { callbackPort: 0 } })], ["x", http({ oauth: { callbackPort: 1.5 } })],
	["x", http({ oauth: { callbackUrl: "https://localhost/a" } })], ["x", http({ oauth: { callbackUrl: "http://a.test/a" } })], ["x", http({ oauth: { callbackUrl: "http://localhost/a?b" } })],
	["x", http({ oauth: { callbackUrl: "http://localhost:5/a", callbackPort: 6 } })], ["x", http({ oauth: { scope: 1 } })], ["x", http({ oauth: { clientName: " " } })],
	["x", http({ oauth: { clientRegistration: "other" } })], ["x", http({ oauth: { authServerMetadataUrl: "http://a.test" } })],
];
const FINE: any[] = [
	http({ type: "streamable-http", headers: { A: "b" }, timeout: 5, protocol: "auto", oauth: { callbackUrl: "http://127.0.0.1:5/a", callbackPort: 5, clientRegistration: "dcr", authServerMetadataUrl: "http://localhost:9/b" } }),
	http({ url: "http://[::1]:8/mcp", auth: { provider: "fake" }, oauth: { callbackUrl: "http://localhost", callbackPort: 7 } }),
	server("x", { type: "stdio", env: { A: "b" }, cwd: "/", protocol: "2026-07-28", exposure: "codemode-deferred", toolExposure: { "a*": "codemode-deferred", b: "hidden" } }),
];

export default function (pi: ExtensionAPI) {
	const heard: string[] = [], names = (all: readonly any[]) => all.map((one) => one.name).join(" ");
	const tried = (name: string, config: any) => {
		try { pi.registerMcpServer(name, config); return "fine"; } catch (error) { return (error as Error).message.replace(/"[^"]*\/(\w+\.ts)"/g, '"$1"'); }
	};
	for (const [name, config] of WRONG) console.error(`wrong: ${tried(name, config)}`);
	for (const config of FINE) console.error(`right: ${tried("fine", config)}`);
	pi.unregisterMcpServer("fine");
	pi.unregisterMcpServer("nobody");
	pi.registerMcpServer("early-one", server("early"));
	pi.registerMcpServer("docs", server("not in the file"));
	pi.registerMcpServer("off", server("off", { enabled: false, exposure: "codemode-deferred", toolExposure: { "a*": "codemode-deferred", b: "hidden" } }));
	pi.on("mcp_servers_change" as any, (event: any) => { heard.push(names(event.servers)); });
	pi.on("session_start", () => {
		const off: any = pi.getMcpServers().find((one) => one.name === "off");
		off.config.exposure = off.name = "changed";
		console.error(`kept: ${JSON.stringify([pi.getMcpServers().map((one) => [one.name, one.config.exposure, one.config.toolExposure])])}`);
		console.error(`clash: ${tried("early_one", server("x"))}`);
		pi.registerMcpServer("began", server("began"));
	});
	pi.registerTool({
		name: "swap", label: "Swap", description: "Changes the servers", parameters: { type: "object", properties: {} } as any,
		execute: async () => {
			pi.unregisterMcpServer("early-one");
			const folder = mkdtempSync(`${tmpdir()}/serves-`), signs = [`${folder}/began`, `${folder}/late`];
			pi.registerMcpServer("began", server("began again", {}, signs[0]));
			pi.registerMcpServer("late", server("late", {}, signs[1]));
			const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
			for (let tries = 0; tries < 250 && !signs.every((sign) => existsSync(sign)); tries++) await pause(20);
			if (!signs.every((sign) => existsSync(sign))) throw new Error("they were not started while the tool ran");
			await pause(300);
			rmSync(folder, { recursive: true });
			return { content: [{ type: "text", text: `${names(pi.getMcpServers())} | ${heard.join(", ")}` }], details: {} };
		},
	});
}
