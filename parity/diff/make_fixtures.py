#!/usr/bin/env python3
"""
Regenerate parity/fixtures/*.jsonl from parity/pi-baseline/* (deterministic).

Fixtures:
  tool-use-resampled.jsonl — tool-use.txt re-run simulation: identical
    transcript, fresh random ids (session/response/toolCall), shifted
    timestamps and durations. Must diff CLEAN against tool-use.txt once
    volatile fields are masked.
  poem-rechunked.jsonl     — poem.txt with every thinking_delta/text_delta
    run re-segmented into fixed-size chunks. Same content, different token
    boundaries: --stream must pass, --strict must fail.
  model-variant.jsonl      — tool-use.txt with the gateway model id swapped
    for another one; clean only under --mask-model.
  tiny-a.jsonl/tiny-b.jsonl — handcrafted minimal pair: b differs from a in
    exactly one field (stopReason) plus all-volatile fields.

Usage: python3 parity/diff/make_fixtures.py
"""

import copy
import json
import os
import random
import re
from datetime import datetime, timedelta, timezone

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))
BASELINE = os.path.join(ROOT, "parity", "pi-baseline")
FIXTURES = os.path.join(ROOT, "parity", "fixtures")

DELTA_KINDS = {"thinking_delta", "text_delta", "toolcall_delta"}


def load_events(path):
    events = []
    with open(path, encoding="utf-8") as f:
        for raw in f:
            s = raw.strip()
            if not s:
                continue
            try:
                events.append(json.loads(s))
            except json.JSONDecodeError:
                continue  # header block
    return events


def dump_fixture(path, header, events):
    with open(path, "w", encoding="utf-8") as f:
        f.write("# %s\n\n" % header)
        for ev in events:
            f.write(json.dumps(ev, ensure_ascii=False, separators=(",", ":")) + "\n")
    print("wrote %s (%d events)" % (os.path.relpath(path, ROOT), len(events)))


def hex32(rng):
    return "%032x" % rng.getrandbits(128)


def new_uuid(rng):
    h = hex32(rng)
    return "%s-%s-7%s-%s-%s" % (h[:8], h[8:12], h[13:17], h[17:21], h[21:32])


def shift_iso(s):
    dt = datetime.strptime(s, "%Y-%m-%dT%H:%M:%S.%fZ").replace(tzinfo=timezone.utc)
    return (dt + timedelta(hours=1)).strftime("%Y-%m-%dT%H:%M:%S.%f")[:-3] + "Z"


# --------------------------------------------------------------------------
# 1. resampled tool-use: same transcript, fresh volatile fields
# --------------------------------------------------------------------------


def resample(obj, top_type, rng, idmap):
    if isinstance(obj, dict):
        out = {}
        for k, v in obj.items():
            if k == "id" and top_type == "session":
                out[k] = new_uuid(rng)
            elif k == "id":
                out[k] = idmap.setdefault("T:" + str(v), "chatcmpl-tool-" + hex32(rng))
            elif k == "responseId":
                out[k] = idmap.setdefault("R:" + str(v), "chatcmpl-" + hex32(rng))
            elif k == "toolCallId":
                out[k] = idmap.setdefault("T:" + str(v), "chatcmpl-tool-" + hex32(rng))
            elif k == "timestamp" and isinstance(v, str):
                out[k] = shift_iso(v)
            elif k == "timestamp":
                out[k] = v + 3_600_000  # +1h, epoch ms
            elif k == "durationMs":
                out[k] = v + rng.randint(1, 900)
            elif k == "wall_time_seconds":
                out[k] = 1 if v == 0 else v + 1
            else:
                out[k] = resample(v, top_type, rng, idmap)
        return out
    if isinstance(obj, list):
        return [resample(v, top_type, rng, idmap) for v in obj]
    return obj


def make_resampled():
    rng = random.Random(20261231)
    events = load_events(os.path.join(BASELINE, "tool-use.txt"))
    idmap = {}  # shared across events: repeated ids must map to one fresh id
    out = [resample(ev, ev.get("type"), rng, idmap) for ev in events]
    dump_fixture(
        os.path.join(FIXTURES, "tool-use-resampled.jsonl"),
        "fixture: pi-baseline/tool-use.txt resampled (fresh ids, +1h timestamps, new durations) — diff must be clean under masking",
        out,
    )


# --------------------------------------------------------------------------
# 2. rechunked poem: same deltas, different segmentation
# --------------------------------------------------------------------------


def make_rechunked(chunk_size=3):
    events = load_events(os.path.join(BASELINE, "poem.txt"))
    out = []
    run = None

    def flush(run):
        if run is None:
            return
        text = run["text"]
        for i in range(0, len(text), chunk_size):
            out.append(
                {
                    "type": "message_update",
                    "usage": copy.deepcopy(run["usage"]),
                    "assistantMessageEvent": {
                        "type": run["kind"],
                        "contentIndex": run["contentIndex"],
                        "delta": text[i : i + chunk_size],
                    },
                }
            )

    for ev in events:
        aev = ev.get("assistantMessageEvent") if ev.get("type") == "message_update" else None
        if aev is not None and aev.get("type") in DELTA_KINDS:
            if run is not None and run["kind"] == aev["type"]:
                run["text"] += aev.get("delta") or ""
            else:
                flush(run)
                run = {
                    "kind": aev["type"],
                    "contentIndex": aev.get("contentIndex"),
                    "usage": ev.get("usage"),
                    "text": aev.get("delta") or "",
                }
            continue
        flush(run)
        run = None
        out.append(ev)
    flush(run)

    dump_fixture(
        os.path.join(FIXTURES, "poem-rechunked.jsonl"),
        "fixture: pi-baseline/poem.txt with delta runs re-segmented into %d-char chunks — --stream clean, --strict drift" % chunk_size,
        out,
    )


# --------------------------------------------------------------------------
# 3. model variant: swap the gateway model id
# --------------------------------------------------------------------------


def make_model_variant():
    src = os.path.join(BASELINE, "tool-use.txt")
    with open(src, encoding="utf-8") as f:
        text = f.read()
    text = text.replace("Qwen/Qwen4-35B-A3B", "other/model-9000")
    dst = os.path.join(FIXTURES, "model-variant.jsonl")
    with open(dst, "w", encoding="utf-8") as f:
        f.write("# fixture: tool-use.txt with gateway model id swapped — clean only under --mask-model\n")
        f.write(text[text.index('{"type":') :])
    print("wrote %s" % os.path.relpath(dst, ROOT))


# --------------------------------------------------------------------------
# 4. tiny handcrafted pair
# --------------------------------------------------------------------------

TINY_A = [
    {"type": "session", "version": 3, "id": "11111111-aaaa-7aaa-aaaa-aaaaaaaaaaaa", "timestamp": "2026-01-01T00:00:00.000Z", "cwd": "/tmp/tiny-a"},
    {"type": "agent_start"},
    {"type": "turn_start"},
    {"type": "message_start", "message": {"role": "assistant", "content": [], "api": "openai-completions", "provider": "litellm", "model": "tiny/model", "usage": {"input": 0, "output": 0, "totalTokens": 0}, "stopReason": "pending", "timestamp": 1000}},
    {"type": "message_update", "usage": {"input": 0, "output": 0, "totalTokens": 0}, "assistantMessageEvent": {"type": "text_start", "contentIndex": 0}},
    {"type": "message_update", "usage": {"input": 0, "output": 0, "totalTokens": 0}, "assistantMessageEvent": {"type": "text_delta", "contentIndex": 0, "delta": "he"}},
    {"type": "message_update", "usage": {"input": 0, "output": 0, "totalTokens": 0}, "assistantMessageEvent": {"type": "text_delta", "contentIndex": 0, "delta": "llo"}},
    {"type": "message_update", "usage": {"input": 0, "output": 0, "totalTokens": 0}, "assistantMessageEvent": {"type": "text_end", "contentIndex": 0, "content": "hello"}},
    {"type": "message_end", "message": {"role": "assistant", "content": [{"type": "text", "text": "hello"}], "stopReason": "stop", "timestamp": 2000, "durationMs": 5}},
    {"type": "turn_end", "message": {"role": "assistant", "content": [{"type": "text", "text": "hello"}], "stopReason": "stop", "timestamp": 2000, "durationMs": 5}, "toolResults": []},
    {"type": "agent_end", "messages": [], "willRetry": False},
    {"type": "agent_settled", "aborted": False},
]


def make_tiny_b():
    evs = copy.deepcopy(TINY_A)
    evs[0]["id"] = "22222222-bbbb-7bbb-bbbb-bbbbbbbbbbbb"  # fresh session id
    evs[0]["timestamp"] = "2026-01-01T01:00:00.000Z"  # shifted ISO
    evs[0]["cwd"] = "/tmp/tiny-b"  # different cwd
    evs[3]["message"]["timestamp"] = 9000  # shifted epoch ms
    evs[8]["message"]["stopReason"] = "error"  # THE real divergences (message_end + turn_end)
    evs[9]["message"]["stopReason"] = "error"
    evs[8]["message"]["durationMs"] = 77
    evs[9]["message"]["durationMs"] = 77
    dump_fixture(os.path.join(FIXTURES, "tiny-b.jsonl"), "fixture: tiny-a with fresh volatile fields + stopReason error (one real divergence)", evs)


def main():
    os.makedirs(FIXTURES, exist_ok=True)
    dump_fixture(os.path.join(FIXTURES, "tiny-a.jsonl"), "fixture: minimal handcrafted stream (control half of the tiny pair)", TINY_A)
    make_tiny_b()
    make_resampled()
    make_rechunked()
    make_model_variant()


if __name__ == "__main__":
    main()
