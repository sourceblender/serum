// `Blob`, `File` and `FormData`, and the bodies they make. `node_forms.txt` is what Node 24 answers to the same file.
import * as buffer from "node:buffer";

const tell = (name: string, text: any) => console.error("@", name, String(text).replace(/formdata-undici-0\d+/g, "formdata-undici-N"));
const show = async (value: any): Promise<string> => value instanceof Blob ? `${value instanceof File ? `File ${JSON.stringify(value.name)}` : "Blob"} ${value.size} ${JSON.stringify(value.type)} ${JSON.stringify(await value.text())}` : value instanceof FormData ? (await Promise.all([...value].map(async ([name, one]) => `${JSON.stringify(name)}: ${await show(one)}`))).join(", ") : value instanceof Uint8Array ? `bytes ${[...value]}` : value instanceof ArrayBuffer ? `buffer ${[...new Uint8Array(value)]}` : String(JSON.stringify(value));
const tried = async (name: string, run: () => any) => {
	let got;
	try { got = await show(await run()); } catch (error: any) { got = `${error.name} ${error.code} ${error.message}${error.cause ? ` (${error.cause.message})` : ""}`; }
	tell(name, got);
};
const form = (...all: [string, any, string?][]) => { const made = new FormData(); for (const one of all) (made.append as any)(...one); return made; };

export default async () => {
	const some: any[] = [undefined, null, "ab", 5, {}, [], ["a", "é", 5, null], [new Uint8Array([104, 105]), new Uint16Array([1, 2]).subarray(1), new ArrayBuffer(2)], [new Blob(["in"]), "side"], new Set(["x", "y"]), ["\ud800"]];
	for (const parts of some) await tried(`blob ${some.indexOf(parts)}`, () => new Blob(parts));
	for (const options of [{ type: "Text/PLAIN" }, { type: "é" }, { type: 5 }, { type: null }, 5, "x", null, { endings: "native" }, { endings: "none" }] as any[]) await tried(`options ${JSON.stringify(options)}`, () => new Blob(["a\r\nb\rc\n"], options));
	for (const args of [[], [1], [-2], [1, 3], [3, 1], [0, 99], [1.9, "3"], [0.5], [1.5], [2.5], [0, 2, "Text/X"], [-99, -1]] as any[]) await tried(`slice ${JSON.stringify(args)}`, () => new Blob(["hello"], { type: "a/b" }).slice(...args));
	await tried("bytes", () => (new Blob(["é"]) as any).bytes());
	await tried("arrayBuffer", () => new Blob(["é"]).arrayBuffer());
	await tried("a part changes nothing", async () => { const from = new Uint8Array([1, 2]), blob = new Blob([from]); from[0] = 9; const got = new Uint8Array(await blob.arrayBuffer()); got[1] = 9; return [[...got], [...new Uint8Array(await blob.arrayBuffer())]]; });
	await tried("stream", async () => { const all = []; for await (const part of new Blob(["a stream"]).stream() as any) all.push(...part); return all; });
	await tried("no stream", async () => (await new Blob([]).stream().getReader().read()));
	await tried("kinds", () => [new Blob() instanceof Blob, new File([], "a") instanceof Blob, String(new Blob()), String(new File([], "a")), String(new FormData()), buffer.Blob === Blob, buffer.File === File]);

	for (const args of [[], [["a"]], [["a"], "name.txt"], [["a"], 5, { type: "T/x", lastModified: 7 }], ["a", "b"], [["a"], "é\ud800"]] as any[]) await tried(`file ${JSON.stringify(args)}`, () => new (File as any)(...args));
	await tried("when", () => [new File([], "a", { lastModified: 7.9 }).lastModified, new File([], "a", { lastModified: "x" as any }).lastModified, Math.abs(new File([], "a").lastModified - Date.now()) < 5000, (new File([], "a") as any).webkitRelativePath]);

	await tried("form of something", () => new (FormData as any)(5));
	for (const what of ["append", "set", "get", "getAll", "has", "delete"]) { await tried(`${what} nothing`, () => (new FormData() as any)[what]()); await tried(`${what} one`, () => (form(["a", 1], ["b", 2], ["a", 3]) as any)[what]("a")); }
	await tried("append three", () => form(["a", "b", "c"]));
	await tried("values", () => form(["a", 5], ["b", null], ["c", "é\ud800"], ["d", new Blob(["x"], { type: "t/x" })], ["e", new Blob(["x"]), "own"], ["f", new File(["y"], "f.txt", { type: "t/y" })], ["g", new File(["y"], "f.txt", { lastModified: 3 }), "new"]));
	await tried("set", () => { const made = form(["a", 1], ["b", 2], ["a", 3], ["c", 4]); made.set("a", "new"); made.set("d", "last"); return made; });
	await tried("delete", () => { const made = form(["a", 1], ["b", 2], ["a", 3]); made.delete("a"); return [[...made.keys()], [...made.values()], made.get("a"), made.getAll("b"), made.has("a")]; });
	await tried("forEach", () => { const all: any[] = []; form(["a", 1], ["b", 2]).forEach((value, name) => all.push([name, value])); return all; });

	const sent = form(["plain", "l\nm\r\nq\ro"], ["na\n\"me\r", "é"], ["f", new Blob(["x\n"]), "n\"\na.txt"], ["g", new File(["y"], "z é.txt", { type: "Text/Plain" })]);
	await tried("a form is sent", async () => { const body = new Response(sent); return [body.headers.get("content-type"), await body.text()]; });
	await tried("an empty form is sent", () => new Response(new FormData()).text());
	await tried("a form in a request", async () => { const body = new Request("http://a.b", { method: "POST", body: sent }); return [body.headers.get("content-type"), (await body.text()).length]; });
	await tried("a form comes back", () => new Response(sent).formData());
	await tried("a blob is sent", async () => { const body = new Response(new Blob(["hi"], { type: "A/b" })), other = new Response(new Blob(["hi"])); return [body.headers.get("content-type"), await body.text(), other.headers.get("content-type")]; });

	const answer = (type: string | undefined, text = "x") => new Response(Buffer.from(text), type === undefined ? {} : { headers: { "content-type": type } });
	for (const type of [undefined, "text/plain;charset=UTF-8", "TEXT/Html; A=\"b c\"", "bad", "a/b;c", "a/b; c=d ;c=e", "a/b;c=\"\\\"q\"", "image/png "]) await tried(`blob of ${type}`, () => answer(type).blob());
	await tried("blob of text", () => new Response("text").blob());
	for (const [name, type, text] of [
		["nothing", undefined, "x"], ["text", "text/plain", "x"], ["a query", "application/x-www-form-urlencoded", "a=1&b=%C3%A9+x&a=2"],
		["no boundary", "multipart/form-data", "x"], ["no boundary inside", "multipart/form-data; boundary=abc", "x"],
		["one", "multipart/form-data; boundary=abc", "--abc\r\nContent-Disposition: form-data; name=\"a\"\r\n\r\n1\r\n--abc--\r\n"],
		["quoted boundary", "multipart/form-data; boundary=\"a b\"", "--a b\r\nContent-Disposition: form-data; name=\"a\"\r\n\r\n1\r\n--a b--"],
		["files", "multipart/form-data; boundary=abc", "--abc\r\ncontent-disposition: form-data; name=\"a%22b\"; filename=\"c%0Ad\"\r\ncontent-type: image/png\r\n\r\n\r\n1\r\n\r\n--abc\r\nContent-Disposition: form-data; name=\"n\"; filename=\"\"\r\n\r\n\r\n--abc--\r\n"],
		["cut short", "multipart/form-data; boundary=abc", "--abc\r\nContent-Disposition: form-data; name=\"a\"\r\n\r\n1"],
		["no name", "multipart/form-data; boundary=abc", "--abc\r\nX: y\r\n\r\n1\r\n--abc--"],
	] as any[]) await tried(`form of ${name}`, () => answer(type, text).formData());
	await tried("read twice", async () => { const one = new Response(sent); await one.formData(); return one.blob(); });
};
