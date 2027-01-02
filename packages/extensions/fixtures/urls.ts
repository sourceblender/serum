// Addresses in many shapes, and what `URL` and `URLSearchParams` make of them.
const keys = ["href", "origin", "username", "password", "host", "port", "pathname", "search", "hash"];
const bases = [undefined, "https://user:pw@example.com:8443/a/b/c?q=1#h", "file:///Users/x/dir/index.ts", "mailto:x@y", "app://host/one/two"];
const inputs = ["", ".", "..", "./c.ts", "../up/./x/../y", "/abs", "//other.org/p", "///three", "?q=2", "#f", "a b?c d#e f", "https://EXAMPLE.com", "https://example.com:443/", "http://example.com:80", "http://example.com:0080/x", "https://example.com:99999", "https:example.org/x", "https:/one", "http:\\\\back\\slash", "https://ex ample.com", "https://a%41b.com/%7e/%2e%2E/z", "http://1.2.3", "http://0x7f.1", "http://256.1.1.1", "http://1.2.3.4.5", "http://[::1]:3000/", "http://[2001:DB8:0:0:1:0:0:1]/", "http://[::ffff:1.2.3.4]/", "http://[1:2]/", "mailto:a@b.c?subject=x y", "data:text/plain,hello world#x", "javascript:alert(1)", "file:///a/b/../c", "file:/a", "file:a", "file://localhost/x", "file://host/x", "FILE:///UP", "app://Host/P/../q", "app:/x/../y", "app:opaque path", "app:///x", "https://u:p:q@h/", "https://u@h", "https://@h", "https://é.com","https://BÜCHER.de/x","https://日本語。テスト/","https://a.é.😀.com", "https://h/é/😀?é=😀#é", "https://h/%zz?%zz#%zz", "https://h/a'b?c'd#e'f", "https://h/^`{}|[]\"<>", "https://h/?^`{}|[]\"<>", "https://h/#^`{}|[]\"<>", "  https://trim.me/ \n", "ht\ntps://h/\tx", "https://h?x", "https://h#x", "https://h/?", "https://h/#", "https://", "http://:80", "foo", "1x://h", "a+b-c.d://h/p", "https://h:/x", "https://h:80a/", "https://h//a//b/", "https://h/a/..", "https://h/a/.", "c:/win", "//", "https:", "..//x", "/..//x", "app:/.//x","https://xn--nxasmq6b/","https://a_b.c/","https://h./", "https://%zz/"];
const sets: any[] = [["protocol", ["http", "https:", "ftp", "file", "app", "1"]], ["host", ["x.org", "x.org:99", "x:y", "", "[::1]:5", "a/b"]], ["hostname", ["x.org", "x.org:99", "", "10.1"]], ["port", ["1", "443", "", "x", "70000", "12x", 8080]], ["pathname", ["x", "/x y", "", "../z", "a?b#c"]], ["search", ["x", "?x=1&y=ü", "", "a#b", "'"]], ["hash", ["x", "#y z", "", "##"]], ["username", ["me@", ""]], ["password", ["p:w", ""]], ["href", ["https://new/?a=1", "nope"]]];
const params: any[] = ["", "?a=1&b=2&a=3", "a=b=c&&d&=e&=", "x=%41%zz+%2B&é=ü", "a=%E2%82", { a: 1, b: "x y" }, [["a", "b"], ["c", "!'()*~-._ &=+%"]], [["a"]], new Map([["k", "v"]]), null, undefined, 5];
const run = (what: () => any) => { try { return JSON.stringify(what()); } catch (error: any) { return `threw ${error.name} ${error.code} ${error.message}`; } };

export default () => {
	for (const base of bases) for (const input of inputs) console.error(run(() => [input, base]), run(() => { const url: any = new URL(input, base); return keys.map((key) => url[key]); }));
	for (const at of ["https://u:p@h.com:81/p/q?z=1#f", "file:///a/b", "app://h/p", "mailto:x"]) for (const [key, values] of sets) for (const value of values)
		console.error(at, key, run(() => value), run(() => { const url: any = new URL(at), kept = url.searchParams; url[key] = value; return [...keys.map((name) => url[name]), `${kept}`]; }));
	for (const init of params) console.error("params", run(() => init), run(() => {
		const all = new URLSearchParams(init), before = [`${all}`, all.size, [...all], all.get("a"), all.getAll("a"), all.has("a", "1"), all.get("none")];
		all.set("a", "9"); all.append("z", "😀"); all.delete("b"); all.sort();
		let each = "";
		all.forEach((value, name) => { each += `${name}:${value};`; });
		return [...before, `${all}`, each, [...all.keys()], [...all.values()], Object.prototype.toString.call(all)];
	}));
	const url = new URL("https://h/?a=1 2");
	url.searchParams.append("b", "c d");
	console.error(url.href, `${url}`, JSON.stringify({ url }), URL.canParse("x"), URL.canParse("x", "https://h"), URL.parse("x"));
	url.searchParams.delete("a"); url.searchParams.delete("b");
	console.error(url.href);
};
