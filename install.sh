#!/bin/sh
# Installs Serum, or updates it: `serum update` runs the copy of this script that came with its own release.
#
#   curl -fsSL https://sourceblender.github.io/serum/install.sh | sh
#
# Everything is kept in ~/.serum/agent/install (or under SERUM_CODING_AGENT_DIR):
#   releases/<version>/    what a release's archive holds
#   bin/serum              a link to the serum of the release in use
#   managed-install.json   says that this script made the folder, so `serum update` and --uninstall may change it
# and one link named serum goes in a folder on your PATH. Nothing needs root, and no shell profile is edited.
set -eu

RELEASES="${SERUM_RELEASES_URL:-https://github.com/sourceblender/serum/releases}"
MARKER='{"kind":"serum-managed-install","schemaVersion":1,"layout":"releases-v1"}'

say() { printf '%s\n' "$*"; }
die() { printf 'serum install: %s\n' "$*" >&2; exit 1; }

usage() {
  cat <<'END'
usage: install.sh [options]
  --version X.Y.Z   Install this version instead of the newest
  --root DIR        Keep the releases here instead of in ~/.serum/agent/install
  --no-link         Don't put a serum link in a folder on your PATH
  --uninstall       Remove Serum. Your settings, keys and conversations stay
  -h, --help        Show this help
END
}

is_version() {
  printf '%s\n' "$1" | grep -Eq '^[0-9]+\.[0-9]+\.[0-9]+(-[0-9A-Za-z.-]+)?$'
}

# The names are those of the archives in a release (.github/workflows/release.yml).
platform() {
  case "$(uname -s) $(uname -m)" in
    "Darwin arm64") say macos-arm64 ;;
    "Darwin x86_64")
      # A shell under Rosetta says x86_64 on Apple Silicon too.
      [ "$(sysctl -n sysctl.proc_translated 2>/dev/null || :)" = 1 ] || die "there is no build for Intel Macs"
      say macos-arm64
      ;;
    "Linux x86_64") say linux-x64 ;;
    "Linux aarch64" | "Linux arm64") say linux-arm64 ;;
    *) die "there is no build for $(uname -s) $(uname -m), only for macOS on Apple Silicon and Linux on x64 and arm64" ;;
  esac
}

# Only https, except for a test that brings its own releases.
fetch() {
  if [ -n "${SERUM_RELEASES_URL:-}" ]; then
    curl -q -fsS --connect-timeout 30 "$@"
  else
    curl -q -fsS --proto '=https' --tlsv1.2 --connect-timeout 30 "$@"
  fi
}

# GitHub answers <releases>/latest with the address of the newest release, which ends in its tag.
newest_version() {
  address=$(fetch --max-time 60 -o /dev/null -w '%{redirect_url}' "$RELEASES/latest") || die "could not reach $RELEASES"
  case "$address" in
    */releases/tag/v*) say "${address##*/v}" ;;
    *) die "there is no release of Serum yet" ;;
  esac
}

sha256_of() {
  if command -v sha256sum >/dev/null 2>&1; then
    sha256sum "$1" | cut -d ' ' -f 1
  else
    shasum -a 256 "$1" | cut -d ' ' -f 1
  fi
}

# Where the serum link may go, the first that fits winning (pi's installer looks in the same places).
link_folders() {
  for folder in "$HOME/.local/bin" "$HOME/bin" "$HOME/.bin" "$HOME/local/bin" /opt/homebrew/bin; do
    say "$folder"
  done
}

on_path() {
  case ":$PATH:" in *":$1:"*) return 0 ;; *) return 1 ;; esac
}

# Whether this script made the folder. Its marker has to say so, word for word: what's in such a folder gets deleted.
is_ours() { [ -f "$root/managed-install.json" ] && [ "$(cat "$root/managed-install.json")" = "$MARKER" ]; }

is_our_link() { [ -L "$1" ] && [ "$(readlink "$1")" = "$root/bin/serum" ]; }

# Replaces a link in one step, so there is a working serum at every moment.
point() {
  ln -s "$1" "$2.new.$$"
  mv -f "$2.new.$$" "$2"
}

uninstall() {
  [ -d "$root" ] || die "Serum isn't installed in $root"
  is_ours || die "$root wasn't made by this installer, so it stays"
  trap cleanup EXIT
  trap 'exit 130' INT
  trap 'exit 143' TERM HUP
  take_lock
  link_folders | while IFS= read -r folder; do
    if is_our_link "$folder/serum"; then rm -f "$folder/serum"; fi
  done
  # The marker goes last, so that an uninstall that was stopped can be run again.
  rm -rf "$root/bin" "$root/releases" "$root"/staging.*
  rm -f "$root/managed-install.json"
  cleanup
  lock=""
  rmdir "$root" 2>/dev/null || say "$root has other things in it, and they stay."
  say "Serum is gone. Your settings, keys and conversations are still in $agent."
}

cleanup() {
  if [ -n "$stage" ]; then rm -rf "$stage"; fi
  if [ -n "$lock" ]; then rm -rf "$lock"; fi
}

take_lock() {
  if ! mkdir "$root/update.lock" 2>/dev/null; then
    owner=$(cat "$root/update.lock/pid" 2>/dev/null || :)
    if [ -z "$owner" ] || kill -0 "$owner" 2>/dev/null; then
      die "another install or update is running. If none is, remove $root/update.lock"
    fi
    # Its owner is gone without having cleaned up.
    rm -rf "$root/update.lock"
    mkdir "$root/update.lock" 2>/dev/null || die "another install or update is running"
  fi
  lock="$root/update.lock"
  say "$$" > "$lock/pid"
}

# Downloads a release, checks it, tries it, and only then gives it its place.
add_release() {
  name="serum-$version-$(platform)"
  say "Downloading Serum $version..."
  stage=$(mktemp -d "$root/staging.XXXXXX")
  from="$RELEASES/download/v$version"
  fetch -L --max-time 60 -o "$stage/SHA256SUMS" "$from/SHA256SUMS" || die "could not download $from/SHA256SUMS"
  fetch -L --max-time 900 -o "$stage/$name.tar.gz" "$from/$name.tar.gz" || die "could not download $from/$name.tar.gz"
  expected=$(awk -v name="$name.tar.gz" '$2 == name { print $1 }' "$stage/SHA256SUMS")
  [ -n "$expected" ] || die "SHA256SUMS doesn't name $name.tar.gz"
  [ "$(sha256_of "$stage/$name.tar.gz")" = "$expected" ] || die "$name.tar.gz isn't the file that was released: its SHA-256 is different"
  tar -xzf "$stage/$name.tar.gz" -C "$stage"
  works "$stage/$name" || die "the downloaded serum doesn't run on this computer. It needs macOS 15 or newer, or Linux with glibc"
  rm -rf "$root/releases/$version"
  mkdir -p "$root/releases"
  mv "$stage/$name" "$root/releases/$version"
}

works() { [ -x "$1/serum" ] && [ -f "$1/install.sh" ] && [ "$("$1/serum" --version)" = "$version" ]; }

link_serum() {
  # Folders can have spaces in their names.
  set -f
  old_ifs=$IFS
  IFS='
'
  # shellcheck disable=SC2046
  set -- $(link_folders)
  IFS=$old_ifs
  set +f
  chosen=""
  for folder in "$@"; do
    # A link of ours from before stays where it is.
    if is_our_link "$folder/serum"; then chosen=$folder; break; fi
  done
  if [ -z "$chosen" ]; then
    chosen="$HOME/.local/bin"
    for folder in "$@"; do
      if on_path "$folder" && [ -d "$folder" ] && [ -w "$folder" ]; then chosen=$folder; break; fi
    done
  fi
  mkdir -p "$chosen"
  if [ -e "$chosen/serum" ] || [ -L "$chosen/serum" ]; then
    if ! is_our_link "$chosen/serum"; then
      say "There is another serum at $chosen/serum, and it stays. This one is $root/bin/serum."
      return
    fi
  else
    ln -s "$root/bin/serum" "$chosen/serum"
  fi
  if on_path "$chosen"; then
    say "Run it with: serum chat"
  else
    say "$chosen isn't on your PATH. Add this line to your shell's profile, and open a new terminal:"
    say "  export PATH=\"$chosen:\$PATH\""
  fi
}

main() {
  version=""
  root=""
  links=yes
  action=install
  stage=""
  lock=""
  while [ $# -gt 0 ]; do
    case "$1" in
      --version) [ $# -ge 2 ] || die "--version needs a value"; version=${2#v}; shift 2 ;;
      --root) [ $# -ge 2 ] || die "--root needs a value"; root=$2; shift 2 ;;
      --no-link) links=no; shift ;;
      --uninstall) action=uninstall; shift ;;
      -h | --help) usage; exit 0 ;;
      *) die "unknown option: $1 (see --help)" ;;
    esac
  done

  [ -n "${HOME:-}" ] || die "HOME isn't set"
  agent=${SERUM_CODING_AGENT_DIR:-$HOME/.serum/agent}
  case "$agent" in
    "~") agent=$HOME ;;
    "~/"*) agent="$HOME/${agent#??}" ;;
  esac
  [ -n "$root" ] || root="$agent/install"
  case "$root" in /*) ;; *) root="$(pwd)/$root" ;; esac

  if [ "$action" = uninstall ]; then
    uninstall
    exit 0
  fi

  for tool in curl tar awk mktemp; do
    command -v "$tool" >/dev/null 2>&1 || die "$tool is needed and isn't here"
  done
  command -v sha256sum >/dev/null 2>&1 || command -v shasum >/dev/null 2>&1 || die "sha256sum or shasum is needed and neither is here"

  if [ -d "$root" ] && ! is_ours && [ -n "$(ls -A "$root")" ]; then
    die "$root has other things in it. Choose another folder with --root"
  fi
  [ -n "$version" ] || version=$(newest_version)
  is_version "$version" || die "'$version' isn't a version such as 0.1.0"

  mkdir -p "$root"
  say "$MARKER" > "$root/managed-install.json"
  trap cleanup EXIT
  trap 'exit 130' INT
  trap 'exit 143' TERM HUP
  take_lock

  before=$(readlink "$root/bin/serum" 2>/dev/null || :)
  before=${before#../releases/}
  before=${before%/serum}
  works "$root/releases/$version" 2>/dev/null || add_release
  mkdir -p "$root/bin"
  point "../releases/$version/serum" "$root/bin/serum"

  # The one from before stays too: it may still be running.
  for old in "$root/releases"/*; do
    case "${old##*/}" in
      "$version" | "$before") ;;
      *) rm -rf "$old" ;;
    esac
  done

  [ "$links" = yes ] || exit 0
  say "Serum $version is installed."
  link_serum
  say "Update it later with: serum update"
  if ! command -v rg >/dev/null 2>&1 || { ! command -v fd >/dev/null 2>&1 && ! command -v fdfind >/dev/null 2>&1; }; then
    say "The grep and find tools also want ripgrep and fd, from your package manager. The rest works without."
  fi
}

main "$@"
