// Pi's errors for every case of the JSON Schema test suite it vendors.
import { writeFileSync } from "node:fs";
import { formats } from "./src/formats/index.ts";
import { compile } from "./src/index.ts";
import { suiteFiles, suiteSchemas } from "./test/suite.ts";
const schemas = suiteSchemas();
const lines: string[] = []; let n = 0, wrong = 0;
for (const f of suiteFiles()) for (const g of f.groups) {
	const useFormats = f.name.includes("/optional/format/");
	const v = compile(g.schema, { draft: f.draft, schemas, formats: useFormats ? formats : undefined });
	const tests = g.tests.map((t) => { n++; const errors = v.errors(t.data); if ((errors.length === 0) !== t.valid) wrong++;
		return { name: t.description, value: t.data, errors: errors.map((e) => [e.path, e.keyword, e.message]) }; });
	lines.push(JSON.stringify({ file: f.name, name: g.description, draft: f.draft, formats: useFormats, schema: g.schema, tests }));
}
writeFileSync(process.argv[2] + "/suite.jsonl", lines.join("\n") + "\n");
writeFileSync(process.argv[2] + "/suite-schemas.json", JSON.stringify(schemas) + "\n");
console.log(n, "tests", lines.length, "groups", wrong, "differ from the suite");
