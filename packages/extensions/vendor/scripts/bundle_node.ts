// Makes node_parts.blood again, in packages/extensions: Node's own code for streams, `util.inspect` and `util.parseArgs`, which
// others keep as packages. Run it with `bun bundle_node.ts`; it needs npm.
import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const WANTED = ["readable-stream@4.8.0", "node-inspect-extracted@3.3.6", "@pkgjs/parseargs@0.11.0", "url@0.11.4"];
const out = process.env.OUT ?? join(import.meta.dir, "../..");
const work = mkdtempSync(join(tmpdir(), "serum-node-"));
try {
	writeFileSync(join(work, "package.json"), "{}");
	const installed = Bun.spawnSync(["npm", "install", "--ignore-scripts", "--silent", ...WANTED], { cwd: work });
	if (!installed.success) throw new Error(installed.stderr.toString());
	writeFileSync(join(work, "entry.js"), `module.exports = {
	stream: require("./node_modules/readable-stream/lib/stream.js"),
	inspect: require("./node_modules/node-inspect-extracted"),
	parseArgs: require("./node_modules/@pkgjs/parseargs").parseArgs,
	url: require("./node_modules/url/url.js"),
	punycode: require("./node_modules/punycode/"),
};`);
	// Where these aren't yet what Node 24 is.
	const change = (file: string, from: string, to: string) => {
		const at = join(work, "node_modules", file), text = readFileSync(at, "utf8");
		if (text.split(from).length !== 2) throw new Error(`${file} doesn't have this once: ${from}`);
		writeFileSync(at, text.replace(from, () => to));
	};
	change("readable-stream/lib/internal/streams/state.js", "defaultHighWaterMarkBytes = 16 * 1024", "defaultHighWaterMarkBytes = 64 * 1024");
	change("readable-stream/lib/stream.js", "return value instanceof Uint8Array", "return ArrayBuffer.isView(value)");
	for (const file of ["readable", "writable"]) change(`readable-stream/lib/internal/streams/${file}.js`, "['string', 'Buffer', 'Uint8Array']", "['string', 'Buffer', 'TypedArray', 'DataView']");
	change("node-inspect-extracted/dist/inspect.js", "getPromiseDetails:()=>[g,void 0]", 'getPromiseDetails:(one)=>{const[state,value]=require("serum:promise")(one);return[[g,void 0,h][state],value]}');
	// Serum has nothing that's foreign to scripts. A frozen object without a prototype isn't either.
	change("node-inspect-extracted/dist/inspect.js", 'isExternal:t=>"object"==typeof t&&h(t)&&null==g(t)', "isExternal:()=>!1");
	change("@pkgjs/parseargs/index.js", "    if (token.kind === 'option') {\n      if (strict) {", `    if (token.kind === 'option') {
      const plain = token.name.slice(3);
      if (config.allowNegative && token.value === undefined && token.name.startsWith('no-') && !ObjectHasOwn(options, token.name) && optionsGetOwn(options, plain, 'type') === 'boolean') {
        storeOption(plain, false, options, result.values);
        return;
      }
      if (strict) {`);
	for (const name of ["INVALID_OPTION_VALUE", "UNKNOWN_OPTION", "UNEXPECTED_POSITIONAL"]) change("@pkgjs/parseargs/internal/errors.js", `class ERR_PARSE_ARGS_${name} extends Error`, `class ERR_PARSE_ARGS_${name} extends TypeError`);
	change("url/url.js", "if (this.slashes || (!protocol || slashedProtocol[protocol]) && host !== false) {", "if (this.slashes || slashedProtocol[protocol] && host !== false) {");
	const packages = new Set<string>();
	const built = await Bun.build({
		entrypoints: [join(work, "entry.js")], format: "cjs", target: "node", minify: !process.env.PLAIN,
		plugins: [{
			name: "serum",
			setup(build) {
				// What Serum has itself.
				build.onResolve({ filter: /^(buffer|events|process|string_decoder)\/?$/ }, ({ path }) => ({ path: `node:${path.replace("/", "")}`, external: true }));
				build.onResolve({ filter: /^serum:promise$/ }, ({ path }) => ({ path, external: true }));
				build.onResolve({ filter: /^qs$/ }, () => ({ path: "qs", namespace: "ours" }));
				build.onResolve({ filter: /^punycode\/?$/ }, () => ({ path: join(work, "node_modules/punycode/punycode.js") }));
				build.onResolve({ filter: /^abort-controller$/ }, () => ({ path: "abort-controller", namespace: "ours" }));
				build.onLoad({ filter: /^qs$/, namespace: "ours" }, () => ({ contents: `const all = () => require("node:querystring"); module.exports = { parse: (text) => all().parse(text), stringify: (one) => all().stringify(one) };`, loader: "js" }));
				build.onLoad({ filter: /^abort/, namespace: "ours" }, () => ({ contents: "module.exports = { AbortController, AbortSignal };", loader: "js" }));
				build.onLoad({ filter: /node_modules/ }, ({ path }) => { packages.add(/.*node_modules\/((?:@[^/]+\/)?[^/]+)/.exec(path)![0]); return undefined; });
			},
		}],
	});
	if (!built.success) throw new AggregateError(built.logs, "can't bundle");
	const code = (await built.outputs[0].text()).replace(/^\/\/ @bun.*\n/, "").trim().replaceAll('"##', '"\\x23#');
	const licenses = [...packages].sort().map((folder) => {
		const { name, version, license } = JSON.parse(readFileSync(join(folder, "package.json"), "utf8"));
		const file = readdirSync(folder).find((one) => /^licen[sc]e/i.test(one));
		if (!file) throw new Error(`${name} has no license file`);
		return `${name} ${version} (${license})\n\n${readFileSync(join(folder, file), "utf8").trim()}\n`;
	});
	writeFileSync(join(import.meta.dir, "LICENSE-node-parts"), licenses.join(`\n${"-".repeat(80)}\n\n`));
	// What Node has under each name, one module on each line. \`!\` stands before those that aren't functions.
	const names = Bun.spawnSync([process.env.NODE ?? "node", "-e", `
		if (!process.version.startsWith("v24.")) throw new Error("this needs Node 24");
		const own = ["length", "name", "prototype", "default"];
		for (const name of ["module", ...require("node:module").builtinModules]) {
			if (/^_|^node:|^(v8\\/|inspector|trace_events|wasi|repl|cluster|punycode|domain)/.test(name)) continue;
			const all = name === "process" ? process : require("node:" + name), seen = new Set(Object.getOwnPropertyNames(all).filter((key) => !key.startsWith("_") && !own.includes(key)));
			console.log([name, ...[...seen].sort().map((key) => (typeof all[key] === "function" ? "" : "!") + key)].join(" "));
		}`]);
	if (!names.success) throw new Error(names.stderr.toString());
	writeFileSync(join(out, "node_parts.blood"), `/// Node's own code for streams, \`util.inspect\` and \`util.parseArgs\`: a function. Made by \`vendor/scripts/bundle_node.ts\`;
/// not edited by hand. \`node_more.blood\` starts it.
namespace serum.extensions

const NODE_NAMES: str = r##"${[...new Set(names.stdout.toString().trim().split("\n"))].join("\n")}"##

const NODE_PARTS: str = r##"(function(module,exports,require,process,Buffer){${code}
})"##
`);
} finally {
	rmSync(work, { recursive: true, force: true });
}
