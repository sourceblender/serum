// Files what record.sh recorded as fixtures: node parity/schema/file.mjs WORK_DIR
import { readFileSync, writeFileSync } from "node:fs";
const work = process.argv[2];
const root = new URL("../../packages/", import.meta.url).pathname;
const read = (name) => readFileSync(`${work}/${name}`, "utf8").trimEnd().split("\n").map((line) => JSON.parse(line));
const write = (name, rows) => writeFileSync(root + name, rows.map((row) => `${JSON.stringify(row)}\n`).join(""));
// Half a surrogate pair is not UTF-8, so Blood's JSON parser can't keep it.
const isText = (row) => !/\\ud[89a-f]/i.test(JSON.stringify(row));

const suite = read("suite.jsonl");
write("schema/fixtures/suite.jsonl", suite.filter((group) => !group.formats));
write("schema/fixtures/suite-formats.jsonl", suite.filter((group) => group.formats));
writeFileSync(`${root}schema/fixtures/suite-schemas.json`, readFileSync(`${work}/suite-schemas.json`));
writeFileSync(`${root}schema/fixtures/patterns.jsonl`, readFileSync(`${work}/patterns.jsonl`));

const short = (errors) => errors.map((error) => [error.path, error.keyword, error.message]);
const result = ({ op, result }) => op === "errors" ? short(result) : op === "parse" && !result.ok ? { ok: false, errors: short(result.errors) } : result;
const seen = new Set();
write("schema/fixtures/recorded.jsonl", read("calls.jsonl").filter((row) => {
	const text = JSON.stringify({ ...row, test: "" });
	// The long ones hold an enum of 10,000 values.
	if (seen.has(text) || text.length > 20000 || !isText(row)) return false;
	seen.add(text);
	return true;
}).map((row) => ({ ...row, result: result(row) })));

// "late" edits its schema object after pi compiled it; the bad pattern differs only in the regex engine's own words.
write("agent/fixtures/tool-arguments.jsonl", read("tools.jsonl").filter((row) =>
	isText(row) && row.name !== "mcp-invalid-regex" && !(row.name === "late" && row.ok && row.schema.properties.n.minimum === 10 && row.arguments.n === "4")));
