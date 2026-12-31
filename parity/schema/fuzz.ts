// Random schemas and values with pi's answers, in the form of recorded.jsonl.
// Usage: node --experimental-strip-types fuzz.ts SEED COUNT OUT
import { compile } from "./src/index.ts";
import { writeFileSync } from "node:fs";
let seed=Number(process.argv[2]??1); const N=Number(process.argv[3]??6000);
const r=()=>{seed=(seed+0x6D2B79F5)|0;let t=Math.imul(seed^(seed>>>15),1|seed);t=(t+Math.imul(t^(t>>>7),61|t))^t;return((t^(t>>>14))>>>0)/4294967296};
const pick=(a:any[])=>a[Math.floor(r()*a.length)];
const keys=["a","b","c","kind","1x"];
const prims=[null,true,false,0,1,-1,2,3.5,-0.5,1e21,1e-7,123456789012,"", " ","0","1","2.0","3.7","-4","1e3","0x1f",".5","5.","+7","true","FALSE","null","undefined","abc","x","y","12n","é🐲","Infinity"," 42 "];
const types=["string","number","integer","boolean","null","array","object"];
function val(d:number):any{const k=r(); if(d<=0||k<.62)return pick(prims); if(k<.8)return Array.from({length:Math.floor(r()*4)},()=>val(d-1)); const o:any={}; for(const key of keys)if(r()<.45)o[key]=val(d-1); return o}
function sch(d:number):any{
 if(r()<.05)return r()<.8; const s:any={}; const k=r();
 if(k<.55||d<=0){ s.type=r()<.8?pick(types):[pick(types),pick(types)] }
 if(r()<.08)s.const=pick(prims); if(r()<.12)s.enum=Array.from({length:1+Math.floor(r()*3)},()=>pick(prims));
 if(r()<.1)s.minimum=pick([0,1,2.5]); if(r()<.08)s.maximum=pick([3,10]); if(r()<.05)s.multipleOf=pick([1,2,.1,.5]); if(r()<.05)s.exclusiveMinimum=1;
 if(r()<.07)s.minLength=pick([1,2]); if(r()<.05)s.maxLength=pick([2,3]); if(r()<.07)s.pattern=pick(["^\\d+$","^a","^.$","\\s"]);
 if(d>0){
  if(s.type==="object"||r()<.3){ s.properties={}; for(const key of keys)if(r()<.5)s.properties[key]=sch(d-1); if(r()<.4)s.required=keys.filter(()=>r()<.4); if(r()<.35)s.additionalProperties=r()<.5?false:sch(d-1); if(r()<.12)s.patternProperties={"^[ab]$":sch(d-1)}; if(r()<.05)s.propertyNames={maxLength:1}; if(r()<.05)s.minProperties=2; if(r()<.05)s.dependentRequired={a:["b"]}; if(r()<.05)s.dependentSchemas={a:sch(d-1)}; if(r()<.07)s.unevaluatedProperties=r()<.6?false:sch(d-1)}
  if(s.type==="array"||r()<.15){ if(r()<.8)s.items=sch(d-1); if(r()<.2)s.prefixItems=[sch(d-1),sch(d-1)]; if(r()<.1)s.minItems=1; if(r()<.1)s.maxItems=2; if(r()<.1)s.uniqueItems=true; if(r()<.1)s.contains=sch(d-1); if(r()<.05)s.maxContains=1; if(r()<.07)s.unevaluatedItems=r()<.6?false:sch(d-1)}
  if(r()<.17)s.anyOf=[sch(d-1),sch(d-1),...(r()<.4?[sch(d-1)]:[])]; if(r()<.1)s.oneOf=[sch(d-1),sch(d-1)]; if(r()<.08)s.allOf=[sch(d-1),sch(d-1)]; if(r()<.05)s.not=sch(d-1);
  if(r()<.06){s.if=sch(d-1); s.then=sch(d-1); s.else=sch(d-1)}
  if(r()<.12)s.$ref=pick(["#/$defs/n","#/$defs/u"]);
 }
 return s}
const out:string[]=[]; let threw=0;
for(let i=0;i<N;i++){ const schema=sch(3); if(typeof schema==="object")schema.$defs={n:{type:"object",properties:{a:{$ref:"#/$defs/u"},b:{type:"integer"}}},u:{anyOf:[{type:"integer"},{type:"array",items:{$ref:"#/$defs/u"}},{$ref:"#/$defs/n"}]}};
 for(const op of ["errors","parse"]) { const value=val(3); try{ const v:any=compile(schema,{coerce:true}); let result:any; if(op==="errors")result=v.errors(value).map((e:any)=>[e.path,e.keyword,e.message]); else {const p=v.parse(value); result=p.ok?{ok:true,value:p.value}:{ok:false,errors:p.errors.map((e:any)=>[e.path,e.keyword,e.message])}}
  out.push(JSON.stringify({op,test:"fuzz "+i,schema,draft:"2020-12",formats:false,reject:false,value,result}))}catch(e){threw++; if(threw<4)console.error(String(e))} } }
writeFileSync(process.argv[4],out.join("\n")+"\n"); console.log(out.length,"cases",threw,"threw");
