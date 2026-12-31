// Writes each outermost call of pi's schema package, and its result, to the file RECORD names.
// Calls JSON can't hold go to RECORD.skipped.
import { appendFileSync } from "node:fs";
import { isDeepStrictEqual } from "node:util";
const out = process.env.RECORD;
let depth = 0;
const safe = (x: unknown) => { try { const t = JSON.stringify(x); return t !== undefined && isDeepStrictEqual(JSON.parse(t), x) && !/-0[,}\]]/.test(t); } catch { return false; } };
const plain = (x: any): any => { try { return JSON.parse(JSON.stringify(x)); } catch { return undefined; } };
export function record<T>(op: string, schema: unknown, options: any, value: unknown, run: () => T): T {
	if (!out || depth > 0) return run();
	let s: string | undefined;
	try { s = JSON.stringify(schema, (_, v) => (typeof v === "bigint" ? "BIGINT" : v)); } catch { return run(); } // A cycle of JS objects.
	const before = safe(value) ? JSON.stringify(value) : undefined;
	depth++;
	let result: T;
	try { result = run(); } finally { depth--; }
	const why = before === undefined ? "value" : s === undefined || /BIGINT|"type":"(bigint|undefined|bytes)"/.test(s) ? "schema" : !safe(result) ? "result" : undefined;
	const test = (globalThis as any).expect?.getState?.().currentTestName ?? process.env.T;
	if (why) appendFileSync(out + ".skipped", JSON.stringify({ op, why, test: String(test) }) + "\n");
	else appendFileSync(out, JSON.stringify({ op, test: String(test), schema: JSON.parse(s!), draft: options?.draft ?? "2020-12", formats: options?.formats !== undefined, schemas: plain(options?.schemas), reject: options?.unresolvedRefs === "reject", value: JSON.parse(before!), result: plain(result) }) + "\n");
	return result;
}
