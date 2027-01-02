// Serum has no HTTP/2. A client that would take HTTP/1.1 as well doesn't offer it then, where Node does.
import { once } from "node:events";
import * as tls from "node:tls";
import { ca, here } from "./tls_keys.ts";

export default async function () {
	for (const [name, mine, theirs] of [["both", ["h2", "http/1.1"], ["h2", "http/1.1"]], ["only h2", ["h2"], ["h2", "http/1.1"]], ["no h2", ["http/1.1"], ["h2", "http/1.1"]]] as [string, string[], string[]][]) {
		const server = tls.createServer({ ...here, ALPNProtocols: theirs }, (socket) => socket.end()); server.listen(0, "127.0.0.1"); await once(server, "listening");
		const client = tls.connect({ port: (server.address() as any).port, host: "127.0.0.1", servername: "here.test", ca: ca.cert, ALPNProtocols: mine }); await once(client, "secureConnect");
		console.error("@", name, client.alpnProtocol); client.destroy(); server.close();
	}
}
