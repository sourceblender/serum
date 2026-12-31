#!/bin/sh
# Records pi's answers for packages/schema/fixtures and packages/agent/fixtures.
# Usage: parity/schema/record.sh PI_CHECKOUT EMPTY_WORK_DIR
# Works on an export of pi's committed files; the checkout itself is only read.
set -eu
pi=$1
work=$2
here=$(cd "$(dirname "$0")" && pwd)
root=$(cd "$here/../.." && pwd)
mkdir -p "$work"
work=$(cd "$work" && pwd)
git -C "$pi" archive HEAD packages/schema packages/ai/src packages/ai/test/validation.test.ts packages/ai/test/validation-probes.test.ts | tar x -C "$work"
cd "$work"
patch -p1 -s < "$here/record.patch"
cd packages/schema
cp "$here/record.ts" src/
cp "$here/gen-suite.ts" "$here/fuzz.ts" "$here/formats.ts" .
printf 'export default { test: { globals: true, include: ["test/*.test.ts"] } };\n' > vitest.config.ts
for name in validation validation-probes; do
	sed 's#"\.\./src/#"../../ai/src/#' "../ai/test/$name.test.ts" > "test/tools-$name.test.ts"
done
npm install --silent --no-save --no-package-lock --ignore-scripts --prefix . vitest@4.1.12 typebox@1.3.27

node --experimental-strip-types gen-suite.ts "$work"
RECORD="$work/calls.jsonl" npx vitest run builders coerce validator
REC="$work/tools.jsonl" npx vitest run tools-
node "$here/patterns.mjs" > "$work/patterns.jsonl"
echo "Recorded in $work. File it with: node parity/schema/file.mjs $work"
