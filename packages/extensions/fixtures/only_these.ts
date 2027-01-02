// Hears an answer grow and the whole transcript, and nothing else.
export default function (pi: any) {
	pi.on("message_update", ({ message, assistantMessageEvent: { type } }: any) => { if (type === "text_end") console.error(`@ ${message.role} ${message.content.map((part: any) => part.text).join("")}`); });
	pi.on("context_with_system", ({ messages }: any) => { console.error(`@ whole ${messages.map(({ role }: any) => role)}`); });
}
