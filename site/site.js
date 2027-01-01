// The toys on Serum's site. No build step and no libraries.
{
const $ = id => document.getElementById(id);
const REPO = "https://github.com/sourceblender/serum";
const RAW = "https://raw.githubusercontent.com/sourceblender/serum/main/docs/parity/";
const still = matchMedia("(prefers-reduced-motion: reduce)");

// ---- pixels: the same ramps, light and dither as parity/tube.py ----

const ramp = (...colors) => colors.map(c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16)));
const AMBER = ramp("#3a2708", "#8a5f17", "#e9b44c", "#fff0bd");
const RED = ramp("#3a0710", "#8a1224", "#dc1f3a", "#ff9aa6");
const GLASS = ramp("#121212", "#1e1e1e", "#3a3a3a", "#8a8a8a");
const STEEL = ramp("#1a1a1a", "#3a3a3a", "#6a6a6a", "#c8c8c8");
const CREAM = [255, 240, 189];
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];

const shade = (colors, light, x, y) => {
  const level = Math.max(0, Math.min(light, .999)) * (colors.length - 1);
  let step = Math.floor(level);
  if (level - step > (BAYER[y % 4 * 4 + x % 4] + .5) / 16) step++;
  return colors[step];
};
const round = a => .15 + .55 * Math.sqrt(Math.max(0, 1 - a * a)) * (.85 - .35 * a) + .5 * Math.exp(-((a + .5) ** 2) / .015);
const dot = (image, x, y, [r, g, b]) => {
  const at = (y * image.width + x) * 4;
  image.data[at] = r; image.data[at + 1] = g; image.data[at + 2] = b; image.data[at + 3] = 255;
};

// ---- the tube: every group of pixels is one row of docs/parity ----

const PAGES = ["models", "cli", "tui", "work"];
const ROW = /^\| ([MCTW]\d+) \| (todo|matched|different) \| ((?:\\\||[^|])*) \| ([^|]*) \|/;
const WORD = { matched: "matched", different: "different on purpose", todo: "to go" };
const tube = $("tube"), pen = tube.getContext("2d");
let rows = [], picked = -1, fill = 1, cols = 0, lines = 30, cells = [], owner = new Int32Array();

const parse = (text, page) => text.split("\n").flatMap(line => {
  const row = ROW.exec(line);
  return row ? [{ id: row[1], state: row[2], text: row[3].replaceAll("\\|", "|").replaceAll("`", ""), told: row[4].trim() !== "-", page }] : [];
});

function measure() {
  const width = tube.clientWidth;
  const pixel = width < 700 ? 3 : width < 1000 ? 4 : 6;
  cols = Math.floor(width / pixel);
  lines = pixel === 3 ? 40 : 30;
  tube.width = cols; tube.height = lines;
  cells = [];
  const middle = lines / 2, cap = Math.round(lines * .5), inside = cols - cap;
  for (let x = 0; x < inside; x++) for (let y = 0; y < lines; y++) {
    let r = middle - 3;
    if (x < r) r = Math.sqrt(r * r - (r - x - .5) ** 2);
    const across = (y + .5 - middle) / r;
    if (Math.abs(across) <= 1) cells.push({ x, y, across });
  }
  owner = new Int32Array(cols * lines).fill(-1);
  if (rows.length) cells.forEach((c, i) => owner[c.y * cols + c.x] = Math.floor(i / cells.length * rows.length));
}

function drawTube() {
  const image = pen.createImageData(cols, lines), middle = lines / 2, cap = Math.round(lines * .5);
  const shown = rows.length * fill;
  for (const { x, y, across } of cells) {
    const at = owner[y * cols + x], state = at < shown ? rows[at]?.state : "todo";
    const colors = state === "matched" ? AMBER : state === "different" ? RED : GLASS;
    let light = round(across);
    if (colors === GLASS) light = Math.abs(across) < .9 ? light * .6 : .7;
    dot(image, x, y, at >= 0 && at === picked ? CREAM : shade(colors, light, x, y));
  }
  for (let x = cols - cap; x < cols; x++) for (let y = 0; y < lines; y++)
    dot(image, x, y, shade(AMBER, round((y + .5 - middle) / middle) * (y % 4 ? 1 : .6), x, y));
  pen.putImageData(image, 0, 0);
  if (picked < 0) return;
  // A frame around the picked speck, because one speck is small.
  const own = cells.filter(c => owner[c.y * cols + c.x] === picked);
  const xs = own.map(c => c.x), ys = own.map(c => c.y);
  const l = Math.min(...xs) - 2, t = Math.min(...ys) - 2;
  pen.strokeStyle = "#fff0bd"; pen.lineWidth = 1;
  pen.strokeRect(l + .5, t + .5, Math.max(...xs) - l + 2, Math.max(...ys) - t + 2);
}

function pick(at) {
  if (at < 0 || at >= rows.length || at === picked) return;
  picked = at;
  const row = rows[at];
  $("slip-tag").textContent = `${row.id}, ${WORD[row.state]}`;
  $("slip-text").textContent = row.text;
  const link = document.createElement("a");
  link.href = `${REPO}/blob/main/docs/parity/${row.page}.md`;
  link.textContent = row.state === "todo" ? "nobody's matched this yet. it could be you" : "see the row, and how we know";
  $("slip-more").replaceChildren(link);
  drawTube();
}

const poke = e => {
  const box = tube.getBoundingClientRect();
  const x = Math.floor((e.clientX - box.left) / box.width * cols), y = Math.floor((e.clientY - box.top) / box.height * lines);
  if (x >= 0 && y >= 0 && x < cols && y < lines) pick(owner[y * cols + x]);
};
tube.addEventListener("pointermove", poke);
tube.addEventListener("pointerdown", poke);
tube.addEventListener("keydown", e => {
  const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
  if (!step || !rows.length) return;
  e.preventDefault();
  pick(Math.max(0, Math.min(rows.length - 1, picked + step)));
});
$("picks").addEventListener("click", e => {
  const state = e.target.dataset.state;
  if (!state) return;
  const choices = rows.flatMap((row, i) => row.state === state && i !== picked ? [i] : []);
  if (choices.length) pick(choices[Math.floor(Math.random() * choices.length)]);
});

const get = async url => {
  const answer = await fetch(url);
  if (!answer.ok) throw new Error(`${answer.status} ${url}`);
  return answer.text();
};
async function readRows() {
  // A preview that can't reach GitHub may carry its own copy of the four pages in rows/.
  for (const [base, ending, note] of [[RAW, ".md", "counted just now, from the checklist on main."], ["rows/", ".txt", "counted when this preview was made. the real site counts on every visit."]]) {
    try {
      const pages = await Promise.all(PAGES.map(async page => parse(await get(base + page + ending), page)));
      if (pages.every(page => page.length)) return { note, found: pages.flat() };
    } catch { /* try the next place */ }
  }
}

async function fillTube() {
  const read = await readRows();
  if (!read) {
    $("counted").textContent = "couldn't reach the checklist just now, so the tube is showing you empty glass.";
    return;
  }
  const order = { matched: 0, different: 1, todo: 2 };
  rows = read.found.sort((a, b) => order[a.state] - order[b.state]);
  const count = state => rows.filter(row => row.state === state).length;
  $("tube-title").textContent = `serum matches ${count("matched").toLocaleString("en")} of ${rows.length.toLocaleString("en")} things Pi can do.`;
  $("counted").textContent = read.note;
  for (const state in WORD) $(`pick-${state}`).textContent = `${count(state).toLocaleString("en")} ${WORD[state]}`;
  $("picks").hidden = false;
  donate();
  measure();
  const full = rows.length - count("todo"), began = performance.now();
  if (still.matches) return drawTube();
  const pour = now => {
    const t = Math.min(1, (now - began) / 1400);
    fill = t === 1 ? 1 : full / rows.length * (1 - (1 - t) ** 3);
    drawTube();
    if (t < 1) requestAnimationFrame(pour);
  };
  requestAnimationFrame(pour);
}
const tubeSize = new ResizeObserver(() => { if (tube.clientWidth) { measure(); drawTube(); } });
tubeSize.observe(tube);
fillTube();

// ---- the centrifuge ----

const rotor = $("rotor"), rotorPen = rotor.getContext("2d");
const SIZE = 124, MID = SIZE / 2, TOP = 4000;
let lost = false, rattle = 0;
let angle = .2, speed = 0, settled = 0, holding = false, ticking = false, last = 0, extra = 0, said = "";
const grain = Array.from({ length: SIZE * SIZE }, (_, i) => Math.abs(Math.sin(i * 12.9898) * 43758.5453) % 1);

function drawRotor() {
  const image = rotorPen.createImageData(SIZE, SIZE);
  const smear = still.matches ? 0 : speed * .35;
  for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) {
    const dx = x + .5 - MID, dy = y + .5 - MID, d = Math.hypot(dx, dy);
    if (d > 61) continue;
    const lit = (-dx - dy) / (d + .01) / 1.42;
    if (d > 54) { dot(image, x, y, shade(STEEL, .5 + .4 * lit, x, y)); continue; }
    if (d > 52) { dot(image, x, y, [9, 9, 9]); continue; }
    if (d < 12) { dot(image, x, y, d < 3 ? [9, 9, 9] : shade(STEEL, .8 - .035 * d + .1 * lit, x, y)); continue; }
    let color = shade(GLASS, .3 + .1 * Math.sin(d * .9) + .15 * lit, x, y);
    // Which of the eight tubes is here? Speed smears the answer.
    const turn = Math.PI / 4, a = Math.atan2(dy, dx) - angle + (Math.random() - .5) * smear;
    const slot = Math.round(a / turn), off = a - slot * turn, along = d * Math.cos(off), side = d * Math.sin(off);
    if (along > 14 && along < 49 && !(lost && slot % 8 === 0)) {
      let r = along < 20 ? 7 : 5.8;
      if (along > 43) r = Math.sqrt(Math.max(0, r * r - (along - 43) ** 2));
      if (Math.abs(side) < r) {
        const light = round(side / r), split = (along - 20) / 29;
        // Unsettled, it's all red. The amber gathers at the inner end.
        const amber = split < .56 && settled > .12 + .8 * (.45 * split / .56 + .55 * grain[y * SIZE + x]);
        color = along < 20 ? shade(STEEL, light, x, y) : shade(amber ? AMBER : RED, light, x, y);
      }
    }
    dot(image, x, y, color);
  }
  rotorPen.putImageData(image, 0, 0);
}

function tellRotor() {
  const says = lost ? "one of them got out. seven is plenty."
    : settled >= 1
    ? extra > 5.5 ? "that's more rpm than it says on the label."
      : extra > 2.5 ? "it's done. you're just playing now."
      : "clear. the amber part is the name. the red part is Blood, and we kept that too."
    : holding ? settled > .5 ? "there it goes. keep holding." : "spinning up."
    : settled > .05 ? "you let go too early. it's still cloudy."
    : "whole blood. eight tubes. nobody's watching.";
  if (says !== said) $("spin-says").textContent = said = says;
  $("rpm").textContent = `${(Math.round(speed * (TOP + Math.max(0, extra - 2.5) * 900) / 10) * 10).toLocaleString("en")} rpm`;
}

function tick(now) {
  const dt = Math.min(.05, (now - last) / 1000);
  last = now;
  speed = Math.max(0, Math.min(1, speed + (holding ? dt / 1.6 : -dt / 2.2)));
  settled = Math.min(1, settled + Math.max(0, speed - .3) * dt * .5);
  if (settled >= 1 && holding) extra += dt;
  if (extra > 8.5 && !lost) escape();
  if (!still.matches) {
    angle += speed * 16 * dt;
    rattle = lost ? speed * 5 : Math.max(0, extra - 4) * speed;
    rotor.style.transform = rattle ? `translate(${(Math.random() - .5) * rattle * 2}px,${(Math.random() - .5) * rattle * 2}px)` : "";
  }
  drawRotor(); tellRotor();
  ticking = holding || speed > 0;
  if (ticking) requestAnimationFrame(tick);
}
const spin = on => {
  holding = on;
  if (on) extra = settled >= 1 ? extra : 0;
  if (!ticking) { ticking = true; last = performance.now(); requestAnimationFrame(tick); }
};
const hold = $("hold");
hold.addEventListener("pointerdown", e => { hold.setPointerCapture(e.pointerId); spin(true); });
for (const end of ["pointerup", "pointercancel", "lostpointercapture", "blur"]) hold.addEventListener(end, () => holding && spin(false));
hold.addEventListener("contextmenu", e => e.preventDefault());
hold.addEventListener("keydown", e => { if ((e.key === " " || e.key === "Enter") && !e.repeat) { e.preventDefault(); spin(true); } });
hold.addEventListener("keyup", () => holding && spin(false));
// Screen readers press buttons without a pointer or a key. Give them the whole ride.
hold.addEventListener("click", e => { if (e.detail === 0 && !holding) { spin(true); setTimeout(() => spin(false), 5000); } });
$("shake").addEventListener("click", () => { settled = extra = 0; said = ""; drawRotor(); tellRotor(); });
drawRotor();

// Hold it far too long and a tube leaves. It turns up at the bottom of the page.
function drawStray(canvas) {
  const pen = canvas.getContext("2d"), image = pen.createImageData(16, 42);
  for (let y = 0; y < 42; y++) for (let x = 0; x < 16; x++) {
    let r = y < 7 ? 8 : 6.5;
    if (y > 35) r = Math.sqrt(Math.max(0, r * r - (y + .5 - 35.5) ** 2));
    const a = (x + .5 - 8) / r;
    if (Math.abs(a) <= 1) dot(image, x, y, shade(y < 7 ? STEEL : y < 25 ? AMBER : RED, round(a), x, y));
  }
  pen.putImageData(image, 0, 0);
}
function escape() {
  lost = true;
  $("found").hidden = false;
  drawStray($("stray"));
  if (still.matches) return;
  const loose = document.createElement("canvas");
  loose.width = 16; loose.height = 42; loose.className = "flying"; loose.setAttribute("aria-hidden", "true");
  drawStray(loose);
  document.body.append(loose);
  const from = rotor.getBoundingClientRect(), x = from.left + from.width / 2, y = from.top + from.height / 2;
  const at = (dx, dy, turn) => `translate(${x + dx * innerWidth}px,${y + dy * innerHeight}px) rotate(${turn}deg)`;
  loose.animate([
    { transform: at(0, 0, 0), easing: "cubic-bezier(.2,.6,.6,1)" },
    { transform: at(.22, -.45, 620), easing: "cubic-bezier(.5,0,.9,.5)" },
    { transform: at(.5, 1.2, 1500) },
  ], { duration: 1900 }).finished.finally(() => loose.remove());
}
$("found").addEventListener("click", () => {
  lost = false; settled = extra = 0;
  $("found").hidden = true;
  drawRotor();
  tellRotor();
  $("spin-says").textContent = "eight tubes. we won't mention it.";
  rotor.scrollIntoView({ block: "center", behavior: still.matches ? "auto" : "smooth" });
  hold.focus({ preventScroll: true });
});

// ---- the first words, from parity/demo/2026-12-31-poem/poem-run.jsonl ----

const THINK = ["The", " user wants exactly two lines.", " Line one: a haiku", " about terminals. Line", " two: the word DONE.", "\n\nHaiku:", " 5-7-5", " syllables", ". About", " terminals (", "command", " line", " /", " shell", " terminals", ").", "\n\nLet", " me craft", ":\n\n", "\"Caret", " bl", "inks in", " dark", "\" (5:", " Car", "-et", " bl", "inks in dark", " =", " Car", "-et", "(", "2) blinks(1", ") in(1) dark", "(1) = 5", ") ✓\n\"a", " prompt", " waits", ", patient", " as", " snow", "\" —", " a(1) prompt(", "1) waits(1) pa", "-t", "ient(2) as(", "1) snow(1)", " = 7 ✓\n\"", "green", " glyphs", " fall", " like leaves", "\" — green(1)", " glyphs(1) fall(", "1) like(1)", " leaves(1) = ", "5 ✓\n\nGood", ". Then DONE", ".\n\nTwo", " lines exactly", "."];
const SAY = ["Caret blinks", " in dark —", "\na prompt waits, patient as", " snow;\ngreen glyphs fall", " like leaves.", "\nDONE"];
const screen = $("screen"), play = $("play");
const wait = ms => new Promise(done => setTimeout(done, ms));
let showing = 0;
play.addEventListener("click", async () => {
  const mine = ++showing;
  const say = async (into, words, pause) => {
    into.classList.add("typing");
    for (const word of words) {
      if (mine !== showing) return;
      into.textContent += word;
      screen.scrollTop = screen.scrollHeight;
      await wait(pause);
    }
    into.classList.remove("typing");
  };
  $("think").textContent = $("say").textContent = "";
  $("say").classList.remove("typing");
  play.textContent = "start over";
  await say($("think"), THINK, still.matches ? 0 : 70);
  if (mine === showing) await wait(still.matches ? 0 : 900);
  if (mine === showing) await say($("say"), SAY, still.matches ? 0 : 380);
  if (mine === showing) play.textContent = "play it again";
});

// ---- the switches: the rules are in docs/USING.md ----

const TOOLS = [
  ["read", "reads text files and images", true], ["bash", "runs a command", true],
  ["edit", "replaces exact text in a file", true], ["write", "creates a file, or overwrites it", true],
  ["grep", "searches inside files, needs ripgrep", false], ["find", "finds files by name, needs fd", false], ["ls", "lists a folder", false],
];
$("switches").insertAdjacentHTML("beforeend", TOOLS.map(([name, does, on]) =>
  `<label><input type="checkbox" role="switch" id="tool-${name}"${on ? " checked" : ""}><span>${name}</span><span>${does}</span></label>`).join(""));

function judge(on) {
  const has = name => on.includes(name), changes = has("edit") || has("write");
  if (!on.length) return "it can only talk. you've made a meeting.";
  if (on.length === TOOLS.length) return "everything. start in a folder you've committed.";
  if (on.length === 1 && has("bash")) return "just bash. which is, technically, everything.";
  if (has("bash") && !changes) return "you took away edit and write. bash can write files too. nice try.";
  if (has("bash")) return "it can run commands and change files, as you, with your permissions. watch it the first few times.";
  if (changes && !has("read") && !has("grep")) return "it can change files it has never read. we've all worked with someone like that.";
  if (changes) return "it can change your code and never run it. every fix is a guess.";
  if (has("read") || has("grep")) return "it can look and not touch. good for questions.";
  return "it can see file names and nothing else. it will have opinions anyway.";
}
function flip() {
  const on = TOOLS.map(t => t[0]).filter(name => $(`tool-${name}`).checked);
  const changes = TOOLS.flatMap(([name, , usual]) => $(`tool-${name}`).checked === usual ? [] : [(usual ? "-" : "+") + name]);
  const flag = !on.length ? " --no-tools" : !changes.length ? ""
    : ` --tools ${changes.join().length <= on.join().length ? changes.join() : on.join()}`;
  $("verdict").textContent = changes.length ? judge(on) : "the defaults. it can read, run, edit and write, as you, with your permissions.";
  $("cmd").textContent = `serum run${flag} "find the failing test and fix it"`;
}
$("switches").addEventListener("change", flip);
flip();

// ---- the flask: ideas come from the pile in docs/CUSTOMIZATIONS.md ----

const flask = $("flask"), flaskPen = flask.getContext("2d");
const ASIDE = {
  "Sub-agents": "it could have meetings without you.",
  "Plan mode": "it would have to say what it's about to do. out loud. first.",
  "Durable sessions": "it crashes. it gets up. it remembers what you said.",
  "Stronger sandbox": "a smaller room, with softer walls.",
};
let pile, drops = 0, stir = 0, boil = 0, stirred = 0, stirring = false;
let bubbles = Array.from({ length: 7 }, (_, i) => ({ x: 40 + i * 7, y: 72 + i * 11 % 26, r: 1 + i % 3 }));

function drawFlask() {
  const image = flaskPen.createImageData(124, 104), MIDDLE = 62, UP = 32;
  for (let y = UP + 4; y < 104; y++) {
    const v = y - UP;
    let wide = v < 26 ? 8 : 8 + (v - 26) * 1.12;
    if (v > 66) wide -= (v - 66) * 2;
    if (v < 8) wide = 11;
    for (let x = Math.floor(MIDDLE - wide); x < MIDDLE + wide; x++) {
      const a = (x + .5 - MIDDLE) / wide;
      if (x < 0 || x > 123 || Math.abs(a) > 1) continue;
      let color;
      if (v < 8) color = shade(GLASS, .95 - .2 * Math.abs(a), x, y);
      else if (v < 36) color = shade(GLASS, Math.abs(a) > 1 - 1.5 / wide ? .75 : round(a) * .55, x, y);
      else if (v === 36) color = AMBER[3];
      else {
        const swirl = Math.sin(x * .13 + stir + 2.2 * Math.sin(v * .17 - stir * .6));
        color = shade(swirl > 1.05 - drops * .3 ? RED : AMBER, round(a), x, y);
      }
      dot(image, x, y, color);
    }
  }
  for (const b of bubbles) for (let y = Math.floor(b.y - b.r); y <= b.y + b.r; y++) for (let x = Math.floor(b.x - b.r); x <= b.x + b.r; x++) {
    const d = Math.hypot(x - b.x, y - b.y);
    if (d <= b.r + .2 && x >= 0 && y >= 0 && x < 124 && y < 104 && (d > b.r - 1 || (x < b.x && y < b.y))) dot(image, x, y, CREAM);
  }
  flaskPen.putImageData(image, 0, 0);
}
function bubble(now) {
  const dt = Math.min(.05, (now - stirred) / 1000);
  stirred = now; boil = Math.max(0, boil - dt); stir += dt * Math.min(1, boil) * 2.5;
  if (boil > .4 && bubbles.length < 12 + drops * 10) bubbles.push({ x: 34 + Math.random() * 56, y: 98, r: 1 + Math.floor(Math.random() * 3.5) });
  for (const b of bubbles) {
    b.y -= dt * (16 + b.r * 7) * Math.min(1, boil + .15);
    if (b.y < 66 && b.y > 34) b.x += (62 + Math.sin(b.y) * 4 - b.x) * dt * 4; // Into the neck.
    else b.x += Math.sin(b.y * .3 + b.r) * dt * 9;
    const room = Math.max(3, b.y < 58 ? 8 : 8 + (b.y - 58) * 1.12) - b.r - 1; // Stay inside the glass.
    if (b.y > 32) b.x = Math.max(62 - room, Math.min(62 + room, b.x));
  }
  bubbles = bubbles.filter(b => b.y > -4);
  drawFlask();
  stirring = boil > 0;
  if (stirring) requestAnimationFrame(bubble);
}
async function readPile() {
  for (const url of [RAW + "../CUSTOMIZATIONS.md", "rows/weird.txt"]) try {
    const table = (await get(url)).split("## the pile")[1].split("\n## ")[0];
    const ideas = table.split("\n").filter(line => line.startsWith("| ")).slice(1)
      .map(line => line.split("|").slice(1, 4).map(cell => cell.trim().replaceAll("`", "")))
      .filter(([, why, cost]) => !/already|chosen direction/i.test(why + cost));
    if (ideas.length) return ideas;
  } catch { /* try the next place */ }
}
const line = (text, name) => Object.assign(document.createElement("p"), { textContent: text, className: name || "" });
$("drop").addEventListener("click", async () => {
  pile ??= await readPile();
  if (!pile) return $("brew").replaceChildren(line("the pile won't load right now. it's in the docs, being a pile."));
  if (drops >= pile.length) {
    drops = 0; $("drop").textContent = "add a drop";
    $("brew").replaceChildren(line("fresh flask. it's just serum again. for now.", "dim"));
  } else {
    const [idea, why, cost] = pile[drops++];
    const more = [line(idea.toLowerCase(), "idea"), line(ASIDE[idea] || why), line(`the catch: ${cost[0].toLowerCase()}${cost.slice(1)}.`, "dim")];
    if (drops === pile.length) {
      const last = line("that's the whole pile. "), link = document.createElement("a");
      link.href = `${REPO}/issues/new?template=feature_request.yml`;
      link.textContent = "got something weirder?";
      last.append(link); more.push(last);
      $("drop").textContent = "rinse the flask";
    } else $("drop").textContent = "another drop";
    $("brew").replaceChildren(...more);
  }
  if (still.matches) return drawFlask();
  boil = 2 + drops * .8;
  if (!stirring) { stirring = true; stirred = performance.now(); requestAnimationFrame(bubble); }
});
drawFlask();

// ---- the donor card: your letter is a checklist page, your sign is whether Pi documents it ----

const AREA = { M: "models", C: "the command line", T: "the terminal view", W: "tools and sessions" };
let match = -1;
function drawBag(full) {
  const pen = $("bag").getContext("2d"), image = pen.createImageData(44, 60);
  for (let y = 0; y < 60; y++) {
    let wide = 21;
    if (y < 10) wide = 21 - (10 - y) ** 1.4 * .7;
    if (y > 44) wide = 21 - (y - 44) ** 1.3;
    if (y < 4 || y > 53) wide = 3;
    for (let x = Math.ceil(22 - wide); x < 22 + wide; x++) {
      const a = (x + .5 - 22) / wide;
      if (Math.abs(a) > 1) continue;
      const paper = y > 25 && y < 45 && x > 6 && x < 37;
      const color = y < 4 ? shade(STEEL, .7, x, y) : paper ? CREAM
        : y > 53 ? shade(full ? AMBER : GLASS, .8, x, y)
        : Math.abs(a) > .93 ? shade(GLASS, .75, x, y)
        : shade(full && y > 13 ? AMBER : GLASS, full && y > 13 ? round(a) : round(a) * .55, x, y);
      dot(image, x, y, color);
    }
  }
  pen.putImageData(image, 0, 0);
}
function donate() {
  const letter = document.querySelector("[name=look]:checked")?.value, sign = document.querySelector("[name=docs]:checked")?.value;
  if (!letter || !sign) return;
  $("type").textContent = letter + sign;
  $("card-title").textContent = `type ${letter} ${sign === "+" ? "positive" : "negative"}`;
  drawBag(true);
  const gaps = rows.flatMap((row, i) => row.state === "todo" && row.id[0] === letter && row.told === (sign === "+") && i !== match ? [i] : []);
  $("card-does").hidden = !gaps.length;
  if (!gaps.length) {
    $("card-text").textContent = rows.length ? "nothing left to fill for your type. we're as surprised as you are." : "we know your type, but the checklist won't load right now.";
    $("card-small").textContent = "";
    return;
  }
  match = gaps[Math.floor(Math.random() * gaps.length)];
  const row = rows[match];
  $("card-text").textContent = `you could give us ${row.id}: ${row.text}`;
  $("claim").href = `${REPO}/issues/new?${new URLSearchParams({ template: "feature_request.yml", title: `parity: ${row.id}`, problem: `Pi does this and Serum doesn't yet: ${row.text}`, proposal: `I'd like to port ${row.id} from docs/parity/${row.page}.md.` })}`;
  $("card-small").textContent = `${gaps.length.toLocaleString("en")} more gaps in ${AREA[letter]} suit you. ${sign === "+" ? "Pi's docs cover all of them." : "Pi's docs don't mention any of them, so you'll feel at home."}`;
}
for (const name of ["ask-look", "ask-docs"]) $(name).addEventListener("change", donate);
$("another").addEventListener("click", donate);
drawBag(false);

// ---- copy buttons ----

for (const button of document.querySelectorAll("[data-copy]")) button.addEventListener("click", async () => {
  const from = $(button.dataset.copy);
  try {
    await navigator.clipboard.writeText(from.textContent);
    button.textContent = "copied";
  } catch {
    getSelection().selectAllChildren(from);
    button.textContent = "selected";
  }
  setTimeout(() => button.textContent = "copy", 1600);
});

console.log("%cserum", "color:#e9b44c;font:700 32px monospace", "\nyou opened the console. you'd fit in here.\n" + REPO + "/blob/main/CONTRIBUTING.md");
}
