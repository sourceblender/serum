// Two shells of an extension, and what each knows of the session: one tells before `spawnHook`, the other leaves it all out.
import { createBashToolDefinition, type ExtensionAPI } from "@earendil-works/pi-coding-agent";

export default function (pi: ExtensionAPI) {
	const names = ["SESSION_ID", "SESSION_FILE", "PROVIDER", "MODEL", "REASONING_LEVEL"];
	pi.registerCommand("shells", { handler: async (_args, ctx) => {
		// As if Serum had been started by a shell of Serum.
		for (const name of names) process.env[`SERUM_${name}`] = "inherited";
		const id = ctx.sessionManager.getSessionId();
		for (const exposeSessionEnvironment of [undefined, true, false]) {
			let hooked = "";
			const told = (env: any) => names.map((name) => env[`SERUM_${name}`] ?? "-").join(" ").replace(id, "ID");
			const tool = createBashToolDefinition(ctx.cwd, { exposeSessionEnvironment, spawnHook: (run) => { hooked = told(run.env); return { ...run, env: { ...run.env, HOOKED: "yes" } }; } });
			const command = `echo ${names.map((name) => `\${SERUM_${name}:--}`).join(" ")} $HOOKED`;
			const result: any = await tool.execute("c", { command }, undefined, undefined, ctx);
			console.log(`shell ${exposeSessionEnvironment}: ${hooked} | ${result.content[0].text.trim().replace(id, "ID")}`);
		}
	} });
}
