#!/bin/sh
# Makes sucrase.blood and typebox.blood again, in packages/extensions. Needs npm and bun.
set -eu
out=$(cd "$(dirname "$0")/../.." && pwd)
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
cd "$work"
npm init -y >/dev/null
npm install --ignore-scripts --silent sucrase@3.35.1 typebox@1.3.27
cat > sucrase.js <<'JS'
import {transform} from "sucrase"; globalThis.__ts=(c,f,t=["typescript","imports"])=>transform(c,{transforms:t,filePath:f,production:true}).code;
JS
cat > typebox.js <<'JS'
import * as T from "typebox"; globalThis.__typebox=T;
JS
for name in sucrase typebox; do
    bun build "$name.js" --format=iife --minify --outfile="$name.min.js" >/dev/null
    # An `import` finds other files than a `require` that somebody wrote, so it gets a name of its own.
    if [ "$name" = sucrase ]; then
        sed -e "s/require('\${/__import('\${/g" -e 's/= require("\${/= __import("${/g' -e 's/=> \${n}require`/=> ${n}__import`/' "$name.min.js" > renamed.js
        [ "$(grep -o __import renamed.js | wc -l)" -eq 4 ]
        mv renamed.js "$name.min.js"
    fi
    upper=$(echo "$name" | tr '[:lower:]' '[:upper:]')
    doc=$(sed -n 1p "$out/$name.blood")
    {
        printf '%s\nnamespace serum.extensions\n\nconst %s: str = r##"' "$doc" "$upper"
        printf '%s' "$(cat "$name.min.js")"
        printf '"##\n'
    } > "$name.blood"
    mv "$name.blood" "$out/$name.blood"
done
