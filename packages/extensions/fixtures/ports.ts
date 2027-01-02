// Ports, channels, and what may be copied or handed over, as Node does it
import * as net from "node:net";
import * as W from "node:worker_threads";

export default async function () {
	{
	const say = (name: string, ...rest: unknown[]) => console.error("@", name, ...rest.map((one) => JSON.stringify(one, (_, value) => value === undefined ? "undefined" : value)));
	const wait = (ms = 5) => new Promise((done) => setTimeout(done, ms));
	const { port1, port2 } = new MessageChannel(), got: unknown[] = [];
	say("kinds", port1 instanceof MessagePort, port1 instanceof EventTarget, W.MessageChannel === MessageChannel, W.MessagePort === MessagePort, String(port1), typeof (port1 as any).on);
	try { new (MessagePort as any)(); } catch (error: any) { say("made by hand", error.name, error.code, error.message); }
	const sent = { a: [1, new Date(0), new Map([[1, 2]])] }; port1.postMessage(sent); port1.postMessage("two"); await wait(); say("nobody listens", got);
	port2.onmessage = (event) => { got.push([event.data, event.data === sent, event instanceof MessageEvent, event.type, event.target === port2, event.ports]); }; say("not at once", got.length); await wait(); say("now", got);
	got.length = 0; (port1 as any).on("message", (data: unknown) => got.push(data)); (port1 as any).once("message", (data: unknown) => got.push(["once", data])); port2.postMessage(1); port2.postMessage(2); await wait(); say("on", got);
	got.length = 0; const c = new MessageChannel(); c.port2.addEventListener("message", (event) => got.push(event.data)); c.port1.postMessage("x"); await wait(); say("not started", got); c.port2.start(); await wait(); say("started", got);
	const d = new MessageChannel(); d.port1.postMessage({ hello: 1 }); d.port1.postMessage(2); say("taken", W.receiveMessageOnPort(d.port2), W.receiveMessageOnPort(d.port2), W.receiveMessageOnPort(d.port2));
	try { port1.postMessage(() => {}); } catch (error: any) { say("can't", error.name, error.code, error.message); } try { (port1 as any).postMessage(); } catch (error: any) { say("nothing", error.name, error.code, error.message); }
	const order: string[] = []; const e = new MessageChannel(); e.port2.onmessage = () => order.push("message"); setImmediate(() => order.push("immediate")); e.port1.postMessage(0); Promise.resolve().then(() => order.push("promise")); process.nextTick(() => order.push("tick")); await wait(); say("order", order.filter((one) => one !== "immediate"));
	got.length = 0; (port1 as any).on("close", () => got.push("1 closed")); port2.addEventListener("close", () => got.push("2 closed")); port2.postMessage("last"); port2.close(); port2.postMessage("after"); await wait(); say("closed", got); port1.postMessage("nobody"); 
	for (const one of [c, d, e]) one.port1.close();
	const a = new BroadcastChannel("x"), b = new BroadcastChannel("x"), other = new BroadcastChannel("y"), heard: unknown[] = []; a.onmessage = (event) => heard.push(["a", event.data]); b.onmessage = (event: any) => heard.push(["b", event.data]); other.onmessage = () => heard.push("other"); a.postMessage({ b: 1 }); await wait(); say("all", heard, a.name); a.close(); try { a.postMessage(1); } catch (error: any) { say("closed", error.name, error.message); } b.close(); other.close();
	}
	{
	const shown = (v) => JSON.stringify(v, (_, one) => one === undefined ? "undefined" : one instanceof ArrayBuffer ? `${one.byteLength} bytes` : one);

const t = (n, r) => { try { console.error("@", n, shown(r())); } catch (e) { console.error("@", n, e.name, e.code, e.message); } };
class K {} const o = {}, k = new K(), a = new ArrayBuffer(4), arr = [1]; W.markAsUncloneable(o); W.markAsUncloneable(k); W.markAsUncloneable(arr); W.markAsUncloneable(3); W.markAsUncloneable(null);
t("o", () => structuredClone(o)); t("in", () => structuredClone({ o })); t("k", () => structuredClone([k])); t("arr", () => structuredClone(arr)); const e = new Error("x"), d = new Date(0), m = new Map(); for (const x of [e, d, m]) { W.markAsUncloneable(x); t("odd", () => structuredClone(x)); } W.markAsUncloneable(a); t("a", () => structuredClone(a));
t("unt", () => [W.markAsUntransferable(a), W.isMarkedAsUntransferable(a), W.isMarkedAsUntransferable({}), W.isMarkedAsUntransferable(1)]); t("tr", () => structuredClone(a, { transfer: [a] })); const b = new ArrayBuffer(3); t("tr", () => [structuredClone(b, { transfer: [b] }).byteLength, b.byteLength]);
t("port", () => structuredClone(new MessageChannel().port1)); t("fn", () => structuredClone({ f() {} })); t("sym", () => structuredClone(Symbol("x"))); t("env", () => [W.getEnvironmentData("x"), W.setEnvironmentData("x", 1), W.getEnvironmentData("x")]); t("isInternalThread", () => W.isInternalThread);
	const u = new Uint8Array([1, 2, 3, 4]), part = u.subarray(1, 3); t("views", () => { const c = structuredClone({ u, part }); c.part[0] = 9; return [[...c.u], [...c.part], c.part.buffer === c.u.buffer, [...u]]; });
	t("handed", () => { const c = structuredClone(part, { transfer: [u.buffer] }); return [[...c], u.length, part.length]; }); t("twice", () => structuredClone(1, { transfer: [u.buffer] })); t("kept", () => { const k2 = new ArrayBuffer(2); try { structuredClone({ k2, f() {} }, { transfer: [k2] }); } catch {} return k2.byteLength; });
	const c = new MessageChannel(), g = new ArrayBuffer(5); c.port1.postMessage({ g }, [g]); t("through a port", () => [W.receiveMessageOnPort(c.port2), g.byteLength]); c.port1.close();
	}
	const event = new MessageEvent("message", { data: 1, origin: "o", lastEventId: "l" }), close = new CloseEvent("close", { wasClean: true, code: 1000, reason: "r" }), timing = { startTime: 1, endTime: 3 };
	const say = (...rest: unknown[]) => console.error("@", ...rest.map((one) => JSON.stringify(one)));
	say("events", event.data, event.origin, event.lastEventId, event.source, event.ports, new MessageEvent("x").data, close.wasClean, close.code, close.reason, new CloseEvent("x").code, String(event));
	try { new (MessageEvent as any)(); } catch (error: any) { say("no type", error.name, error.message); }
	say("navigator", navigator.language, navigator.languages, navigator.userAgent, navigator.hardwareConcurrency > 0, (navigator as any).platform === (process.platform === "darwin" ? "MacIntel" : process.platform === "win32" ? "Win32" : `Linux ${process.arch === "x64" ? "x86_64" : process.arch}`));
	await new Promise<void>((done) => { const server = net.createServer((socket) => socket.end()).listen(0, "127.0.0.1", () => { const socket = net.connect({ port: (server.address() as any).port, host: "127.0.0.1", localAddress: null, localPort: 0 } as any); socket.resume().on("close", () => { say("no local address"); server.close(() => done()); }); }); });
}
