// Rewrites Markdown. What it's told about each text goes into the text.
export default function (pi: any) {
	// Another one of the same extension takes its place.
	pi.registerMarkdownTransformer(() => "gone");
	pi.registerMarkdownTransformer((text: string, { messageType, isStreaming, availableWidth, messageId, timestamp }: any) => {
		if (text.startsWith("odd")) return 7;
		return `${text} [${messageType} ${isStreaming} ${availableWidth} ${messageId} ${timestamp}]`;
	}, { messageTypes: ["user", "custom", "assistant"] });
	pi.registerCommand("late", { handler: async () => pi.registerMarkdownTransformer((text: string) => `late ${text}`, { messageTypes: ["changelog"] }) });
}
