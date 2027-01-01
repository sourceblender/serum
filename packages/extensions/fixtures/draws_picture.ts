// A tool whose result is a picture, drawn with pi's component.
import { Container, Image, Text } from "@earendil-works/pi-tui";

const PICTURE = "iVBORw0KGgoAAAANSUhEUgAAABQAAAAUCAIAAAAC64paAAAAGklEQVR4nGMQUDAgGzGMah7VPKp5VPPAagYAU6+WAX1e9YcAAAAASUVORK5CYII=";
export default function (pi: any) {
	pi.registerTool({
		name: "picture", label: "picture", description: "Draws", parameters: { type: "object", properties: {} },
		async execute() { return { content: [{ type: "text", text: "done" }], details: {} }; },
		renderResult: (_result: any, _options: any, _theme: any, context: any) => {
			const all = new Container();
			all.addChild(new Image(PICTURE, "image/png", { fallbackColor: (text: string) => text }, { maxWidthCells: 4 }));
			all.addChild(new Text(`shown ${context.showImages}`, 0, 0));
			return all;
		},
	});
}
