// Writes `test_data/pi_text.jsonl`: random text, a width, how wide the text is in pi, and the lines pi wraps it into.
// node text.mjs <folder with the node_modules of pi 1.12.0> <file to write>
import fs from 'node:fs';
const u=await import(process.argv[2]+'/node_modules/@earendil-works/pi-tui/dist/utils.js');
let seed=11;const r=n=>{seed=(Math.imul(seed,1103515245)+12345)&0x7fffffff;return (seed>>8)%n};
const scripts=[[[0x61,0x7a]],[[0xe01,0xe3a],[0xe40,0xe4e]],[[0xe81,0xebd],[0xec0,0xece]],[[0x905,0x97f]],[[0xb85,0xbcd]],[[0xd05,0xd4f]],[[0x1000,0x109f]],[[0x1780,0x17d3]],[[0x4e00,0x4e40],[0x3040,0x30ff],[0xff01,0xff60]],[[0xac00,0xac40],[0x1100,0x1112],[0x1161,0x1175]],[[0x1f600,0x1f640],[0x1f3fb,0x1f3ff],[0x200d,0x200d],[0xfe0f,0xfe0f],[0x1f466,0x1f469],[0x2764,0x2764],[0x1f1e6,0x1f1ff]],[[0x41,0x7a],[0x300,0x310],[0xc0,0xff]],[[0x620,0x652]],[[0x2500,0x259f]]];
const codes=['\x1b[1m','\x1b[22m','\x1b[4m','\x1b[24m','\x1b[9m','\x1b[29m','\x1b[31m','\x1b[39m','\x1b[44m','\x1b[49m','\x1b[0m','\x1b[38;5;200m','\x1b[48;2;1;2;3m','\x1b[1;3;32m','\x1b]8;;https://a.b/c\x07','\x1b]8;;\x07','\x1b]8;id=1;https://d.e\x1b\\','\x1b]8;;\x1b\\'];
// Joined emoji that exist, next to ones that don't.
const joined=['❤️‍🔥','❤️‍🔥‍😀','❤️‍😀','❤️‍🩹','🏳️‍🌈','🏳️‍🌈‍🌈','🏳️‍⚧️','🏳️‍⚧','👁️‍🗨️','👁️‍🗨','⛓️‍💥','🏋️‍♀️','🏋🏽‍♂️','🏋🏽‍♂','🕵️‍♂️','☝️‍♀️','👩‍❤️‍👨','👨‍❤️‍👩','👩‍❤️‍💋‍👨','👩🏽‍❤️‍👨🏿','👩🏽‍❤️‍👨','🧑‍❤️‍🧑','🧑🏻‍❤️‍🧑🏿','🧑🏻‍❤️‍🧑🏻','👨‍👩‍👧‍👦','👩‍❤️‍👨‍😀'];
const out=[];
for(const s of joined)out.push(JSON.stringify([s,80,u.visibleWidth(s),u.wrapTextWithAnsi(s,80)]));
while(out.length<1500){let s='';const words=1+r(8);const own=scripts[r(scripts.length)];
 for(let w=0;w<words;w++){const set=r(4)?own:scripts[r(scripts.length)];for(let i=0,n=1+r(9);i<n;i++){if(r(7)===0)s+=codes[r(codes.length)];const [a,b]=set[r(set.length)];const c=String.fromCodePoint(a+r(b-a+1));if(!/\p{Cn}/u.test(c))s+=c}
  s+=[' ',' ',' ','  ','\t','\n','\r\n',''][r(8)]}
 const width=3+r(24);out.push(JSON.stringify([s,width,u.visibleWidth(s),u.wrapTextWithAnsi(s,width)]))}
fs.writeFileSync(process.argv[3],out.join('\n')+'\n');
