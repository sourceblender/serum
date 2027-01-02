// Of TLS what can't be compared with Node in one go, and what's different on purpose.
import { once } from "node:events";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import * as tls from "node:tls";
import { ca, here } from "./tls_keys.ts";

export default async function () {
	const serve = async (options: tls.TlsOptions) => { const server = tls.createServer({ ...here, ...options }, (socket) => socket.end()); server.on("tlsClientError", () => {}); server.listen(0, "127.0.0.1"); await once(server, "listening"); return server; };
	const meet = (server: tls.Server, options: tls.ConnectionOptions) => new Promise((done) => {
		const client = tls.connect({ port: (server.address() as any).port, host: "127.0.0.1", servername: "here.test", ...options }, () => { done([client.authorized, client.alpnProtocol].join()); client.destroy(); });
		client.on("error", (error: any) => done(error.code));
	});
	// Whom NODE_EXTRA_CA_CERTS names is trusted as well. Node reads it when it starts, we when the first context is made.
	const folder = mkdtempSync(join(tmpdir(), "serum-tls-"));
	writeFileSync(join(folder, "ca.pem"), ca.cert);
	process.env.NODE_EXTRA_CA_CERTS = join(folder, "ca.pem");
	const server = await serve({ ALPNProtocols: ["h2", "http/1.1"] });
	console.error("@ named besides", await meet(server, {}), tls.getCACertificates("extra").length, tls.getCACertificates().length);
	delete process.env.NODE_EXTRA_CA_CERTS; rmSync(folder, { recursive: true });
	// Serum has no HTTP/2. A client that would take HTTP/1.1 as well doesn't offer it then, where Node does.
	for (const [name, mine] of [["both", ["h2", "http/1.1"]], ["only h2", ["h2"]], ["no h2", ["http/1.1"]]] as [string, string[]][]) console.error("@", name, await meet(server, { ca: ca.cert, ALPNProtocols: mine }));
	server.close();
}
