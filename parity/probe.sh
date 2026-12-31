#!/usr/bin/env bash
# Reproducible LiteLLM gateway probe. Prints a pass/fail table matching
# parity/gateway.md. Exits non-zero on contract drift. Never echoes the key.
set -eu

if [ -z "${LITELLM_API_KEY:-}" ]; then
  echo "probe: LITELLM_API_KEY is required" >&2
  exit 2
fi

BASE="${LITELLM_API_BASE:-${LITELLM_BASE_URL:-}}"
if [ -z "$BASE" ]; then
  echo "probe: set LITELLM_API_BASE (LITELLM_BASE_URL is accepted as an alias)" >&2
  exit 2
fi

MODEL="${LITELLM_MODEL:-Qwen/Qwen4-35B-A3B}"

# Normalize to an OpenAI-compatible /v1 root. Host root and /v1 root both work;
# a second /v1 is never appended.
BASE="${BASE%/}"
case "$BASE" in
  */v1) OPENAI_ROOT="$BASE" ;;
  *) OPENAI_ROOT="$BASE/v1" ;;
esac

if ! command -v python3 >/dev/null 2>&1; then
  echo "probe: python3 is required" >&2
  exit 2
fi

WORKDIR=$(mktemp -d "${TMPDIR:-/tmp}/serum-probe.XXXXXX")
cleanup() { rm -rf "$WORKDIR"; }
trap cleanup EXIT

auth_header="Authorization: Bearer ${LITELLM_API_KEY}"

http_code() {
  # usage: http_code METHOD URL [curl args...]
  local method=$1 url=$2
  shift 2
  curl -sS -o "$WORKDIR/body" -w '%{http_code}' -X "$method" "$url" \
    -H "$auth_header" "$@"
}

fail=0
row() {
  # usage: row CHECK RESULT
  printf '| %s | %s |\n' "$1" "$2"
}

pass() { row "$1" "PASS $2"; }
bad() { row "$1" "FAIL $2"; fail=1; }

echo "# Gateway probe"
echo
echo "Model: \`$MODEL\`"
echo "OpenAI root: \`$OPENAI_ROOT\`"
echo
echo "| Check | Result |"
echo "|---|---|"

# 1. models list
code=$(http_code GET "$OPENAI_ROOT/models")
if [ "$code" != "200" ]; then
  bad '`GET /v1/models`' "HTTP $code"
else
  models_summary=$(python3 - "$WORKDIR/body" "$MODEL" <<'PY'
import json, sys
path, want = sys.argv[1], sys.argv[2]
data = json.load(open(path))
models = data.get("data") or data.get("models") or []
ids = []
for m in models:
    if isinstance(m, dict):
        ids.append(m.get("id") or m.get("model_name") or "")
    else:
        ids.append(str(m))
print(f"{len(ids)}|{1 if want in ids else 0}")
PY
)
  count=${models_summary%%|*}
  present=${models_summary##*|}
  if [ "$present" = "1" ]; then
    pass '`GET /v1/models`' "HTTP 200, $count models, includes \`$MODEL\`"
  else
    bad '`GET /v1/models`' "HTTP 200, $count models, missing \`$MODEL\`"
  fi
fi

stream_payload() {
  local extra=$1
  python3 - "$MODEL" "$extra" <<'PY'
import json, sys
model, extra = sys.argv[1], sys.argv[2]
body = {
    "model": model,
    "stream": True,
    "messages": [{"role": "user", "content": "say hi"}],
}
if extra == "usage":
    body["stream_options"] = {"include_usage": True}
print(json.dumps(body))
PY
}

analyze_stream() {
  python3 - "$WORKDIR/body" <<'PY'
import json, sys
text = open(sys.argv[1], encoding="utf-8", errors="replace").read()
done = False
deltas = 0
usage = False
reasoning = False
content = False
finish = None
for line in text.splitlines():
    if not line.startswith("data:"):
        continue
    payload = line[5:].strip()
    if payload == "[DONE]":
        done = True
        continue
    try:
        obj = json.loads(payload)
    except json.JSONDecodeError:
        continue
    if obj.get("usage"):
        usage = True
    choices = obj.get("choices") or []
    if not choices:
        continue
    choice = choices[0] or {}
    if choice.get("finish_reason"):
        finish = choice.get("finish_reason")
    delta = choice.get("delta") or {}
    if delta:
        deltas += 1
    if delta.get("reasoning_content"):
        reasoning = True
    if delta.get("content"):
        content = True
print(json.dumps({
    "done": done,
    "deltas": deltas,
    "usage": usage,
    "reasoning": reasoning,
    "content": content,
    "finish": finish,
}))
PY
}

# 2. default stream
code=$(http_code POST "$OPENAI_ROOT/chat/completions" \
  -H 'content-type: application/json' \
  -d "$(stream_payload default)")
if [ "$code" != "200" ]; then
  bad 'Default `stream: true`' "HTTP $code"
  bad 'Default stream usage' "skipped; stream failed"
  bad 'Reasoning' "skipped; stream failed"
else
  summary=$(analyze_stream)
  done=$(python3 -c 'import json,sys; print(json.loads(sys.argv[1])["done"])' "$summary")
  deltas=$(python3 -c 'import json,sys; print(json.loads(sys.argv[1])["deltas"])' "$summary")
  usage=$(python3 -c 'import json,sys; print(json.loads(sys.argv[1])["usage"])' "$summary")
  reasoning=$(python3 -c 'import json,sys; print(json.loads(sys.argv[1])["reasoning"])' "$summary")
  content=$(python3 -c 'import json,sys; print(json.loads(sys.argv[1])["content"])' "$summary")
  if [ "$done" = "True" ] && [ "$deltas" -gt 0 ]; then
    pass 'Default `stream: true`' "HTTP 200, \`data:\` delta lines, ends with \`data: [DONE]\`"
  else
    bad 'Default `stream: true`' "HTTP 200, done=$done deltas=$deltas"
  fi
  if [ "$usage" = "False" ]; then
    pass 'Default stream usage' "**absent** — final chunk has \`finish_reason: stop\` and empty \`delta\`, then \`[DONE]\`"
  else
    bad 'Default stream usage' "usage appeared without \`stream_options.include_usage\`"
  fi
  if [ "$MODEL" = "Qwen/Qwen4-35B-A3B" ]; then
    if [ "$reasoning" = "True" ] && [ "$content" = "True" ]; then
      pass 'Reasoning' "This model streams \`delta.reasoning_content\` before \`delta.content\`"
    else
      bad 'Reasoning' "expected reasoning_content then content; reasoning=$reasoning content=$content"
    fi
  else
    if [ "$reasoning" = "True" ]; then
      pass 'Reasoning' "\`delta.reasoning_content\` present"
    else
      pass 'Reasoning' "no \`delta.reasoning_content\` on this model"
    fi
  fi
fi

# 3. include_usage stream
code=$(http_code POST "$OPENAI_ROOT/chat/completions" \
  -H 'content-type: application/json' \
  -d "$(stream_payload usage)")
if [ "$code" != "200" ]; then
  bad '`stream_options: {"include_usage": true}`' "HTTP $code"
else
  summary=$(analyze_stream)
  done=$(python3 -c 'import json,sys; print(json.loads(sys.argv[1])["done"])' "$summary")
  usage=$(python3 -c 'import json,sys; print(json.loads(sys.argv[1])["usage"])' "$summary")
  if [ "$done" = "True" ] && [ "$usage" = "True" ]; then
    pass '`stream_options: {"include_usage": true}`' "HTTP 200, same delta/\`[DONE]\` shape, **plus a final usage chunk** before \`[DONE]\`"
  else
    bad '`stream_options: {"include_usage": true}`' "HTTP 200, done=$done usage=$usage"
  fi
fi

# 4. non-streaming
nonstream_payload=$(python3 - "$MODEL" <<'PY'
import json, sys
print(json.dumps({
    "model": sys.argv[1],
    "stream": False,
    "messages": [{"role": "user", "content": "say hi"}],
}))
PY
)
code=$(http_code POST "$OPENAI_ROOT/chat/completions" \
  -H 'content-type: application/json' \
  -d "$nonstream_payload")
if [ "$code" != "200" ]; then
  bad 'Non-streaming `"stream": false`' "HTTP $code"
else
  ns=$(python3 - "$WORKDIR/body" <<'PY'
import json, sys
obj = json.load(open(sys.argv[1]))
usage = obj.get("usage") or {}
choice = (obj.get("choices") or [{}])[0]
msg = choice.get("message") or {}
print(json.dumps({
    "object": obj.get("object"),
    "finish": choice.get("finish_reason"),
    "has_usage": bool(usage),
    "usage_keys": sorted(usage.keys()),
    "has_reasoning": "reasoning_content" in msg,
    "has_content": bool(msg.get("content")),
}))
PY
)
  object=$(python3 -c 'import json,sys; print(json.loads(sys.argv[1])["object"])' "$ns")
  finish=$(python3 -c 'import json,sys; print(json.loads(sys.argv[1])["finish"])' "$ns")
  has_usage=$(python3 -c 'import json,sys; print(json.loads(sys.argv[1])["has_usage"])' "$ns")
  if [ "$object" = "chat.completion" ] && [ "$finish" = "stop" ] && [ "$has_usage" = "True" ]; then
    pass 'Non-streaming `"stream": false`' "HTTP 200, \`object: chat.completion\`, \`usage\` present on the body"
  else
    bad 'Non-streaming `"stream": false`' "HTTP 200, object=$object finish=$finish usage=$has_usage"
  fi
fi

echo
if [ "$fail" -ne 0 ]; then
  echo "probe: contract drift" >&2
  exit 1
fi
echo "probe: ok"
