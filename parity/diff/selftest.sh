#!/usr/bin/env bash
# Self-test for the parity diff harness (parity/diff_baseline.sh).
#
# Proves requirement 4 on real baseline data plus masking/segmentation edges:
#   T1  poem.txt vs poem-no-tools.txt --stream  -> DRIFT confined to content+usage
#   T2  tool-use.txt vs resampled fixture       -> PARITY (ids/timestamps masked)
#   T3  tool-use.txt vs itself                  -> PARITY (sanity)
#   T4  poem-rechunked vs poem.txt              -> --stream PARITY, --strict DRIFT
#   T5  gemma tool-use vs itself                -> PARITY (no-thinking-channel shape)
#   T6  qwen vs gemma tool-use --stream         -> DRIFT with structural component
#   T7  model-variant: plain DRIFT, --mask-model PARITY
#   T8  tiny pair: exactly the stopReason divergences, zero volatile leaks
#   T9  error handling (missing file, bad JSON) -> exit 2
#   T10 --json verdict is machine-readable
#   T11 directory baselines (--baseline picker, ambiguous dir)
#   T12 --quiet hides the divergence list, keeps the verdict
set -uo pipefail
here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
root="$(dirname "$here")"   # parity/
D="$root/diff_baseline.sh"
B="$root/pi-baseline"
F="$root/fixtures"

pass=0
fail=0

check() { # check NAME EXPECTED_EXIT CMD...
  local name="$1" want="$2"
  shift 2
  local got=0
  "$@" >"/tmp/parity-selftest.$$.out" 2>&1 || got=$?
  if [ "$got" -eq "$want" ]; then
    pass=$((pass + 1))
    printf 'ok   %s (exit %d)\n' "$name" "$got"
  else
    fail=$((fail + 1))
    printf 'FAIL %s (want exit %d, got %d)\n' "$name" "$want" "$got"
    sed 's/^/       | /' "/tmp/parity-selftest.$$.out" | head -40
  fi
}

json_get() { python3 -c 'import json,sys; d=json.load(open(sys.argv[1])); print(eval(sys.argv[2], {"d": d}))' "$1" "$2"; }

run_json() { "$D" "$@" --json >"/tmp/parity-selftest.$$.json" 2>/dev/null; }

# T1 — the requirement-4 proof: two real PROMPT_1 baselines must diverge ONLY
# in thinking/text content and usage numbers.
check T1-poem-vs-poem-no-tools-drift 1 "$D" "$B/poem.txt" "$B/poem-no-tools.txt" --stream --json
run_json "$B/poem.txt" "$B/poem-no-tools.txt" --stream --json
j=/tmp/parity-selftest.$$.json
for cls in structural volatile internal; do
  n=$(json_get "$j" "d['by_class']['$cls']")
  if [ "$n" -eq 0 ]; then pass=$((pass + 1)); printf 'ok   T1.class-%s-zero (0)\n' "$cls";
  else fail=$((fail + 1)); printf 'FAIL T1.class-%s-zero (got %s)\n' "$cls" "$n"; fi
done
for cls in content usage; do
  n=$(json_get "$j" "d['by_class']['$cls']")
  if [ "$n" -gt 0 ]; then pass=$((pass + 1)); printf 'ok   T1.class-%s-positive (%d)\n' "$cls" "$n";
  else fail=$((fail + 1)); printf 'FAIL T1.class-%s-positive (got %s)\n' "$cls" "$n"; fi
done
v=$(json_get "$j" "d['verdict']")
[ "$v" = "DRIFT" ] && { pass=$((pass + 1)); echo "ok   T1.verdict-drift"; } || { fail=$((fail + 1)); echo "FAIL T1.verdict-drift ($v)"; }

# T2/T3 — masking proof: resampled ids/timestamps/durations diff clean; self is clean.
check T2-resampled-tool-use-clean 0 "$D" "$F/tool-use-resampled.jsonl" "$B/tool-use.txt" --strict
check T3-tool-use-self 0 "$D" "$B/tool-use.txt" "$B/tool-use.txt" --strict

# T4 — segmentation invariance.
check T4-rechunked-stream-clean 0 "$D" "$F/poem-rechunked.jsonl" "$B/poem.txt" --stream
check T4-rechunked-strict-drift 1 "$D" "$F/poem-rechunked.jsonl" "$B/poem.txt" --strict

# T5/T6 — other model shapes.
check T5-gemma-tool-use-self-stream 0 "$D" "$B/google-gemma-4-E4B-it/tool-use.txt" "$B/google-gemma-4-E4B-it/tool-use.txt" --stream
run_json "$B/tool-use.txt" "$B/google-gemma-4-E4B-it/tool-use.txt" --stream --json
n=$(json_get /tmp/parity-selftest.$$.json "d['by_class']['structural']")
[ "$n" -gt 0 ] && { pass=$((pass + 1)); echo "ok   T6-qwen-vs-gemma-structural ($n)"; } || { fail=$((fail + 1)); echo "FAIL T6-qwen-vs-gemma-structural ($n)"; }

# T7 — model masking flag.
check T7-model-variant-plain-drift 1 "$D" "$F/model-variant.jsonl" "$B/tool-use.txt" --strict
check T7-model-variant-masked-clean 0 "$D" "$F/model-variant.jsonl" "$B/tool-use.txt" --strict --mask-model

# T8 — tiny pair: only stopReason divergences, no volatile leaks.
check T8-tiny-pair-drift 1 "$D" "$F/tiny-a.jsonl" "$F/tiny-b.jsonl" --strict --json >/dev/null
"$D" "$F/tiny-a.jsonl" "$F/tiny-b.jsonl" --strict --json >/tmp/parity-selftest.$$.json
j=/tmp/parity-selftest.$$.json
n=$(json_get "$j" "d['divergences_total']")
[ "$n" -eq 2 ] && { pass=$((pass + 1)); echo "ok   T8.tiny-total-2 ($n)"; } || { fail=$((fail + 1)); echo "FAIL T8.tiny-total-2 ($n)"; }
n=$(json_get "$j" "sum(1 for x in d['first'] if x['path'].endswith('stopReason'))")
[ "$n" -eq 2 ] && { pass=$((pass + 1)); echo "ok   T8.tiny-all-stopReason"; } || { fail=$((fail + 1)); echo "FAIL T8.tiny-all-stopReason ($n)"; }
n=$(json_get "$j" "d['by_class']['volatile']")
[ "$n" -eq 0 ] && { pass=$((pass + 1)); echo "ok   T8.tiny-no-volatile-leak"; } || { fail=$((fail + 1)); echo "FAIL T8.tiny-no-volatile-leak ($n)"; }

# T9 — error handling.
check T9-missing-file 2 "$D" "$F/nope.jsonl" "$B/tool-use.txt"
printf '{"type":"session"}\nnot json at all\n' >"/tmp/parity-selftest.$$.bad"
check T9-bad-json 2 "$D" "/tmp/parity-selftest.$$.bad" "$B/tool-use.txt"

# T10 — --json shape.
v=$(json_get /tmp/parity-selftest.$$.json "d['verdict']")
[ -n "$v" ] && { pass=$((pass + 1)); echo "ok   T10.json-verdict ($v)"; } || { fail=$((fail + 1)); echo "FAIL T10.json-verdict"; }

# T11 — directory baselines.
check T11-dir-with-baseline-picker 1 "$D" "$F/tiny-a.jsonl" "$F" --baseline tiny-b.jsonl
check T11-dir-ambiguous 2 "$D" "$B/poem.txt" "$B"

# T12 — --quiet.
out=$("$D" "$B/poem.txt" "$B/poem-no-tools.txt" --stream --quiet 2>&1)
rc=$?
if [ $rc -eq 1 ] && ! printf '%s' "$out" | grep -q "first divergences" && printf '%s' "$out" | grep -q "VERDICT: DRIFT"; then
  pass=$((pass + 1)); echo "ok   T12.quiet"
else
  fail=$((fail + 1)); echo "FAIL T12.quiet (rc=$rc)"; printf '%s\n' "$out" | sed 's/^/       | /'
fi

rm -f /tmp/parity-selftest.$$.*

echo
echo "selftest: $pass passed, $fail failed"
[ "$fail" -eq 0 ]
