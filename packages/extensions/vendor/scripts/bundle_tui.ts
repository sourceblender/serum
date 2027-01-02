// Makes pi_tui.blood again, in packages/extensions: pi's package for the screen, and of its coding agent the themes and
// a few components. Run it with `bun bundle_tui.ts`; it needs npm.
import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const VERSION = "1.12.0";
const out = join(import.meta.dir, "../../pi_tui.blood");
const work = mkdtempSync(join(tmpdir(), "serum-tui-"));
try {
	writeFileSync(join(work, "package.json"), "{}");
	const installed = Bun.spawnSync(["npm", "install", "--ignore-scripts", "--silent", `@earendil-works/pi-coding-agent@${VERSION}`], { cwd: work });
	if (!installed.success) throw new Error(installed.stderr.toString());
	const agent = "./node_modules/@earendil-works/pi-coding-agent/dist";
	writeFileSync(join(work, "entry.js"), `
		export * as tui from "@earendil-works/pi-tui";
		export { Theme, theme, initTheme, highlightCode, getLanguageFromPath, getMarkdownTheme, getSelectListTheme, getSettingsListTheme } from "${agent}/modes/interactive/theme/theme.js";
		export { DynamicBorder } from "${agent}/modes/interactive/components/dynamic-border.js";
		export { CustomEditor } from "${agent}/modes/interactive/components/custom-editor.js";
		export { BorderedLoader } from "${agent}/modes/interactive/components/bordered-loader.js";
		export { keyHint, keyText, rawKeyHint } from "${agent}/modes/interactive/components/keybinding-hints.js";
		export { KEYBINDINGS } from "${agent}/core/keybindings.js";
		export { default as dark } from "${agent}/modes/interactive/theme/dark.json";
		export { default as light } from "${agent}/modes/interactive/theme/light.json";
	`);
	const packages = new Set<string>();
	const empty = (filter: RegExp, contents: string) => ({ filter, contents });
	const replaced = [
		// Serum's folders, and the themes that come with pi.
		empty(/dist\/config\.js$/, `export const getAgentDir = () => "/"; export const getThemesDir = () => "/pi-themes"; export const getCustomThemesDir = () => "/pi-themes/custom";`),
		// Checks of files that Serum doesn't read with this.
		empty(/dist\/core\/key-id-schema\.js$/, `export const KeybindingValueSchema = {};`),
		empty(/node_modules\/typebox\/build\/compile\/index\.mjs$/, `export const Compile = () => ({ Check: () => true, Errors: () => [] });`),
		// Code for the machine pi runs on.
		empty(/pi-tui\/dist\/native-(platform|modifiers|module-path)\.js$/, `export const getNativeClipboard = () => undefined, getNativePlatformHelper = () => undefined, isNativeModifierPressed = () => false, getNativeModuleCandidates = () => [];`),
	];
	const built = await Bun.build({
		entrypoints: [join(work, "entry.js")], format: "cjs", target: "node", minify: true,
		plugins: [{
			name: "serum",
			setup(build) {
				build.onLoad({ filter: /node_modules/ }, ({ path }) => { packages.add(/.*node_modules\/((?:@[^/]+\/)?[^/]+)/.exec(path)![0]); return undefined; });
				for (const { filter, contents } of replaced) build.onLoad({ filter }, () => ({ contents, loader: "js" }));
			},
		}],
	});
	if (!built.success) throw new AggregateError(built.logs, "can't bundle");
	const code = (await built.outputs[0].text()).replace(/^\/\/ @bun.*\n/, "").trim()
		// `"##` would end the string in Blood. In JavaScript it can only be at the beginning of a string.
		.replaceAll('"##', '"\\x23#');
	const licenses = [...packages].sort().map((folder) => {
		const { name, version, license } = JSON.parse(readFileSync(join(folder, "package.json"), "utf8"));
		const file = readdirSync(folder).find((one) => /^licen[sc]e/i.test(one));
		if (!file && !name.startsWith("@earendil-works/")) throw new Error(`${name} has no license file`);
		return `${name} ${version} (${license})\n\n${file ? readFileSync(join(folder, file), "utf8").trim() : "See LICENSE-Pi in the root folder."}\n`;
	});
	writeFileSync(join(import.meta.dir, "LICENSE-pi-tui"), licenses.join(`\n${"-".repeat(80)}\n\n`));
	writeFileSync(out, `/// What pi ${VERSION} draws its screen with, for extensions: a function. Made by
/// \`vendor/scripts/bundle_tui.ts\`; not edited by hand. \`tui.blood\` gives it what it needs.
namespace serum.extensions

const PI_TUI: str = r##"(function(module,exports,require,process,Intl){${code}
})"##
`);
} finally {
	rmSync(work, { recursive: true, force: true });
}
