// Random values in a part of an array: where they go, and what is refused. Node 24 says `node_fills.txt`.
import * as c from "node:crypto";
const say=(n: string,f: () => unknown)=>{try{console.error("@",n,JSON.stringify(f()))}catch(e: any){console.error("@",n,e.name,e.code,e.message)}};
const spots=(a: any)=>Array.from(new Uint8Array(a.buffer??a)).map((b)=>b?1:0);
// 16 bytes and more, so that all of them being 0 is no accident.
const many=(Kind: any,n: number,...r: any[])=>{const sum=new Array(n*(Kind.BYTES_PER_ELEMENT??1)).fill(0);for(let i=0;i<40;i++){const a=new Kind(Kind===DataView?new ArrayBuffer(n):n);c.randomFillSync(a,...r);spots(a).forEach((x,j)=>{sum[j]|=x})}return sum.join("")};
export default async () => {
say("u16",()=>many(Uint16Array,4,1));
say("u16 size",()=>many(Uint16Array,4,1,2));
say("u8",()=>many(Uint8Array,4,1,2));
say("f64",()=>many(Float64Array,2,1));
say("view",()=>many(DataView,4,1,2));
say("buffer",()=>many(ArrayBuffer,4,1,2));
say("big",()=>many(BigUint64Array,2,0,1));
for(const [n,r] of [["neg",[-1]],["past",[5]],["end",[4]],["size",[1,4]],["negsize",[0,-1]],["text",["1"]],["text size",[0,"1"]],["half",[1.5]],["half size",[0,1.5]],["nan",[NaN]],["null",[null]],["undef",[undefined,2]]]) say(n,()=>{const a=new Uint16Array(4);(c as any).randomFillSync(a,...r);return a.length});
say("plain",()=>c.randomFillSync([1,2] as any));
say("string",()=>c.randomFillSync("ab" as any));
say("values float",()=>c.webcrypto.getRandomValues(new Float32Array(2)));
say("values big",()=>c.webcrypto.getRandomValues(new Uint8Array(65537)).length);
say("values plain",()=>c.webcrypto.getRandomValues([1] as any));
say("values same",()=>{const a=new Uint16Array(3);return c.webcrypto.getRandomValues(a)===a});
say("bytes neg",()=>c.randomBytes(-1));
say("bytes text",()=>c.randomBytes("3" as any));
say("bytes half",()=>c.randomBytes(1.5).length);
say("int",()=>c.randomInt(5,5));
say("int text",()=>c.randomInt("5" as any));
say("int wide",()=>c.randomInt(0,2**49));
say("int half",()=>c.randomInt(1.5));
say("fill none",()=>c.randomFill(new Uint8Array(2),1 as any));
const later=await new Promise<any[]>((done)=>c.randomFill(new Uint16Array(3),1,(...all)=>done(all)));
say("fill",()=>[later[0],later[1].length,later[1][0]]);
};
