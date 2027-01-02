// `resizeImage` and `convertToPng`. `pi_smaller.txt` has what real pi says. Encoders differ, so the bytes aren't shown.
import { convertToPng, formatDimensionNote, resizeImage } from "@earendil-works/pi-coding-agent";

// A plain picture, without compression.
const bmp = (width: number, height: number) => {
	const row = Math.ceil(width * 3 / 4) * 4, out = Buffer.alloc(54 + row * height, 90);
	out.fill(0, 0, 54); out.write("BM"); out.writeUInt32LE(out.length, 2); out.writeUInt32LE(54, 10); out.writeUInt32LE(40, 14);
	out.writeInt32LE(width, 18); out.writeInt32LE(height, 22); out.writeUInt16LE(1, 26); out.writeUInt16LE(24, 28); out.writeUInt32LE(row * height, 34);
	return out;
};
const size = (data: string) => { const png = Buffer.from(data, "base64"); return `${png.toString("latin1", 1, 4)} ${png.readUInt32BE(16)}x${png.readUInt32BE(20)}`; };

export default (pi: any) => pi.on("session_start", async () => {
	const picture = bmp(40, 20), text = picture.toString("base64"), say = (name: string, value: unknown) => console.log(`${name}: ${JSON.stringify(value)}`);
	for (const options of [undefined, {}, { maxWidth: 40, maxHeight: 20 }, { maxWidth: 39 }, { maxWidth: 30, maxHeight: 9 }, { maxBytes: text.length }, { maxBytes: text.length + 1 }, { maxBytes: 1 }, { jpegQuality: 1 }]) {
		const got = await resizeImage(picture, "image/bmp", options as any);
		say(`smaller ${JSON.stringify(options)}`, got && { ...got, data: got.data === text, mimeType: got.wasResized ? "-" : got.mimeType, note: formatDimensionNote(got) });
	}
	say("without a type", (await resizeImage(picture, ""))?.mimeType);
	say("broken", await resizeImage(picture.subarray(0, 60), "image/png", { maxWidth: 1 }));
	const png = await convertToPng(text, "image/bmp");
	say("as png", png && [Object.keys(png), png.mimeType, size(png.data)]);
	say("png stays", await convertToPng("whatever", "image/png"));
	say("no picture", await convertToPng("aGVsbG8=", "image/jpeg"));
});
