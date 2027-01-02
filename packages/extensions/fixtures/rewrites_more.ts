// The same, without any names. It gets what the one before made of the text.
export default function (pi: any) {
	pi.registerMarkdownTransformer((text: string) => {
		if (text.startsWith("bad")) throw new Error("no");
		return text.toUpperCase();
	});
}
