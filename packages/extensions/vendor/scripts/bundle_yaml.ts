// Makes yaml.blood again, in packages/extensions: what reads the head of Markdown files in pi. Run it with
// `bun bundle_yaml.ts`; it needs npm.
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const VERSION = "2.9.0";
const work = mkdtempSync(join(tmpdir(), "serum-yaml-"));
try {
	writeFileSync(join(work, "package.json"), "{}");
	const installed = Bun.spawnSync(["npm", "install", "--ignore-scripts", "--silent", `yaml@${VERSION}`], { cwd: work });
	if (!installed.success) throw new Error(installed.stderr.toString());
	writeFileSync(join(work, "entry.js"), `import { parse } from "yaml"; globalThis.__yaml = parse;`);
	const built = await Bun.build({ entrypoints: [join(work, "entry.js")], format: "iife", minify: true });
	if (!built.success) throw new AggregateError(built.logs, "can't bundle");
	const code = (await built.outputs[0].text()).trim();
	if (code.includes('"##')) throw new Error('`"##` would end the string in Blood');
	writeFileSync(join(import.meta.dir, "LICENSE-yaml"), `yaml ${VERSION}\n\n${readFileSync(join(work, "node_modules/yaml/LICENSE"), "utf8").trim()}\n`);
	writeFileSync(join(import.meta.dir, "../../yaml.blood"), `/// yaml ${VERSION}, which reads YAML for \`parseFrontmatter\`. Made by \`vendor/scripts/bundle_yaml.ts\`; not edited by hand.
namespace serum.extensions

const YAML: str = r##"${code}"##
`);
} finally {
	rmSync(work, { recursive: true, force: true });
}
