#!/bin/sh
# Builds Serum for this computer and packs it the way a release has it:
#   scripts/package_release.sh <folder>   writes <folder>/serum-<version>-<platform>.tar.gz
# .github/workflows/release.yml runs it on each platform. install.sh unpacks what it writes.
set -eu
cd "$(dirname "$0")/.."
[ $# -eq 1 ] || { echo "usage: scripts/package_release.sh <folder>" >&2; exit 2; }
python3 scripts/check_release_version.py
mkdir -p "$1"
out=$(cd "$1" && pwd)

case "$(uname -s) $(uname -m)" in
  "Darwin arm64") platform=macos-arm64 ;;
  "Linux x86_64") platform=linux-x64 ;;
  "Linux aarch64" | "Linux arm64") platform=linux-arm64 ;;
  *) echo "no release is built on $(uname -sm)" >&2; exit 1 ;;
esac

work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
# For any processor of its kind, not only the one that builds it.
BLOOD_CPU=generic blood build serum.main --release -o "$work/serum"
version=$("$work/serum" --version)
name="serum-$version-$platform"
mkdir -p "$work/$name/licenses"
mv "$work/serum" "$work/$name/serum"
cp install.sh README.md CHANGELOG.md LICENSE LICENSE-Pi NOTICE "$work/$name/"

# The licenses of what is built into the program: in this repository, Blood's own, and those of the archives it links.
find packages -name 'LICENSE*' ! -path '*/fixtures/*' | while IFS= read -r file; do
  # Named after where they are: some differ only in case, which macOS takes for the same name.
  cp "$file" "$work/$name/licenses/$(echo "${file#packages/}" | tr / -)"
done
toolchain=$(dirname "$(readlink -f "$(command -v blood)")")
cp "$toolchain/LICENSE" "$work/$name/licenses/LICENSE-Blood"
cp "$toolchain/UNICODE-LICENSE.txt" "$work/$name/licenses/LICENSE-Unicode"
native=${XDG_CACHE_HOME:-$HOME/.cache}/blood/v1/pkgs/native
find "$native" -type f \( -iname 'LICENSE*' -o -iname 'NOTICE*' \) | sort | while IFS= read -r file; do
  echo "== ${file#"$native"/*/}"
  cat "$file"
done > "$work/$name/licenses/LICENSE-AWS-LC"
grep -q 'Permission to use' "$work/$name/licenses/LICENSE-AWS-LC" || {
  echo "AWS-LC's license isn't in $native" >&2
  find "$native" -maxdepth 4 ! -name '*.h' >&2
  cat "$work/$name/licenses/LICENSE-AWS-LC" >&2
  exit 1
}

tar -czf "$out/$name.tar.gz" -C "$work" "$name"
echo "$out/$name.tar.gz"
