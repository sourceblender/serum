// Pi's `packages/tui/test/text.test.ts` (MIT, see LICENSE-Pi), for an extension in Serum.
import { Text } from "@earendil-works/pi-tui";

const { assert, describe, finish, it } = (globalThis as any).testing;

describe("Text", () => {
	it("keeps its wrapped lines when the same text is set again", () => {
		const text = new Text("hello world", 0, 0);
		const lines = text.render(5);
		text.setText("hello world");
		assert.strictEqual(text.render(5), lines);
	});
});

export default finish;
