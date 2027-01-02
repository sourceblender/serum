// @ts-nocheck
// WebAssembly as scripts see it: the objects, what fits together, and the words for what does not.
import { inspect } from "node:util";

export default async function () {
	const line=(v)=>inspect(v,{breakLength:Infinity});
	const say=(name,f)=>{try{console.error("@", name,"=>",line(f()))}catch(e){console.error("@", name,"=> !",e?.name,"|",e?.message,"|",e instanceof Error)}};
	const B=(...a)=>new Uint8Array([0,97,115,109,1,0,0,0,...a.flat(9)] as number[]);
	const str=(s)=>[s.length,...Buffer.from(s)];
	const sec=(id,...items)=>{const b=[items.length,...items.flat(9)];return [id,b.length,...b]};
	const W=WebAssembly;
	const empty=new W.Module(B());
	const refused2=(name,f)=>{try{f();console.error("@",name,"=>","fine")}catch(e){console.error("@",name,"=> !",e.name)}};
	say("no args module",()=>new W.Module()); say("module 5",()=>new W.Module(5)); say("empty bytes",()=>new W.Module(new Uint8Array()));
	say("bad magic",()=>new W.Module(new Uint8Array([1,2,3,4,1,0,0,0]))); say("bad version",()=>new W.Module(new Uint8Array([0,97,115,109,2,0,0,0])));
	const refused=(name,b)=>{try{new W.Module(b);console.error("@",name,"=>","fine")}catch(e){console.error("@",name,"=> !",e.name,e.message.startsWith("WebAssembly.Module(): "))}};refused("truncated section",B(1,5));
	refused("bad body",B(sec(1,[0x60,0,1,127]),sec(3,[0]),[10,4,1,2,0,11]));
	say("validate",()=>[W.validate(B()),W.validate(new Uint8Array(3)),W.validate(B().buffer)]); say("validate 1",()=>W.validate(1));
	say("call Module",()=>W.Module(B())); say("call Instance",()=>W.Instance(empty)); say("call Memory",()=>W.Memory({initial:1})); say("call Table",()=>W.Table({})); say("call Global",()=>W.Global({}));
	say("Instance 5",()=>new W.Instance(5)); say("Instance imports 5",()=>new W.Instance(empty,5)); say("Instance empty",()=>{const i=new W.Instance(empty);return [Object.prototype.toString.call(i),i.exports,Object.isFrozen(i.exports),Object.getPrototypeOf(i.exports),Object.getOwnPropertyNames(i)]});
	// imports: function, memory, table, global
	const T=[0x60,1,127,1,127];
	const fi=B(sec(1,T),sec(2,[str("env"),str("f"),0,0]),sec(7,[str("g"),0,0]));
	const mi=B(sec(2,[str("env"),str("m"),2,1,1,4])); const ti=B(sec(2,[str("env"),str("t"),1,0x70,1,1,4]));
	const gi=B(sec(2,[str("env"),str("g"),3,127,0])); const gm=B(sec(2,[str("env"),str("g"),3,127,1])); const g64=B(sec(2,[str("env"),str("g"),3,126,0]));
	const go=(b,i)=>()=>new W.Instance(new W.Module(b),i).exports;
	say("no imports",go(fi)); say("no env",go(fi,{})); say("env 1",go(fi,{env:1})); say("f missing",go(fi,{env:{}})); say("f ok",go(fi,{env:{f:(x)=>x+1}}));
	say("m missing",go(mi,{env:{}})); say("m small",go(mi,{env:{m:new W.Memory({initial:0,maximum:4})}})); say("m nomax",go(mi,{env:{m:new W.Memory({initial:1})}})); say("m bigmax",go(mi,{env:{m:new W.Memory({initial:1,maximum:5})}}));
	say("t missing",go(ti,{env:{}})); say("t small",go(ti,{env:{t:new W.Table({element:"anyfunc",initial:0,maximum:4})}})); say("t nomax",go(ti,{env:{t:new W.Table({element:"anyfunc",initial:1})}})); say("t bigmax",go(ti,{env:{t:new W.Table({element:"anyfunc",initial:1,maximum:5})}})); say("t type",go(ti,{env:{t:new W.Table({element:"externref",initial:1,maximum:4})}}));
	say("g missing",go(gi,{env:{}})); say("g str",go(gi,{env:{g:"1"}})); say("g ok",go(gi,{env:{g:1}})); say("g mutable num",go(gm,{env:{g:1}})); say("g mutability",go(gi,{env:{g:new W.Global({value:"i32",mutable:true},1)}})); say("g type",go(gi,{env:{g:new W.Global({value:"f32"},1)}})); say("g64 num",go(g64,{env:{g:1}})); say("g32 big",go(gi,{env:{g:1n}}));
	const two=B(sec(1,T,[0x60,0,0]),sec(2,[str("env"),str("f"),0,0])); const other=B(sec(1,[0x60,0,0]),sec(3,[0]),sec(7,[str("x"),0,0]),[10,4,1,2,0,11]);
	say("f wrong sig",()=>{const x=new W.Instance(new W.Module(other)).exports.x; return go(two,{env:{f:x}})()});
	say("descr",()=>[W.Module.imports(new W.Module(fi)),W.Module.imports(new W.Module(mi)),W.Module.exports(new W.Module(fi)),W.Module.imports(new W.Module(ti)),W.Module.imports(new W.Module(gi))]); say("imports(5)",()=>W.Module.imports(5)); say("custom",()=>[W.Module.customSections(new W.Module(B(0,4,1,97,1,2)),"a"),W.Module.customSections(empty,"zz")]); say("custom no name",()=>W.Module.customSections(empty));
	// memory
	for(const [n,d] of Object.entries({none:undefined,obj:{},neg:{initial:-1},big:{initial:65537},str:{initial:"2"},nan:{initial:"x"},maxless:{initial:3,maximum:2},shared:{initial:1,shared:true},frac:{initial:1.9},min:{minimum:1},huge:{initial:1,maximum:70000}})) say("Memory "+n,()=>{const m=new W.Memory(d);return [m,m.buffer.byteLength]});
	const m=new W.Memory({initial:1,maximum:2}); const b0=m.buffer; say("same buffer",()=>[m.buffer===b0,Object.prototype.toString.call(m),m.grow(0),m.buffer===b0,b0.byteLength,m.grow(1),m.buffer.byteLength]); say("grow over",()=>m.grow(1)); say("grow neg",()=>m.grow(-1)); say("grow none",()=>m.grow()); say("mem foreign",()=>W.Memory.prototype.grow.call({},1)); say("buf foreign",()=>Object.getOwnPropertyDescriptor(W.Memory.prototype,"buffer").get.call({}));
	// table
	for(const [n,d] of Object.entries({none:undefined,obj:{},el:{element:"x",initial:1},noinit:{element:"anyfunc"},neg:{element:"anyfunc",initial:-1},big:{element:"anyfunc",initial:1e8},maxless:{element:"anyfunc",initial:3,maximum:2},funcref:{element:"funcref",initial:1}})) say("Table "+n,()=>{const t=new W.Table(d);return [t,t.length]});
	const t=new W.Table({element:"anyfunc",initial:1,maximum:3}); say("t get",()=>[t.get(0),t.length,Object.prototype.toString.call(t)]); say("t get over",()=>t.get(1)); say("t get none",()=>t.get()); say("t set bad",()=>t.set(0,()=>1)); say("t set over",()=>t.set(5,null)); say("t set none",()=>t.set()); say("t set1",()=>t.set(0)); say("t grow",()=>[t.grow(1),t.length,t.get(1)]); say("t grow over",()=>t.grow(5)); say("t grow bad",()=>t.grow(1,5)); say("t init bad",()=>new W.Table({element:"anyfunc",initial:1},()=>1));
	const e=new W.Table({element:"externref",initial:1}); say("e",()=>{const o={a:1};const v=[e.get(0)];e.set(0,o);v.push(e.get(0)===o);e.set(0);v.push(e.get(0));e.grow(1,"k");v.push(e.get(1));const e2=new W.Table({element:"externref",initial:1},7);v.push(e2.get(0));return v});
	// global
	for(const [n,d,...v] of [["none"],["obj",{}],["bad",{value:"x"}],["i32",{value:"i32"}],["i32v",{value:"i32",mutable:true},"7"],["i64",{value:"i64"},5n],["i64 num",{value:"i64"},5],["i64u",{value:"i64"}],["f32",{value:"f32"},1.1],["f64",{value:"f64"},1.1],["externref",{value:"externref"},"q"],["externrefu",{value:"externref"}],["funcref",{value:"anyfunc"}],["funcrefbad",{value:"anyfunc"},()=>1],["i32 big",{value:"i32"},1n],["v128",{value:"v128"}]]) say("Global "+n,()=>{const g=new W.Global(d,...v);return [g,g.value,g.valueOf()]});
	const g=new W.Global({value:"i32"},1); say("g set const",()=>{g.value=2}); const gg=new W.Global({value:"i32",mutable:true},1); say("g set",()=>{gg.value=2.7;return gg.value}); say("g set u",()=>{gg.value=undefined;return gg.value}); say("g foreign",()=>Object.getOwnPropertyDescriptor(W.Global.prototype,"value").get.call({}));say("g set sym",()=>{gg.value=Symbol("x")});
	for(const k of ["Module","Instance","Memory","Table","Global","CompileError","LinkError","RuntimeError"]) { const C=W[k]; console.error("@", k,C.length,Object.getOwnPropertyNames(C).filter((n)=>n!="arguments"&&n!="caller").join(),"|",Object.getOwnPropertyNames(C.prototype).map((n)=>{const d=Object.getOwnPropertyDescriptor(C.prototype,n);return n+(d.enumerable?"E":"")+(d.get?"g"+d.get.name:"")+(typeof d.value=="function"?d.value.length:"")}).join(),"|",C.prototype[Symbol.toStringTag]) }
	console.error("@", W.compile.length,W.validate.length,W.instantiate.length,Object.keys(W).filter((n)=>n!="promising").join(),W[Symbol.toStringTag],String(new W.CompileError("a")),W.RuntimeError("b") instanceof W.RuntimeError);
	const aw=async(n,f)=>{try{console.error("@", n,"=>",line(await f()))}catch(e){console.error("@", n,"=> !",e?.name,"|",e?.message)}};
	await aw("compile bad",()=>W.compile(new Uint8Array(3))); await aw("compile 1",()=>W.compile(1)); await aw("compile",()=>W.compile(B())); await aw("inst bytes",()=>W.instantiate(B())); await aw("inst mod",()=>W.instantiate(empty)); await aw("inst 1",()=>W.instantiate(1)); await aw("inst bad",()=>W.instantiate(new Uint8Array(3))); await aw("inst imports 5",()=>W.instantiate(empty,5)); await aw("inst imports missing",()=>W.instantiate(fi)); await aw("inst missing f",()=>W.instantiate(fi,{env:{}})); await aw("inst module missing",()=>W.instantiate(new W.Module(fi),{env:{}}));
	// traps
	const body=(type,locals,...code)=>{const f=[locals,code,11].flat(9);return B(sec(1,type),sec(3,[0]),sec(4,[0x70,0,1]),sec(5,[1,1,2]),sec(7,[str("f"),0,0]),[10,f.length+2,1,f.length,...f])};
	const r=(n,b,...a)=>say(n,()=>new W.Instance(new W.Module(b)).exports.f(...a));
	r("unreachable",body([0x60,0,0],0,0)); r("div0",body([0x60,2,127,127,1,127],0,0x20,0,0x20,1,0x6d),1,0); r("rem0",body([0x60,2,127,127,1,127],0,0x20,0,0x20,1,0x6f),1,0); r("divov",body([0x60,2,127,127,1,127],0,0x20,0,0x20,1,0x6d),-2147483648,-1); r("trunc",body([0x60,1,125,1,127],0,0x20,0,0xa8),1e30); r("load",body([0x60,1,127,1,127],0,0x20,0,0x28,2,0),65536); r("store",body([0x60,1,127,0],0,0x20,0,0x20,0,0x36,2,0),65536); r("indirect null",body([0x60,0,0],0,0x41,0,0x11,0,0)); r("indirect oob",body([0x60,0,0],0,0x41,9,0x11,0,0)); r("recursion",body([0x60,0,0],0,0x10,0)); r("grow",body([0x60,1,127,1,127],0,0x20,0,0x40,0),1); r("memfill",body([0x60,0,0],0,0x41,0,0x41,0,0x41,0x80,0x80,8,0xfc,11,0));
	say("fn",()=>{const f=new W.Instance(new W.Module(body([0x60,2,127,126,1,126],0,0x20,1))).exports.f;return [f.name,f.length,typeof f,"prototype" in f,f(1,2n),f]}); say("fn i64 num",()=>new W.Instance(new W.Module(body([0x60,2,127,126,1,126],0,0x20,1))).exports.f(1,2)); refused2("fn new",()=>new (new W.Instance(new W.Module(body([0x60,0,0],0))).exports.f)());
	say("multi",()=>new W.Instance(new W.Module(body([0x60,0,2,127,124],0,0x41,1,0x44,0,0,0,0,0,0,0,0x40))).exports.f());
	const startTrap=B(sec(1,[0x60,0,0]),sec(3,[0]),[8,1,0],[10,5,1,3,0,0,11]); say("start trap",go(startTrap)); const dataOob=B(sec(5,[0,1]),sec(11,[0,0x41,0xff,0xff,3,11,2,5,5])); refused2("data oob",go(dataOob));
	const elemOob=B(sec(1,[0x60,0,0]),sec(3,[0]),sec(4,[0x70,0,1]),sec(9,[0,0x41,5,11,1,0]),[10,4,1,2,0,11]); say("elem oob",go(elemOob));
	const mr=B(sec(1,[0x60,0,2,127,127]),sec(2,[str("e"),str("f"),0,0]),sec(3,[0]),sec(7,[str("g"),0,1]),[10,6,1,4,0,0x10,0,11]); for(const [n,f] of Object.entries({arr:()=>[1,2],set:()=>new Set([3,4]),short:()=>[1],num:()=>1,thr:()=>{throw new TypeError("mine")},undef:()=>{}})) say("multi host "+n,()=>new W.Instance(new W.Module(mr),{e:{f}}).exports.g());
	console.error("@ THE END");
}
