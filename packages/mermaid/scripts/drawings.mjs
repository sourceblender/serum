// Writes test_data/lovely_mermaid.jsonl: Mermaid sources, and what lovely-mermaid 0.3.3 (the version pi uses) makes of
// each. Every line has the source, the columns it needs, the warnings and the rows, or null for one it doesn't draw.
// The rows have the codes that pi's transformer would print, with a letter for the color of each role.
// The sources are the ones below, random diagrams of every kind, and random damage to both. A seed makes them repeatable.
// It also writes test_data/pi_messages.jsonl: messages with diagrams, how they are shown, and the rows that pi's Markdown
// makes of them with its Mermaid transformer (pi 1.12.0).
// Run with: node packages/mermaid/scripts/drawings.mjs <node_modules with pi> [random diagrams] [seed] [output folder]
import { writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

const load = (path) => import(pathToFileURL(`${process.argv[2]}/${path}`));
const { render, toAnsi } = await load("lovely-mermaid/dist/index.js");
const { Markdown, setCapabilities } = await load("@earendil-works/pi-tui/dist/index.js");
const { createMermaidMarkdownTransformer } = await load("@earendil-works/pi-coding-agent/dist/modes/interactive/components/mermaid.js");
const COUNT = Number(process.argv[3] ?? 330);
let state = Number(process.argv[4] ?? 1);

function random() {
	state = (state + 0x6d2b79f5) | 0;
	let t = Math.imul(state ^ (state >>> 15), 1 | state);
	t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
	return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
const below = (n) => Math.floor(random() * n);
const pick = (list) => list[below(list.length)];
const some = (n, make) => Array.from({ length: n }, (_, i) => make(i));
const maybe = (chance, text) => (random() < chance ? text : "");

const WRITTEN = [
	"", "   \n\n", "gantt\n  title Plan", "graph", "flowchart LR\n", "graph TD\n  A", "stateDiagramFoo\n A --> B",
	"flowchart LR\n  A[Start] --> B[Done]",
	"flowchart TD\n  A[Start] --> B{Is it?}\n  B -->|Yes| C[OK]\n  C --> D[Rethink]\n  D --> B\n  B ---->|No| E[End]",
	"graph BT\n  A((One)) -.-> B([Two])\n  B ==> C[[Three]]\n  C --o D[(Four)]\n  C --x E{{Five}}\n  A <--> E",
	"graph RL\n  A & B --> C & D\n  C -- a label --> E\n  D -. dotted .-> E\n  E == thick ==> A",
	"graph LR\n  A --> A\n  A -->|again| A\n  B -->|self| B",
	"graph TD\n  A-->B-->C-->D\n  A-->D\n  A-->C\n  D-->A\n  C-->|back|B",
	"graph LR\n  A-->B-->C-->D\n  A-->|over|D\n  D-->|back|A\n  C-->B",
	"graph TD\n  A-->|one|B\n  A-->|two|B\n  A-->|three|B",
	"graph TD\n  subgraph one [First]\n    A-->B\n  end\n  subgraph two\n    C-->D\n    subgraph three[\"In here\"]\n      E\n    end\n  end\n  one --> two\n  B --> E",
	"graph RL\n  subgraph S\n    direction TB\n    a-->b\n  end\n  c-->S\n  S-->|out|d",
	"graph BT\n  subgraph Outer\n    subgraph Inner\n      x\n    end\n    y-->x\n  end\n  z-->Inner",
	"flowchart TD\n  A[Hot]:::hot --> B[\"Cold `x`\"]:::cold\n  class B,C big\n  C --> A\n  classDef hot fill:#f96,stroke:#333,color:#000,font-weight:bold\n  classDef cold fill:rgb(10, 20,30),stroke:navy\n  classDef big font-weight:bold\n  click A \"https://example.com/a\"\n  click B href \"https://example.com/b\" \"tip\"\n  click C call go()",
	"flowchart TD\n  A@{ shape: cyl, label: \"Data base\" } --> B@{shape: diamond}\n  B --> C@{ label: \"open",
	"flowchart LR\n  A[\"<b>Bold</b><br/>and &lt;tag&gt; &#9829; &amp;\"] --> B[\"`**md** _it_ snake_case`\"]\n  B --> C['single']",
	"flowchart LR\n  A[a very long label that has to wrap over more than one line because it is so long that it cannot fit in only four of them, whatever we do] --> B[averyveryverylongword_with_places-to.break/in/the/middle_of_it]",
	"flowchart LR\n  A[日本語のラベル] --> B[한국어]\n  B -->|中文标签| C[emoji 🚀 here]",
	"flowchart LR\n  A --> \n  B C D\n  --> E\n  A -->|no end B\n  F[open --> G",
	"---\ntitle: A \"title\"\n---\nflowchart LR\n  A --> B", "---\ntitle: 'Quoted and a good deal wider than the art'\n---\n\ngraph LR\nA",
	"graph TD; A-->B; B-->C; %% comment\n  C-->D %% more; E\n  \"quoted; text\"",
	"stateDiagram-v2\n  [*] --> Idle\n  Idle --> Busy: start\n  Busy --> Idle: done\n  Busy --> [*]",
	"stateDiagram-v2\n  direction LR\n  state \"A long name\" as L\n  state fork <<choice>>\n  L --> fork\n  fork --> A : one\n  fork --> B : two\n  A : does this\n  A : and that\n  note right of A : hi\n  note left of B\n    more\n  end note",
	"stateDiagram-v2\n  [*] --> First\n  state First {\n    [*] --> second\n    second --> [*]\n    --\n    [*] --> third\n  }\n  First --> Last\n  state \"Quoted one\" as Q {\n    x\n  }\n  state bad name {\n    y\n  }",
	"stateDiagram\n  A --> B --> C : x --> y\n  A:::hot --> D\n  classDef hot fill:red\n  A -->\n  --> B",
	"classDiagram\n  class Animal {\n    +String name\n    +int age\n    +eat(food) bool\n    <<abstract>>\n  }\n  Animal <|-- Duck : is a\n  Animal \"1\" *-- \"0..*\" Leg : has\n  Duck ..|> Flying\n  Duck o-- Pond\n  <<interface>> Flying\n  Duck : +quack()\n  link Duck \"https://example.com/duck\"",
	"classDiagram\n  direction RL\n  class Box~T~[\"A box of T\"]:::hot\n  Box~T~ --> List~int~\n  A --> B\n  A -- C\n  A .. D\n  cssClass \"A,B\" hot\n  classDef hot fill:#0f0\n  class bad name {\n    x\n  }\n  A \"many\" --> \"1\" E",
	"classDiagram\n  class Full {\n" + some(12, (i) => `    +field${i}\n    +method${i}()\n`).join("") + "  }",
	"erDiagram\n  CUSTOMER ||--o{ ORDER : places\n  ORDER ||--|{ LINE-ITEM : contains\n  CUSTOMER }|..|{ ADDRESS : uses\n  CUSTOMER {\n    string name PK \"the name\"\n    string email\n  }",
	"erDiagram\n  p[Person] ||--o| a[\"An account\"] : \"has one\"\n  \"Quoted thing\" {\n    int id\n  }\n  A B C\n  q[open ||--|| r",
	"sequenceDiagram\n  participant A as Alice\n  actor B\n  A->>B: Hello Bob\n  B-->>A: Hi\n  A-xB: lost\n  B--)A: async\n  A->>A: think\n  Note over A,B: together\n  Note left of A: left\n  Note right of B: right",
	"sequenceDiagram\n  autonumber\n  A->>+B: ask\n  B->>+C: ask more\n  C-->>-B: answer\n  B-->>-A: done\n  loop Every day\n    A->>B\n  end\n  alt one\n    A->>C: x\n  else two\n    C->>A: y\n  end\n  rect rgb(0,0,0)\n    A->B: in\n  end\n  activate A\n  A-->D: z\n  deactivate A",
	"sequenceDiagram\n  nothing here\n  A->>\n  Note over: x\n  participant\n  pre-x->>B: hi",
	"pie showData title Pets\n  \"Dogs\" : 386\n  \"Cats\" : 85.9\n  \"Rats\" : 15",
	"pie\n  title Numbers\n  \"a\" : .5\n  \"b\" : 5.\n  \"c\" : 1e2\n  \"d\" : 0x10\n  \"e\" :\n  \"f\" : -1\n  \"g\" : x\n  h : 2\n  : 3",
	"pie showData\n \"a\" : 0\n \"b\" : 0", "pie showData\n \"a\" : 1e21\n \"b\" : 1e-7\n \"c\" : 123456789.125",
	"mindmap\n  root((Root topic))\n    One\n      ::icon(fa fa-book)\n      Leaf [square]\n      id(round)\n    Two\n      {{hex}}\n        ))bang((\n    (-cloud-)\n  Second root",
	"mindmap\n  a %% comment\n\n    b\n   c\n      d\n  ()\n\te",
	"timeline\n  title History of Social Media\n  section First\n    2002 : LinkedIn\n    2004 : Facebook : Google\n         : Orkut\n  2005\n  section Second\n    : bad\n    2006 : Twitter :",
	"gitGraph\n  commit\n  commit id: \"Two\" tag: \"v1\"\n  branch develop\n  commit\n  checkout main\n  commit\n  merge develop tag: \"v2\"\n  commit type: HIGHLIGHT",
	"gitGraph:\n  commit id: \"a\"\n  branch b1\n  branch b2\n  commit\n  checkout b1\n  commit\n  checkout main\n  merge b2\n  merge b1 id: \"M\"\n  cherry-pick id: \"a\"\n  cherry-pick\n  merge main\n  checkout none\n  branch b1\n  what",
	"gitGraph\n  commit id: \"\" tag: \"\"\n  branch \"with space\"\n  commit ID : \"x\" Tag:\"y\"\n  switch main\n  merge \"with space\" id: \"z\"",
	"graph TD\n" + some(140, (i) => `  n${i} --> n${i + 1}`).join("\n"),
	"graph LR\n" + some(40, (i) => `  a --> b${i}`).join("\n"),
	"graph TD\n" + some(8, (i) => `subgraph s${i}`).join("\n") + "\n  a",
	"graph TD\n" + some(26, (i) => `subgraph s${i}\n  a${i}\nend`).join("\n"),
	"sequenceDiagram\n" + some(130, (i) => `  participant p${i}`).join("\n"),
	"timeline\n" + some(70, (i) => `  ${i} : ${some(8, () => "e").join(" : ")}`).join("\n"),
];

const WORDS = [
	"a", "B", "Start", "the end", "some longer text here", "x_y", "foo-bar", "path/to/file.ts", "日本語", "é", "naïve café",
	"🚀", "l'été", "1", "42%", "a very long label that will have to be wrapped or cut", "supercalifragilisticexpialidocious_word",
	"&lt;b&gt;", "<i>x</i>", "a<br>b", "`code`", "**bold**", "&#35;", "(p)", "", " ", "a:b", "a,b", "Łódź", "конец",
];
const IDS = ["A", "B", "C", "D", "E", "F", "G", "H", "node1", "node-2", "n_3", "é", "x", "o", "start", "日本"];
const word = () => pick(WORDS);
const ids = () => IDS.slice(0, 2 + below(IDS.length - 2));
const quotedWord = () => (random() < 0.5 ? `"${word()}"` : word());
const SHAPES = [["[", "]"], ["(", ")"], ["{", "}"], ["([", "])"], ["[[", "]]"], ["[(", ")]"], ["((", "))"], ["{{", "}}"], [">", "]"]];
const LINKS = ["-->", "---", "-.->", "==>", "--o", "--x", "<-->", "<--", "o--o", "x--x", "-.-", "===", "---->", "~~~"];

function node(known) {
	const shape = pick(SHAPES);
	return pick(known) + maybe(0.3, `${shape[0]}${quotedWord()}${shape[1]}`) + maybe(0.08, `:::${pick(["hot", "cold"])}`);
}
function link() {
	if (random() < 0.15) return pick([`-- ${word()} -->`, `-. ${word()} .->`, `== ${word()} ==>`, `-- ${word()} ---`]);
	return pick(LINKS) + maybe(0.25, `|${quotedWord()}|`);
}
const STYLES = [
	"  classDef hot fill:#f96,stroke:#333,color:#000", "  classDef cold,hot fill:teal,font-weight:bold", "  classDef cold stroke:rgba(1,2,300,0.5)",
	"  class A,B cold", "  classDef hot color:#12345,font-weight:normal", "  click A \"https://example.com\"",
];
function flowchart() {
	const known = ids();
	const lines = [`${pick(["graph", "flowchart"])} ${pick(["TD", "TB", "LR", "RL", "BT", ""])}`];
	let open = 0;
	for (let i = 2 + below(12); i > 0; i--) {
		const kind = random();
		if (kind < 0.08) { lines.push(`  subgraph ${pick([word(), `s${i}[${quotedWord()}]`, pick(known)])}`); open++; }
		else if (kind < 0.15 && open > 0) { lines.push("  end"); open--; }
		else if (kind < 0.25) lines.push(pick(STYLES));
		else {
			let line = `  ${node(known)}`;
			for (let k = pick([0, 1, 1, 1, 2, 3]); k > 0; k--) line += ` ${maybe(0.1, `& ${node(known)} `)}${link()} ${node(known)}`;
			lines.push(line);
		}
	}
	for (; open > 0; open--) lines.push("  end");
	return lines.join("\n");
}
function states() {
	const known = [...ids(), "[*]"];
	const lines = [pick(["stateDiagram", "stateDiagram-v2"]), ...maybe(0.3, `  direction ${pick(["LR", "RL", "BT", "TB"])}`).split("\n").filter(Boolean)];
	let open = 0;
	for (let i = 2 + below(12); i > 0; i--) {
		const kind = random();
		if (kind < 0.1) { lines.push(`  state ${pick([pick(known), `"${word()}" as ${pick(known)}`])} {`); open++; }
		else if (kind < 0.18 && open > 0) { lines.push("  }"); open--; }
		else if (kind < 0.24) lines.push("  --");
		else if (kind < 0.32) lines.push(`  ${pick(known)} : ${word()}`);
		else if (kind < 0.4) lines.push(`  state ${pick([`"${word()}" as ${pick(known)}`, `${pick(known)} <<choice>>`, `${pick(known)} <<fork>>`])}`);
		else if (kind < 0.45) lines.push(pick(STYLES));
		else lines.push(`  ${pick(known)}${maybe(0.05, ":::hot")} --> ${pick(known)}${maybe(0.1, ` --> ${pick(known)}`)}${maybe(0.3, ` : ${word()}`)}`);
	}
	return lines.join("\n");
}
function classes() {
	const known = [...ids(), "Box~T~"];
	const lines = [pick(["classDiagram", "classDiagram-v2"]), ...maybe(0.3, `  direction ${pick(["LR", "RL", "BT"])}`).split("\n").filter(Boolean)];
	const member = () => pick(["+String name", "-run(x) int", "List~int~ all", "<<enum>>", word() || "x"]);
	for (let i = 2 + below(10); i > 0; i--) {
		const kind = random();
		if (kind < 0.2) lines.push(`  class ${pick(known)}${maybe(0.3, `["${word()}"]`)} {`, ...some(below(5), () => `    ${member()}`), "  }");
		else if (kind < 0.3) lines.push(`  ${pick(known)} : ${member()}`);
		else if (kind < 0.35) lines.push(`  <<${word()}>> ${pick(known)}`);
		else if (kind < 0.42) lines.push(pick([...STYLES, "  cssClass \"A,C\" hot", "  link B \"https://example.com/b\""]));
		else {
			const sign = pick(["<|--", "--|>", "*--", "--*", "o--", "--o", "<--", "-->", "--", "..", "<|..", "..|>", "..>", "<.."]);
			lines.push(`  ${pick(known)} ${maybe(0.25, `"${pick(["1", "0..*", "many"])}" `)}${sign} ${maybe(0.25, `"${pick(["1", "*", "1..n"])}" `)}${pick(known)}${maybe(0.4, ` : ${word()}`)}`);
		}
	}
	return lines.join("\n");
}
function entities() {
	const known = [...ids(), "LINE-ITEM", "\"Two words\"", "p[Person]", "q[\"A thing\"]"];
	const lines = ["erDiagram"];
	for (let i = 2 + below(8); i > 0; i--) {
		if (random() < 0.25) lines.push(`  ${pick(known)} {`, ...some(below(4), () => `    ${pick(["string name PK", "int id \"the id\"", "x", word() || "y"])}`), "  }");
		else lines.push(`  ${pick(known)} ${pick(["||", "|o", "}o", "}|"])}${pick(["--", ".."])}${pick(["||", "o|", "o{", "|{"])} ${pick(known)}${maybe(0.8, ` : ${quotedWord()}`)}`);
	}
	return lines.join("\n");
}
function sequence() {
	const known = ids();
	const lines = ["sequenceDiagram", ...maybe(0.2, "  autonumber").split("\n").filter(Boolean)];
	for (let i = 2 + below(14); i > 0; i--) {
		const kind = random();
		if (kind < 0.1) lines.push(`  ${pick(["participant", "actor"])} ${pick(known)}${maybe(0.6, ` as ${word()}`)}`);
		else if (kind < 0.22) lines.push(`  Note ${pick([`over ${pick(known)}`, `over ${pick(known)},${pick(known)}`, `left of ${pick(known)}`, `right of ${pick(known)}`])}: ${word()}`);
		else if (kind < 0.36) lines.push(`  ${pick(["loop", "alt", "else", "opt", "par", "and", "end", "end", "rect", "box"])} ${word()}`);
		else if (kind < 0.42) lines.push(`  ${pick(["activate", "deactivate"])} ${pick(known)}`);
		else lines.push(`  ${pick(known)}${pick(["->>", "-->>", "->", "-->", "-x", "--x", "-)", "--)"])}${maybe(0.2, pick(["+", "-"]))}${pick(known)}${maybe(0.85, `: ${word()}`)}`);
	}
	return lines.join("\n");
}
const pie = () => [`pie${maybe(0.5, " showData")}${maybe(0.3, ` title ${word()}`)}`, ...some(1 + below(6), () => `  "${word()}" : ${pick(["1", "2.5", "40", "0", "0.001", "1e3", "x", ""])}`)].join("\n");
function mindmap() {
	let depth = 1;
	return ["mindmap", ...some(1 + below(14), () => {
		depth = Math.max(1, depth + 1 - below(3));
		const shape = pick([...SHAPES, ["", ""], ["", ""], ["))", "(("], ["(-", "-)"]]);
		return `${"  ".repeat(depth)}${maybe(0.2, "id")}${shape[0]}${word()}${shape[1]}`;
	})].join("\n");
}
const timeline = () => ["timeline", ...maybe(0.5, `  title ${word()}`).split("\n").filter(Boolean), ...some(1 + below(8), () =>
	pick([`  section ${word()}`, `  ${word()}`, `  ${word()} : ${word()}`, `  ${word()} : ${word()} : ${word()}`, `    : ${word()}`]))].join("\n");
function history() {
	const names = ["main", "dev", "fix", "\"two words\""];
	return ["gitGraph", "  commit", ...some(1 + below(16), () => pick([
		"  commit", `  commit id: "${word()}"`, `  commit tag: "${word()}"`, `  branch ${pick(names)}`, `  branch ${pick(names)}`,
		`  checkout ${pick(names)}`, `  checkout ${pick(names)}`, `  merge ${pick(names)}`, `  merge ${pick(names)} tag: "${word()}"`, "  cherry-pick id: \"x\"",
	]))].join("\n");
}
const KINDS = [flowchart, flowchart, flowchart, states, classes, entities, sequence, pie, mindmap, timeline, history];

/** Takes out, doubles or puts in a few characters. */
function damaged(source) {
	const chars = [...source];
	for (let i = 1 + below(4); i > 0; i--) {
		const at = below(chars.length);
		const how = below(4);
		if (how === 0) chars.splice(at, 1 + below(4));
		else if (how === 1) chars.splice(at, 0, chars[below(chars.length)] ?? "x");
		else if (how === 2) chars.splice(at, 0, pick(["\"", "[", "]", "(", ")", "{", "}", "-", ">", ":", ":::", ";", "%%", "|", "&", "\n", "\t", "\u0007", "\u00a0", "&#27;", "--", "<<", "~"]));
		else chars.length = Math.max(1, at);
	}
	return chars.join("");
}

const sources = [...WRITTEN];
for (let i = 0; i < COUNT; i++) {
	const source = random() < 0.1 ? pick(WRITTEN.slice(0, -6)) : pick(KINDS)();
	sources.push(random() < 0.3 ? damaged(source) : source);
}

const theme = { border: "B", text: "T", edge: "E", edgeLabel: "L", title: "H" };
/** As pi's transformer does: only labels are links. */
const painted = (art) => toAnsi({ ...art, styled: art.styled.map((row) => row.map(({ href, ...span }) => (span.role === "text" && href !== undefined ? { ...span, href } : span))) }, theme);
const lines = [...new Set(sources)].map((source) => {
	const art = render(source);
	return JSON.stringify(art === null ? [source, null] : [source, art.width, art.warnings, painted(art)]);
});
const folder = process.argv[5] ? pathToFileURL(`${process.argv[5]}/`) : new URL("../test_data/", import.meta.url);
writeFileSync(new URL("lovely_mermaid.jsonl", folder), `${lines.join("\n")}\n`);

const FLOW = "flowchart LR\n  A[Start] --> B[Done]";
const WRONG = "flowchart LR\n  A --> B\n  broken !\n  other ?";
const MESSAGES = [
	"Before\n\n```mermaid\n" + FLOW + "\n```\nAfter", "```mermaid\n" + FLOW, "```mermaid\n" + FLOW + "\n``", "```mermaid\n" + FLOW + "\n  B -",
	"```mermaid", "```mermaid\n", "```mermaid\nflowchart LR\n", "```merm", "text with mermaid in it", "```ts\nconst mermaid = 1\n```",
	"```MERMAID  theme=dark\n" + FLOW + "\n```", "~~~~ mermaid\n" + FLOW + "\n~~~\n~~~~\nmore", "```mermaids\n" + FLOW + "\n```", "``` {mermaid}\n" + FLOW + "\n```",
	"- item\n  ```mermaid\n  " + FLOW + "\n  ```\n\n> ```mermaid\n> graph LR\n> A-->B\n> ```\n\n```mermaid\n" + FLOW + "\n```",
	"   ```mermaid\n   graph LR\n   A-->B\n   ```", "    ```mermaid\n    graph LR\n    A-->B\n    ```", "para\n```mermaid\ngraph LR\nA-->B\n```\n# Head",
	"```mermaid\n" + WRONG + "\n```", "```mermaid\n" + WRONG + "\n```\nFollowing text", "```mermaid\ngantt\n  title Plan\n```", "```mermaid\n" + FLOW + "\n  C-->\n```",
	"```mermaid\nmindmap\n\ta\n\t\tb\n\t\t\tc\n```", "a\tb\n\n```mermaid\nmindmap\n\ta\n\t\tb\n\t\tc\n```\n\n```mermaid\nmindmap\n\tx\n        y\n```",
	"```mermaid\r\ngraph LR\r\n  A-->B\r\n```\r\nend", "```mermaid\nflowchart LR\n  A[\"a ` b\"] --> B[\"`` two ``\"]\n```", "$$\nx\n\n```mermaid\ngraph LR\nA-->B\n```\n$$",
	"```mermaid\n" + FLOW + "\n```\n```mermaid\n" + FLOW + "\n```", "[a]: x\n[a]: y\n\n```mermaid\n" + FLOW + "\n```\n\n[a] and **bold**",
	"```mermaid\ngraph LR\n  A[Hot]:::hot --> B\n  classDef hot fill:#f96,stroke:#333,color:#000,font-weight:bold\n  click A \"https://example.com/a\"\n```",
	"---\n\n```mermaid\n---\ntitle: T\n---\ngraph TD\nA\n```", "```mermaid\n" + FLOW + "\n```  \n\n\n\nlast", "```mermaid\n" + FLOW + "\n```js",
];
const FILLERS = ["Some text.", "# Title", "- a\n- b", "> quote", "```js\nlet a = `x`;\n```", "| a | b |\n|---|---|\n| 1 | 2 |", "1. one\n\n   two", "<b>x</b>", "***", "a  \nb"];
for (const source of sources.slice(7)) {
	if (source.length > 1500 || random() > 0.5) continue;
	const block = "```mermaid\n" + source + maybe(0.8, "\n```");
	MESSAGES.push(maybe(0.5, pick(FILLERS) + pick(["\n", "\n\n"])) + block + maybe(0.5, pick(["\n", "\n\n"]) + pick(FILLERS)));
}
const color = (code) => (text) => `\x1b[${code}m${text}\x1b[39m`;
/** As chalk does for pi: the style ends before a line break, and goes on after it and after the same style inside. */
const chalk = (open, close) => (text) => text && `\x1b[${open}m${text.replaceAll(`\x1b[${close}m`, `\x1b[${close}m\x1b[${open}m`).replaceAll("\n", `\x1b[${close}m\n\x1b[${open}m`)}\x1b[${close}m`;
const look = {
	heading: color("31"), link: color("32"), linkUrl: color("33"), code: color("34"), codeBlock: color("35"), codeBlockBorder: color("36"),
	quote: color("91"), quoteBorder: color("92"), hr: color("93"), listBullet: color("94"),
	bold: chalk(1, 22), italic: chalk(3, 23), strikethrough: chalk(9, 29), underline: chalk(4, 24),
};
const codes = { borderMuted: 90, text: 37, accent: 36, warning: 33 };
const piTheme = { fg: (name, text) => color(codes[name])(text), getFgAnsi: (name) => `\x1b[${codes[name]}m` };
const shown = MESSAGES.flatMap((text, at) => some(at < 33 ? 4 : 1, (i) => {
	const how = { cols: pick([20, 60, 100, 200]), ...(i % 2 === 1 || (i === 0 && at >= 33 && random() < 0.5) ? { streaming: 1 } : {}), ...(random() < 0.5 ? { links: 1 } : {}) };
	setCapabilities({ images: null, trueColor: true, hyperlinks: how.links === 1 });
	const transformer = createMermaidMarkdownTransformer({ getMode: () => "streaming", theme: piTheme });
	const transform = (markdown, availableWidth) => transformer(markdown, { availableWidth, isStreaming: how.streaming === 1, messageType: "assistant" });
	return JSON.stringify([text, how, new Markdown(text, 1, 0, look, undefined, { transform }).render(how.cols)]);
}));
writeFileSync(new URL("pi_messages.jsonl", folder), `${shown.join("\n")}\n`);
