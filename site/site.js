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
const ROW = /^\| ([MCTW]\d+) \| (todo|matched|different) \| ((?:\\\||[^|])*) \|/;
const WORD = { matched: "matched", different: "different on purpose", todo: "to go" };
const tube = $("tube"), pen = tube.getContext("2d");
let rows = [], picked = -1, fill = 1, cols = 0, lines = 30, cells = [], owner = new Int32Array();

const parse = (text, page) => text.split("\n").flatMap(line => {
  const row = ROW.exec(line);
  return row ? [{ id: row[1], state: row[2], text: row[3].replaceAll("\\|", "|").replaceAll("`", ""), page }] : [];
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

async function readRows() {
  const get = async url => {
    const answer = await fetch(url);
    if (!answer.ok) throw new Error(`${answer.status} ${url}`);
    return answer.text();
  };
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
    const off = a - Math.round(a / turn) * turn, along = d * Math.cos(off), side = d * Math.sin(off);
    if (along > 14 && along < 49) {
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
  const says = settled >= 1
    ? extra > 5 ? "it's done. you're just playing now."
      : "clear. the amber part is the name. the red part is Blood, and we kept that too."
    : holding ? settled > .5 ? "there it goes. keep holding." : "spinning up."
    : settled > .05 ? "you let go too early. it's still cloudy."
    : "whole blood. eight tubes. nobody's watching.";
  if (says !== said) $("spin-says").textContent = said = says;
  $("rpm").textContent = `${(Math.round(speed * TOP / 10) * 10).toLocaleString("en")} rpm`;
}

function tick(now) {
  const dt = Math.min(.05, (now - last) / 1000);
  last = now;
  speed = Math.max(0, Math.min(1, speed + (holding ? dt / 1.6 : -dt / 2.2)));
  settled = Math.min(1, settled + Math.max(0, speed - .3) * dt * .5);
  if (settled >= 1 && holding) extra += dt;
  if (!still.matches) angle += speed * 16 * dt;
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
$("shake").addEventListener("click", () => { settled = extra = 0; drawRotor(); tellRotor(); });
drawRotor();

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
