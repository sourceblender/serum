// Says which model answers, how hard it thinks, and between which models the user switches.
import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";

export default function (pi: ExtensionAPI) {
	for (const name of ["session_start", "turn_start"] as const)
		pi.on(name as any, (_event: any, ctx: any) => console.log(`${name} ${ctx.model?.id} ${ctx.thinkingLevel} ${pi.getThinkingLevel()} ${ctx.scopedModels.map(({ model, thinkingLevel }: any) => `${model.provider}/${model.id}:${thinkingLevel}`).join(" ")}`));
}
