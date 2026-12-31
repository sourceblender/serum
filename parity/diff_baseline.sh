#!/usr/bin/env bash
# Serum parity diff — JSONL parity harness.
#
#   parity/diff_baseline.sh <serum.jsonl> <baseline-file-or-dir> [options]
#
# Thin wrapper around parity/diff/compare.py (python3 stdlib only, on purpose:
# the harness must run at demo time on any checkout, without the blood
# toolchain). See compare.py --help / parity/README.md for the full contract.
set -euo pipefail
here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
exec python3 "$here/diff/compare.py" "$@"
