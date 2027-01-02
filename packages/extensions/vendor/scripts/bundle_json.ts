// Makes streaming_json.blood again, in packages/extensions: how pi's package for models reads JSON that is still coming
// in. Run it with `bun bundle_json.ts`; it needs npm.
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const VERSION = "1.12.0";
const work = mkdtempSync(join(tmpdir(), "serum-json-"));
try {
	writeFileSync(join(work, "package.json"), "{}");
	const installed = Bun.spawnSync(["npm", "install", "--ignore-scripts", "--silent", `@earendil-works/pi-ai@${VERSION}`], { cwd: work });
	if (!installed.success) throw new Error(installed.stderr.toString());
	const utils = "./node_modules/@earendil-works/pi-ai/dist/utils";
	writeFileSync(join(work, "entry.js"), `
		import { parseStreamingJson } from "${utils}/json-parse.js";
		import { StreamingJsonParser, ToolCallArgumentsStream } from "${utils}/streaming-json.js";
		globalThis.__json = { parseStreamingJson, StreamingJsonParser, ToolCallArgumentsStream };
	`);
	const built = await Bun.build({ entrypoints: [join(work, "entry.js")], format: "iife", minify: true });
	if (!built.success) throw new AggregateError(built.logs, "can't bundle");
	const code = (await built.outputs[0].text()).trim();
	if (code.includes('"##')) throw new Error('`"##` would end the string in Blood');
	const { name, version } = JSON.parse(readFileSync(join(work, "node_modules/partial-json/package.json"), "utf8"));
	writeFileSync(join(import.meta.dir, "LICENSE-partial-json"), `${name} ${version}\n\n${readFileSync(join(work, "node_modules/partial-json/LICENSE"), "utf8").trim()}\n`);
	writeFileSync(join(import.meta.dir, "../../streaming_json.blood"), `/// How pi ${VERSION} reads JSON that is still coming in, for extensions. Made by \`vendor/scripts/bundle_json.ts\`; not
/// edited by hand.
namespace serum.extensions

const STREAMING_JSON: str = r##"${code}"##
`);
} finally {
	rmSync(work, { recursive: true, force: true });
}
