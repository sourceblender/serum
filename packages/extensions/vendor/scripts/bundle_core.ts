// Makes pi_core.blood again, in packages/extensions: pi's package for agents with those functions of its package for
// models that don't need a provider, and the parts of TypeBox that check values. Run it with `bun bundle_core.ts`; it
// needs npm.
import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const VERSION = "1.12.0";
const work = mkdtempSync(join(tmpdir(), "serum-core-"));
try {
	writeFileSync(join(work, "package.json"), "{}");
	const installed = Bun.spawnSync(["npm", "install", "--ignore-scripts", "--silent", `@earendil-works/pi-agent-core@${VERSION}`, `@earendil-works/pi-ai@${VERSION}`, "typebox@1.3.27"], { cwd: work });
	if (!installed.success) throw new Error(installed.stderr.toString());
	const ai = "./node_modules/@earendil-works/pi-ai/dist";
	const packages = new Set<string>();
	const bundle = async (name: string, entry: string) => {
		const path = join(work, `${name}.js`);
		writeFileSync(path, entry);
		const built = await Bun.build({
			entrypoints: [path], format: "cjs", target: "node", minify: true,
			plugins: [{
				name: "serum",
				setup(build) {
					build.onResolve({ filter: /^serum:pi-ai$/ }, ({ path }) => ({ path, external: true }));
					// Serum has its own of these, and there is only one of each, so that `instanceof` works between the packages.
					build.onLoad({ filter: /pi-ai\/dist\/utils\/(event-stream|streaming-json)\.js$/ }, () => ({ contents: `module.exports = require("serum:pi-ai");`, loader: "js" }));
					build.onLoad({ filter: /node_modules/ }, ({ path }) => { packages.add(/.*node_modules\/((?:@[^/]+\/)?[^/]+)/.exec(path)![0]); return undefined; });
				},
			}],
		});
		if (!built.success) throw new AggregateError(built.logs, "can't bundle");
		const code = (await built.outputs[0].text()).replace(/^\/\/ @bun.*\n/, "").trim();
		if (code.includes('"##')) throw new Error('`"##` would end the string in Blood');
		return `(function(module,exports,require,process,performance){${code}\n})`;
	};
	const parts = [
		"models-store", "api/lazy", "auth/credential-store", "auth/context", "cache-warming", "session-resources", "telemetry", "providers/faux",
		"images-api-registry", "classifier-api-registry",
		...["diagnostics", "identity", "models-error", "overflow", "retry", "transcript", "uuid", "validation", "version"].map((name) => `utils/${name}`),
	];
	const core = await bundle("core", `
		export * as agent from "@earendil-works/pi-agent-core";
		import { createModels, createProvider, mergeHeaders } from "${ai}/models.js";
		${parts.map((name, i) => `import * as part${i} from "${ai}/${name}.js";`).join("\n")}
		export const ai = { createModels, createProvider, mergeHeaders, ${parts.map((_, i) => `...part${i}`).join(", ")} };
	`);
	const values = await bundle("values", `export * as value from "typebox/value"; export * as compile from "typebox/compile";`);
	// What there is, for those who only want to know that: the names, without running the code.
	const given: any = { exports: {} };
	(0, eval)(core)(given, given.exports, (name: string) => name === "serum:pi-ai" ? { EventStream: class {}, AssistantMessageEventStream: class {} } : require(name), process, performance);
	const all = await import(join(work, "node_modules/@earendil-works/pi-ai/dist/compat.js"));
	const names = Object.keys(given.exports.ai).filter((name) => name in all).sort().join(" ");
	const licenses = [...packages].sort().map((folder) => {
		const { name, version, license } = JSON.parse(readFileSync(join(folder, "package.json"), "utf8"));
		const file = readdirSync(folder).find((one) => /^licen[sc]e/i.test(one));
		if (!file && !name.startsWith("@earendil-works/")) throw new Error(`${name} has no license file`);
		return `${name} ${version} (${license})\n\n${file ? readFileSync(join(folder, file), "utf8").trim() : "See LICENSE-Pi in the root folder."}\n`;
	});
	writeFileSync(join(import.meta.dir, "LICENSE-pi-core"), licenses.join(`\n${"-".repeat(80)}\n\n`));
	writeFileSync(join(import.meta.dir, "../../pi_core.blood"), `/// Pi's packages that run without a screen, for extensions. Made by \`vendor/scripts/bundle_core.ts\`; not edited by
/// hand. \`core.blood\` starts them.
namespace serum.extensions

/// What \`PI_CORE\` has of pi ${VERSION}'s package for models.
const PI_CORE_NAMES: str = "${names}"

/// Pi ${VERSION}'s package for agents, and that part: a function.
const PI_CORE: str = r##"${core}"##

/// \`typebox/value\` and \`typebox/compile\`: a function.
const TYPEBOX_VALUES: str = r##"${values}"##
`);
} finally {
	rmSync(work, { recursive: true, force: true });
}
