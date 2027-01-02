// Makes pi_parts.blood again, in packages/extensions: what extensions can import from pi's coding agent besides its tools,
// its themes and what Serum does itself. Run it with `bun bundle_parts.ts`; it needs npm.
import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const VERSION = "1.12.0";
const out = process.env.OUT ?? join(import.meta.dir, "../..");
const work = mkdtempSync(join(tmpdir(), "serum-parts-"));
// By file, as `dist/index.js` has them.
const parts: Record<string, string> = {
	"cli/args": "parseArgs",
	"core/auth-storage": "readStoredCredential",
	"core/compaction/branch-summarization": "collectEntriesForBranchSummary generateBranchSummary prepareBranchEntries",
	"core/compaction/compaction": "compact findCutPoint findTurnStartIndex generateSummary generateSummaryWithUsage",
	"core/extensions/wrapper": "wrapRegisteredTool wrapRegisteredTools",
	"core/model-resolver": "resolveCliModel resolveModelScopeWithDiagnostics",
	"core/resource-loader": "loadProjectContextFiles",
	"core/session-manager": "CURRENT_SESSION_VERSION SessionManager migrateSessionEntries parseSessionEntries",
	"core/settings-manager": "SettingsManager",
	"core/skills": "formatSkillsForPrompt loadSkills loadSkillsFromDir",
	"core/tools/edit-diff": "generateDiffString generateUnifiedPatch",
	"core/tools/powershell": "createLocalPowerShellOperations createPowerShellTool createPowerShellToolDefinition",
	"core/trust-manager": "ProjectTrustStore hasTrustRequiringProjectResources",
	"core/virtual-models": "VIRTUAL_MODEL_STATE_ENTRY",
	"modes/interactive/components/armin": "ArminComponent",
	"modes/interactive/components/assistant-message": "AssistantMessageComponent",
	"modes/interactive/components/bash-execution": "BashExecutionComponent",
	"modes/interactive/components/branch-summary-message": "BranchSummaryMessageComponent",
	"modes/interactive/components/compaction-summary-message": "CompactionSummaryMessageComponent",
	"modes/interactive/components/custom-message": "CustomMessageComponent",
	"modes/interactive/components/diff": "renderDiff",
	"modes/interactive/components/extension-editor": "ExtensionEditorComponent",
	"modes/interactive/components/extension-input": "ExtensionInputComponent",
	"modes/interactive/components/extension-selector": "ExtensionSelectorComponent",
	"modes/interactive/components/footer": "FooterComponent",
	"modes/interactive/components/login-dialog": "LoginDialogComponent",
	"modes/interactive/components/model-selector": "ModelSelectorComponent",
	"modes/interactive/components/oauth-selector": "OAuthSelectorComponent",
	"modes/interactive/components/session-selector": "SessionSelectorComponent",
	"modes/interactive/components/settings-selector": "SettingsSelectorComponent",
	"modes/interactive/components/show-images-selector": "ShowImagesSelectorComponent",
	"modes/interactive/components/skill-invocation-message": "SkillInvocationMessageComponent",
	"modes/interactive/components/theme-selector": "ThemeSelectorComponent",
	"modes/interactive/components/thinking-selector": "ThinkingSelectorComponent",
	"modes/interactive/components/tool-execution": "ToolExecutionComponent",
	"modes/interactive/components/tree-selector": "TreeSelectorComponent",
	"modes/interactive/components/user-message": "UserMessageComponent",
	"modes/interactive/components/user-message-selector": "UserMessageSelectorComponent",
	"modes/interactive/components/visual-truncate": "truncateToVisualLines",
	"modes/rpc/rpc-client": "RpcClient",
	"utils/clipboard": "copyToClipboard",
	"utils/image-convert": "convertToPng",
	"utils/image-resize": "formatDimensionNote resizeImage",
	"utils/mime": "detectSupportedImageMimeTypeFromFile",
	"utils/shell": "SHELL_COMMAND_ENV_VAR getPowerShellConfig getShellConfig",
};
try {
	writeFileSync(join(work, "package.json"), "{}");
	const installed = Bun.spawnSync(["npm", "install", "--ignore-scripts", "--silent", `@earendil-works/pi-coding-agent@${VERSION}`], { cwd: work });
	if (!installed.success) throw new Error(installed.stderr.toString());
	writeFileSync(join(work, "entry.js"), Object.entries(parts).map(([file, names]) => `export { ${names.replaceAll(" ", ", ")} } from "./node_modules/@earendil-works/pi-coding-agent/dist/${file}.js";\n`).join(""));
	const packages = new Set<string>();
	const from = (filter: RegExp, contents: string) => ({ filter, contents });
	const replaced = [
		// What pi_tui.blood has already. There is one theme and one set of keys.
		from(/dist\/modes\/interactive\/(theme\/theme|components\/(dynamic-border|keybinding-hints|custom-editor|bordered-loader))\.js$/, `module.exports = require("serum:tui");`),
		from(/dist\/utils\/frontmatter\.js$/, `module.exports = require("serum:own");`),
		// Serum's folders and name.
		from(/dist\/config\.js$/, `module.exports = require("serum:config");`),
		from(/dist\/utils\/child-process\.js$/, `import { spawn, spawnSync } from "node:child_process"; export const spawnProcess = spawn, spawnProcessSync = spawnSync, waitForChildProcess = (child) => new Promise((done, fail) => { child.once("error", fail); child.once("close", done); });`),
		// Pictures are made smaller by Serum's own tools.
		from(/dist\/utils\/image-resize-core\.js$|dist\/utils\/photon\.js$/, `export const loadPhoton = async () => null, resizeImageInProcess = (...args) => require("serum:pictures").smaller(...args), IMAGE_RESIZE_WORKER_RESPONSE_TYPE = "";`),
		// `loadProjectContextFiles` stands in one file with what loads extensions and packages.
		from(/dist\/core\/(package-manager|extensions\/loader|extensions\/builtin)\.js$/, `export const DefaultPackageManager = undefined, clearExtensionCache = undefined, createExtensionRuntime = undefined, loadExtensionFromFactory = undefined, loadExtensions = undefined, loadExtensionsCached = undefined;`),
		from(/dist\/utils\/image-convert\.js$/, `export const convertToPng = (...args) => require("serum:pictures").asPng(...args), convertImageBytesToPng = async () => null, loadPngTranscoder = async () => undefined, ensurePngTranscoder = () => {};`),
		from(/node_modules\/undici\//, `module.exports = {};`),
		// It looks after files for programs that open thousands, and the other for programs that end. Extensions do neither.
		from(/node_modules\/graceful-fs\/graceful-fs\.js$/, `module.exports = require("node:fs");`),
		from(/node_modules\/signal-exit\/index\.js$/, `module.exports = () => () => {};`),
	];
	const built = await Bun.build({
		entrypoints: [join(work, "entry.js")], format: "cjs", target: "node", minify: !process.env.PLAIN,
		plugins: [{
			name: "serum",
			setup(build) {
				build.onResolve({ filter: /^serum:/ }, ({ path }) => ({ path, external: true }));
				build.onResolve({ filter: /^@earendil-works\/pi-(ai|tui|agent-core)$/ }, ({ path }) => ({ path, external: true }));
				build.onResolve({ filter: /^@earendil-works\/pi-ai\/compat$/ }, () => ({ path: "@earendil-works/pi-ai", external: true }));
				build.onResolve({ filter: /^(yaml|typebox(\/value|\/compile)?)$/ }, ({ path }) => ({ path, external: true }));
				build.onLoad({ filter: /node_modules/ }, ({ path }) => { packages.add(/.*node_modules\/((?:@[^/]+\/)?[^/]+)/.exec(path)![0]); if (process.env.PLAIN) console.error(path.replace(/.*node_modules\//, "")); return undefined; });
				for (const { filter, contents } of replaced) build.onLoad({ filter }, () => ({ contents, loader: "js" }));
			},
		}],
	});
	if (!built.success) throw new AggregateError(built.logs, "can't bundle");
	const code = (await built.outputs[0].text()).replace(/^\/\/ @bun.*\n/, "").trim().replaceAll('"##', '"\\x23#');
	if (process.env.PLAIN) { writeFileSync(join(out, "parts.js"), code); }
	const licenses = [...packages].sort().map((folder) => {
		const { name, version, license } = JSON.parse(readFileSync(join(folder, "package.json"), "utf8"));
		const file = readdirSync(folder).find((one) => /^licen[sc]e/i.test(one));
		if (!file && !name.startsWith("@earendil-works/")) throw new Error(`${name} has no license file`);
		return `${name} ${version} (${license})\n\n${file ? readFileSync(join(folder, file), "utf8").trim() : "See LICENSE-Pi in the root folder."}\n`;
	});
	writeFileSync(process.env.OUT ? join(out, "LICENSE-pi-parts") : join(import.meta.dir, "LICENSE-pi-parts"), licenses.join(`\n${"-".repeat(80)}\n\n`));
	writeFileSync(join(out, "pi_parts.blood"), `/// Parts of pi ${VERSION}'s coding agent for extensions: a function. Made by \`vendor/scripts/bundle_parts.ts\`; not
/// edited by hand. \`core.blood\` starts it.
namespace serum.extensions

const PI_PARTS_NAMES: str = r##"${Object.values(parts).join(" ")}"##

const PI_PARTS: str = r##"(function(module,exports,require,process,Intl){${code}
})"##
`);
} finally {
	rmSync(work, { recursive: true, force: true });
}
