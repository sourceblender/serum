// Makes export_template.blood again, in packages/serum: the page of pi's `core/export-html`, its libraries, and the
// colors of pi's dark and light themes. Run it with `node bundle_export.mjs <pi checkout>`; the checkout needs its
// packages installed (`npm ci --ignore-scripts`).
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

const COMMIT = "65caf26a5a";
const agent = join(resolve(process.argv[2]), "packages/coding-agent/src");
const read = (path) => readFileSync(join(agent, "core/export-html", path), "utf8");

/** Replaces each of `times` places, or stops: then pi has changed and somebody should look. */
const swap = (text, from, to, times) => {
	const parts = text.split(from);
	if (parts.length !== times + 1) throw new Error(`${parts.length - 1} places instead of ${times}: ${from}`);
	return parts.join(to);
};

// pi puts these two into the page as they are. A session file can say anything there.
let script = read("template.js");
script = swap(script, "${entry.tokensBefore.toLocaleString()}", "${escapeHtml(entry.tokensBefore.toLocaleString())}", 2);
script = swap(script, "(exit ${msg.exitCode})", "(exit ${escapeHtml(msg.exitCode)})", 1);

// What pi makes of a theme, from a page of an empty session.
const work = mkdtempSync(join(tmpdir(), "serum-export-"));
process.env.PI_CODING_AGENT_DIR = work;
const colors = {};
try {
	const { exportFromFile } = await import(join(agent, "core/export-html/index.ts"));
	const { initTheme } = await import(join(agent, "modes/interactive/theme/theme.ts"));
	const session = join(work, "empty.jsonl");
	writeFileSync(session, `${JSON.stringify({ type: "session", version: 3, id: "empty", timestamp: new Date(0).toISOString(), cwd: work })}\n`);
	for (const themeName of ["dark", "light"]) {
		initTheme(themeName);
		const page = readFileSync(await exportFromFile(session, { outputPath: join(work, "page.html"), themeName }), "utf8");
		colors[themeName] = /:root \{\n([^}]*?)\n\s*\}/.exec(page)[1].split("\n").map((line) => line.trim()).filter(Boolean).join("\n      ");
	}
} finally {
	rmSync(work, { recursive: true, force: true });
}

// A page of pi has the colors of the terminal it was made in. Serum has no themes yet, so its pages have both.
const css = read("template.css");
const vars = /:root \{\s*\{\{THEME_VARS\}\}[^}]*\{\{BODY_BG\}\}[^}]*\{\{CONTAINER_BG\}\}[^}]*\{\{INFO_BG\}\};\s*\}/;
if (!vars.test(css)) throw new Error("the colors have another place");
const styles = css.replace(vars, () => `:root {
      color-scheme: dark;
      ${colors.dark}
    }

    @media (prefers-color-scheme: light) {
      :root {
      color-scheme: light;
      ${colors.light}
      }

      /* What an extension drew has the colors of the dark theme in it. */
      .tool-execution:has(.ansi-line) {
      color: var(--text);
      ${colors.dark}
      }
    }`);

const raw = (name, doc, text) => {
	if (text.includes("\r")) throw new Error(`${name} has a carriage return, which git would take out`);
	let marks = "##";
	while (text.includes(`"${marks}`)) marks += "#";
	return `/// ${doc}\nconst ${name}: str = r${marks}"${text}"${marks}\n`;
};
writeFileSync(join(import.meta.dirname, "../../export_template.blood"), [
	`/// The page that \`/export\` writes: pi's \`core/export-html\` at \`${COMMIT}\`. Made by \`vendor/export/bundle_export.mjs\`,\n/// which says what is different; not edited by hand.\nnamespace serum\n`,
	raw("EXPORT_HTML", "`template.html`", read("template.html")),
	raw("EXPORT_CSS", "`template.css`, with the colors of both themes", styles),
	raw("EXPORT_JS", "`template.js`", script),
	raw("EXPORT_MARKED", "marked 18.0.11 (MIT)", read("vendor/marked.min.js")),
	raw("EXPORT_MARKED_CJK", "marked-cjk-friendly 0.1.2 (MIT)", read("vendor/marked-cjk-friendly.min.js")),
	raw("EXPORT_HIGHLIGHT", "highlight.js 11.9.0 (BSD-3-Clause)", read("vendor/highlight.min.js")),
].join("\n"));
process.exit(0);
