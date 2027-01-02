// Makes node_http_parts.blood again, in packages/extensions: Node's own `http`, `https` and `tls`, as they are in the version below.
// What they ask for inside Node is in `node_http.blood`. Run it with `bun bundle_http.ts`; it reads from GitHub.
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const VERSION = "v24.24.0";
const FILES = ["_http_agent", "_http_client", "_http_common", "_http_incoming", "_http_outgoing", "_http_server", "http", "https", "internal/http", "tls", "internal/tls/common", "internal/tls/secure-context", "internal/tls/wrap"];
const out = process.env.OUT ?? join(import.meta.dir, "../..");
const work = mkdtempSync(join(tmpdir(), "serum-http-"));
const from = async (path: string) => {
	const got = await fetch(`https://raw.githubusercontent.com/nodejs/node/${VERSION}/${path}`);
	if (!got.ok) throw new Error(`${path}: ${got.status}`);
	return got.text();
};
try {
	const parts = await Promise.all(FILES.map(async (name) => {
		const entry = join(work, `${name.replaceAll("/", "-")}.js`);
		writeFileSync(entry, await from(`lib/${name}.js`));
		const built = await Bun.build({ entrypoints: [entry], format: "cjs", target: "node", minify: !process.env.PLAIN, external: ["*"] });
		if (!built.success) throw new AggregateError(built.logs, `can't bundle ${name}`);
		return `${JSON.stringify(name)}(module,exports,require){${(await built.outputs[0].text()).replace(/^\/\/ @bun.*\n/, "").trim()}\n}`;
	}));
	const code = parts.join(",\n").replaceAll('"##', '"\\x23#');
	writeFileSync(join(import.meta.dir, "LICENSE-node"), (await from("LICENSE")).split("\n\nThe Node.js license applies")[0].trim() + "\n");
	writeFileSync(join(out, "node_http_parts.blood"), `/// Node's own \`http\`, \`https\` and \`tls\`, ${VERSION}: a function that gives one for each file. Made by \`vendor/scripts/bundle_http.ts\`;
/// not edited by hand. \`node_http.blood\` starts them.
namespace serum.extensions

const NODE_HTTP_PARTS: str = r##"(function(primordials,internalBinding,process,Buffer){return{${code}}})
"##
`);
} finally {
	rmSync(work, { recursive: true, force: true });
}
