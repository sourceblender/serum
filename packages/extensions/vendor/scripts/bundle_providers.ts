// Makes pi_providers.blood again, in packages/extensions: what pi has under `@earendil-works/pi-ai/providers/all`, without its
// models, its APIs and its sign-ins. Serum puts its own there. Run it with `bun bundle_providers.ts`; it needs npm.
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, join } from "node:path";

const VERSION = "1.12.0";
const work = mkdtempSync(join(tmpdir(), "serum-providers-"));
try {
	writeFileSync(join(work, "package.json"), "{}");
	const installed = Bun.spawnSync(["npm", "install", "--ignore-scripts", "--silent", `@earendil-works/pi-ai@${VERSION}`], { cwd: work });
	if (!installed.success) throw new Error(installed.stderr.toString());
	const dist = join(work, "node_modules/@earendil-works/pi-ai/dist");
	const path = join(work, "providers.js");
	writeFileSync(path, `export * from "${dist}/providers/all.js";`);
	const from = new Set<string>();
	const js = (contents: string) => ({ contents, loader: "js" as const });
	// Each function a file has, done by what Serum has for that name.
	const handed = async (path: string, to: string) => js(`import { ${to} } from "serum:parts";\n${Object.keys(await import(path)).map((name) => `export const ${name} = (...given) => ${to}(${JSON.stringify(name)}, given);`).join("\n")}`);
	const built = await Bun.build({
		entrypoints: [path], format: "cjs", target: "node", minify: true,
		plugins: [{
			name: "serum",
			setup(build) {
				build.onResolve({ filter: /^serum:/ }, ({ path }) => ({ path, external: true }));
				// The lists of models, by provider and type. They're read when somebody looks, since Serum knows them later.
				build.onLoad({ filter: /\/providers\/[a-z-]+\.models\.js$/ }, async ({ path }) => {
					const provider = basename(path, ".models.js");
					const lists = Object.keys(await import(path)).map((name) => {
						const type = name.endsWith("_CLASSIFIER_MODELS") ? "classifier" : name.endsWith("_IMAGE_MODELS") ? "image" : "chat";
						return `export const ${name} = modelsOf(${JSON.stringify(provider)}, "${type}");`;
					});
					return js(`import { modelsOf } from "serum:parts";\n${lists.join("\n")}`);
				});
				build.onLoad({ filter: /\/api\/[a-z0-9-]+\.lazy\.js$/ }, ({ path }) => handed(path, "apiOf"));
				build.onLoad({ filter: /\/auth\/oauth\/load\.js$/ }, ({ path }) => handed(path, "signIn"));
				build.onLoad({ filter: /\/providers\/model-data-generated-at\.js$/ }, () => js("export const getBuiltinModelDataGeneratedAt = () => undefined;"));
				// Serum's own, so that there is one of each.
				build.onLoad({ filter: /\/(models|env-api-keys|auth\/helpers|api\/lazy|utils\/model-operations|utils\/models-error)\.js$/ }, () => js(`module.exports = require("serum:pi-ai");`));
				build.onLoad({ filter: /node_modules/ }, ({ path }) => { from.add(/.*node_modules\/((?:@[^/]+\/)?[^/]+)/.exec(path)![1]); return undefined; });
			},
		}],
	});
	if (!built.success) throw new AggregateError(built.logs, "can't bundle");
	if ([...from].some((name) => !name.startsWith("@earendil-works/"))) throw new Error(`needs a license: ${[...from].join(" ")}`);
	const code = (await built.outputs[0].text()).replace(/^\/\/ @bun.*\n/, "").trim();
	if (code.includes('"##')) throw new Error('`"##` would end the string in Blood');
	writeFileSync(join(import.meta.dir, "../../pi_providers.blood"), `/// Pi's built-in providers, for extensions. Made by \`vendor/scripts/bundle_providers.ts\`; not edited by hand. \`core.blood\`
/// starts them.
namespace serum.extensions

/// \`@earendil-works/pi-ai/providers/all\` of pi ${VERSION}, without models, APIs and sign-ins: a function.
const PI_PROVIDERS: str = r##"(function(module,exports,require,process){${code}
})"##
`);
	console.log([...from].join(" "), code.length);
} finally {
	rmSync(work, { recursive: true, force: true });
}
