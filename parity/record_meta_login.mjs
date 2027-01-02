// Writes down how pi signs in to Meta, for `packages/mcp/meta_cases_tests.blood`.
//
//     node parity/record_meta_login.mjs FOLDER_OF_PI_AI > packages/mcp/meta_cases_tests.blood
//
// Meta's address can't be changed, so `fetch` is replaced, and time passes at once. Nothing leaves this machine, and the
// logins are made up. The fields of a form are put in Serum's order.
const { metaOAuth } = await import(process.argv[2] + "/dist/auth/oauth/meta.js");
const PAGE = "https://auth.meta.com/oauth/device/", CODE = { device_code: "dev 1", user_code: "ABCD-1234", verification_uri: PAGE, verification_uri_complete: PAGE + "?code=ABCD-1234", interval: 5, expires_in: 600 };
const W = [400, { error: "authorization_pending" }], P = [200, { access_token: "iden/tity", token_type: "Bearer" }], K = [200, { api_key: "LLM|key" }];
const code = (more) => [[200, { ...CODE, ...more }], W, P, K], token = (...said) => [[200, CODE], ...said], key = (...said) => [[200, CODE], P, said];
const cases = [
	["signs in", code({})], ["at once", [[200, CODE], P, K]],
	["no pace", code({ interval: undefined })], ["a pace of nothing", code({ interval: 0 })], ["a pace as text", code({ interval: "9" })], ["a quick pace", code({ interval: 0.2 })], ["a pace in parts", code({ interval: 2.5 })],
	["no end", code({ expires_in: undefined })], ["no end, and a long wait", [[200, { ...CODE, expires_in: undefined, interval: 500 }], W, W, P, K]], ["an end as text", code({ expires_in: "3" })], ["an end below zero", code({ expires_in: -5 })], ["it ends first", code({ expires_in: 7 })], ["it ends before the first look", code({ expires_in: 3 })],
	["only the short address", code({ verification_uri_complete: undefined })], ["only the whole address", code({ verification_uri: undefined })], ["the whole address is a file", code({ verification_uri_complete: "file:///etc/hosts" })], ["the short address is a file", code({ verification_uri: "file:///etc/hosts" })],
	["both are files", code({ verification_uri: "file:///a", verification_uri_complete: "file:///b" })], ["an address without TLS", code({ verification_uri_complete: "http://meta.example.com/x" })], ["addresses of another kind", code({ verification_uri: 5, verification_uri_complete: ["x"] })],
	["no device code", code({ device_code: "" })], ["a user code of another kind", code({ user_code: 5 })], ["nothing at all", [[200, null]]], ["a list", [[200, []]]], ["no JSON", [[200, "<html>"]]], ["refused", [[400, { error: "unauthorized_client" }]]], ["refused in many words", [[403, { error_description: " go away ", error: "x" }]]], ["out of order", [[500, CODE]]],
	["slower, by how much", token([400, { error: "slow_down", interval: 8 }], W, P, K)], ["slower", token([400, { error: "slow_down" }], W, P, K)], ["slower, and then it ends", [[200, { ...CODE, expires_in: 12 }], [400, { error: "slow_down" }], W, P, K]],
	["turned down", token([400, { error: "access_denied" }])], ["ran out", token([400, { error: "expired_token" }])], ["something else", token([400, { error: "odd" }])], ["fine, but nobody", token([200, {}])], ["fine, and still waiting", token([200, { error: "authorization_pending" }], P, K)], ["somebody, but not fine", token([500, { access_token: "x" }])], ["waiting, in trouble", token([503, { error: "authorization_pending" }], P, K)], ["a name of another kind", token([200, { access_token: 5 }])],
	["the key is refused", key(401, {})], ["the key is forbidden", key(403, { detail: "no" })], ["no key for now", key(503, {})], ["pay first", key(200, { require_payment: true, action_url: "https://dev.meta.ai/billing" })], ["pay at a file", key(200, { action_url: "file:///x" })], ["an empty key", key(200, { api_key: "" })], ["a key of another kind", key(200, { api_key: 5 })], ["a key in no JSON", key(200, "LLM|x")], ["a key, but not fine", key(500, { api_key: "x" })],
];
const renewals = [["renews", [K]], ["it is over", [[401, {}]]], ["it is forbidden", [[403, {}]]], ["busy", [[429, {}]]], ["pay again", [[200, { action_url: "https://dev.meta.ai/billing" }]]]];
let now = 0; const real = globalThis.setTimeout, began = 1700000000000;
Date.now = () => now; performance.now = () => now;
globalThis.setTimeout = (f, ms = 0, ...a) => real(() => { now += ms; f(...a); }, 0);
AbortSignal.timeout = () => new AbortController().signal;
const run = async (name, answers, work) => {
	const asked = [], shown = []; let at = 0; now = began;
	globalThis.fetch = async (url, init = {}) => {
		const [status, body] = answers[at++] ?? [599, {}];
		const body_ = new URLSearchParams(String(init.body)), form = ["grant_type", "client_id", "device_code"].filter((name) => body_.has(name)).map((name) => `${name}=${encodeURIComponent(body_.get(name))}`).join("&");
		asked.push(`${Math.round((now - began) / 1000)} ${init.method} ${url} ${form || init.body} ${[...new Headers(init.headers)].map(([name, value]) => `${name}: ${value}`).join(", ")}`);
		return new Response(typeof body === "string" ? body : JSON.stringify(body), { status });
	};
	let login = "", error = "";
	try { const r = await work({ signal: new AbortController().signal, notify: (n) => { if (n.type === "device_code") shown.push(`${n.verificationUri} ${n.userCode}`); } }); login = `${r.access} ${r.refresh} ${r.expires - began}`; } catch (e) { error = e.message; }
	return JSON.stringify({ name, answers: answers.map(([status, body]) => ({ status, body: typeof body === "string" ? body : JSON.stringify(body) })), asked, shown, login, error });
};
const out = [];
for (const [name, answers] of cases) out.push(await run(name, answers, (i) => metaOAuth.login(i)));
const again = [];
for (const [name, answers] of renewals) again.push(await run(name, answers, (i) => metaOAuth.refresh({ type: "oauth", refresh: "iden/tity", access: "old", expires: 1 }, i.signal)));
const lines = (name, all) => `const ${name}: str = r#"${all.join("\n")}"#\n`;
console.log(`/// What real pi 1.12.0 asked a pretend Meta while it signed in and renewed, and what came of it: a case on each line. Written
/// by \`parity/record_meta_login.mjs\`. They are in the code since a test on a simulated clock can't read files.
namespace serum.mcp

${lines("PI_META_LOGINS", out)}
${lines("PI_META_RENEWALS", again)}`.trimEnd());
