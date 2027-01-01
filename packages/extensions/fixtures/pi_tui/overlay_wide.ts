// Pi's `packages/tui/test/regression-overlay-cjk-boundary.test.ts` (MIT, see LICENSE-Pi), for an extension in Serum.
// Left out: the two cases of `extractSegments`, which pi does not export.
import { compositeTuiLine, sliceByColumn, visibleWidth } from "@earendil-works/pi-tui";

const { assert, describe, finish, it } = (globalThis as any).testing;

describe("overlay CJK boundary regression", () => {
	it("composites an overlay at the requested column when it starts inside a wide grapheme", () => {
		const out = compositeTuiLine("abcd让EFGH", "│XX│", 5, 4, 20);
		const prefix = sliceByColumn(out, 0, 5, true);
		const overlay = sliceByColumn(out, 5, 4, true);

		assert.strictEqual(out.includes("让"), false);
		assert.strictEqual(visibleWidth(out), 20);
		assert.strictEqual(visibleWidth(prefix), 5);
		assert.strictEqual(visibleWidth(overlay), 4);
		assert.strictEqual(overlay.includes("│XX│"), true);
	});

	it("composites an overlay when it starts at a wide grapheme boundary", () => {
		const out = compositeTuiLine("abcd让EFGH", "│XX│", 4, 4, 20);
		const overlay = sliceByColumn(out, 4, 4, true);

		assert.strictEqual(out.includes("让"), false);
		assert.strictEqual(visibleWidth(out), 20);
		assert.strictEqual(visibleWidth(overlay), 4);
		assert.strictEqual(overlay.includes("│XX│"), true);
	});
});

export default finish;
