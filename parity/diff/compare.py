#!/usr/bin/env python3
"""
Serum parity diff — compare two pi-schema JSONL event streams.

Thin wrapper: parity/diff_baseline.sh. Dependency-light on purpose: python3
stdlib only (json, re, argparse), so the harness runs on any checkout at demo
time without the blood toolchain.

Modes
-----
--strict  Line-by-line comparison after normalization. Paired lines must be
          field-for-field equal; extra lines on either side are reported.
--stream  Streaming parity: consecutive *_delta events collapse into one
          logical event, text/thinking/toolcall-args are reassembled per
          (assistant-message, contentIndex, kind) and compared as final
          strings. Delta segmentation is ignored; event-type sequence, tool
          names/args, stopReason/rawStopReason and usage still compare
          exactly. Also runs a per-stream internal consistency check
          (delta reassembly must equal the terminal *_end content).

Normalization (volatile fields masked independently per file)
-------------------------------------------------------------
  timestamp (epoch ms and ISO)      -> <ts>
  durationMs, wall_time_seconds     -> <dur>
  cwd keys                          -> <cwd>
  id / toolCallId / responseId      -> #k   sequential per file, first-seen
                                       #0; repeated ids keep their placeholder,
                                       so cross-references still align
  local absolute paths (/tmp, /private/tmp, /Users, /var, /home, /opt, /etc)
                                    -> <path>
  model/gateway ids (--mask-model)  -> <model>   keys "model"/"gateway_model"
                                       plus the same id string embedded in text

Compared exactly: text/thinking/toolcall content, event types, event order,
usage numbers, tool names, tool arguments, stopReason/rawStopReason, tool
execution results, isError, aborted, willRetry, version, contentIndex.

Baseline files may carry a `# pi baseline` header block; everything before the
first JSON-parseable line is skipped.

Exit codes: 0 parity (no divergence), 1 drift, 2 error/usage.
"""

import argparse
import json
import os
import re
import sys

TS_KEYS = {"timestamp"}
DUR_KEYS = {"durationMs", "wall_time_seconds"}
ID_KEYS = {"id", "toolCallId", "responseId"}
CWD_KEYS = {"cwd"}
MODEL_KEYS = {"model", "gateway_model"}
USAGE_SEGS = {"usage", "cost"}
VOLATILE_LEAF_KEYS = TS_KEYS | DUR_KEYS | ID_KEYS | CWD_KEYS | MODEL_KEYS

DELTA_KINDS = {"thinking_delta", "text_delta", "toolcall_delta"}
TERMINAL_KINDS = {"thinking_end", "text_end", "toolcall_end"}

# Machine-local absolute paths (pi ran under /tmp/serum-pi-cwd etc.; serum will
# run from the repo checkout). Embedded in system-prompt sections and tool
# output, so mask them inside string values too.
LOCAL_PATH_RE = re.compile(
    r"(?:/private)?/(?:tmp|Users|var|home|opt|etc)(?:/[^\s\"'<>|;:)\]}]+)*"
)

MISSING = object()


def die(msg, code=2):
    sys.stderr.write("diff_baseline: %s\n" % msg)
    sys.exit(code)


# --------------------------------------------------------------------------
# normalization
# --------------------------------------------------------------------------


class Normalizer:
    """Per-file normalizer: id placeholders are scoped to one file."""

    def __init__(self, mask_model=False):
        self.mask_model = mask_model
        self.idmap = {}
        self.model_vals = set()

    def collect_models(self, obj):
        if isinstance(obj, dict):
            for k, v in obj.items():
                if k in MODEL_KEYS and isinstance(v, str):
                    self.model_vals.add(v)
                self.collect_models(v)
        elif isinstance(obj, list):
            for v in obj:
                self.collect_models(v)

    def _map_id(self, v):
        s = str(v)
        if s not in self.idmap:
            self.idmap[s] = "#%d" % len(self.idmap)
        return self.idmap[s]

    def norm(self, obj):
        if self.mask_model:
            self.collect_models(obj)
        return self._walk(obj, None)

    def _walk(self, node, key):
        if isinstance(node, dict):
            return {k: self._walk(v, k) for k, v in node.items()}
        if isinstance(node, list):
            return [self._walk(v, key) for v in node]
        if key in TS_KEYS:
            return "<ts>"
        if key in DUR_KEYS:
            return "<dur>"
        if key in CWD_KEYS:
            return "<cwd>"
        if key in ID_KEYS:
            return self._map_id(node)
        if isinstance(node, str):
            if self.mask_model:
                for v in sorted(self.model_vals, key=len, reverse=True):
                    node = node.replace(v, "<model>")
            return LOCAL_PATH_RE.sub("<path>", node)
        return node


# --------------------------------------------------------------------------
# loading
# --------------------------------------------------------------------------


def load_stream(path):
    """Parse a JSONL stream. Returns {path, events:[(lineno, obj)], skipped}."""
    if not os.path.isfile(path):
        die("no such file: %s" % path)
    events = []
    skipped = 0
    with open(path, encoding="utf-8") as f:
        for i, raw in enumerate(f, 1):
            s = raw.strip()
            if not s:
                skipped += 1
                continue
            try:
                obj = json.loads(s)
            except json.JSONDecodeError as e:
                if events:
                    die("%s:%d: expected JSONL event, got %r (%s)" % (path, i, s[:60], e))
                skipped += 1  # baseline header block
                continue
            events.append((i, obj))
    if not events:
        die("%s: no JSONL events found" % path)
    return {"path": path, "events": events, "skipped": skipped}


# --------------------------------------------------------------------------
# divergence records
# --------------------------------------------------------------------------


def fmt(v, width=76):
    if v is MISSING:
        return "(absent)"
    if isinstance(v, str):
        s = json.dumps(v, ensure_ascii=False)
    else:
        s = json.dumps(v, ensure_ascii=False, separators=(",", ":"))
    if len(s) > width:
        s = s[: width - 1] + "…"
    return s


def leaf_key(path):
    seg = re.split(r"[.\[]", path.lstrip("."))
    for s in reversed(seg):
        s = s.rstrip("]")
        if s:
            return s
    return ""


def div(cls, path, la, lb, a, b, note=""):
    return {"cls": cls, "path": path, "la": la, "lb": lb, "a": a, "b": b, "note": note}


def span_lines(lines):
    lines = sorted(lines)
    return str(lines[0]) if len(lines) == 1 else "%d-%d" % (lines[0], lines[-1])


def line_num(v):
    """Sort key for divergence line refs: int, '20-29' span, or None."""
    if v is None:
        return 0
    if isinstance(v, int):
        return v
    m = re.match(r"L?(\d+)", str(v))
    return int(m.group(1)) if m else 0


# --------------------------------------------------------------------------
# tree walker (strict mode, and per-event field comparison in stream mode)
# --------------------------------------------------------------------------


def walk_diff(a, b, path, la, lb, divs, in_usage):
    if isinstance(a, dict) and isinstance(b, dict):
        for k in sorted(set(a) | set(b), key=str):
            ap = "%s.%s" % (path, k)
            av = a.get(k, MISSING)
            bv = b.get(k, MISSING)
            if av is MISSING or bv is MISSING:
                divs.append(
                    div(
                        "content",
                        ap,
                        la,
                        lb,
                        fmt(av),
                        fmt(bv),
                        note="key present in A only" if bv is MISSING else "key present in B only",
                    )
                )
                continue
            walk_diff(av, bv, ap, la, lb, divs, in_usage or k in USAGE_SEGS)
    elif isinstance(a, list) and isinstance(b, list):
        for i in range(max(len(a), len(b))):
            ap = "%s[%d]" % (path, i)
            if i < len(a) and i < len(b):
                walk_diff(a[i], b[i], ap, la, lb, divs, in_usage)
            else:
                divs.append(
                    div(
                        "content",
                        ap,
                        la,
                        lb,
                        fmt(a[i]) if i < len(a) else fmt(MISSING),
                        fmt(b[i]) if i < len(b) else fmt(MISSING),
                        note="element present in A only" if i >= len(b) else "element present in B only",
                    )
                )
    else:
        if type(a) is not type(b) and not (
            isinstance(a, (int, float)) and isinstance(b, (int, float)) and not isinstance(a, bool) and not isinstance(b, bool)
        ):
            divs.append(div("structural", path, la, lb, fmt(a), fmt(b), note="type mismatch"))
            return
        if a != b:
            cls = "usage" if in_usage else ("volatile" if leaf_key(path) in VOLATILE_LEAF_KEYS else "content")
            divs.append(div(cls, path, la, lb, fmt(a), fmt(b)))


# --------------------------------------------------------------------------
# strict mode
# --------------------------------------------------------------------------


def compare_strict(sa, sb, mask_model):
    # one normalizer per file: id placeholders (#k) are scoped per stream
    nza = Normalizer(mask_model)
    nzb = Normalizer(mask_model)
    na = [(ln, nza.norm(obj)) for ln, obj in sa["events"]]
    nb = [(ln, nzb.norm(obj)) for ln, obj in sb["events"]]

    divs = []
    n = min(len(na), len(nb))
    for i in range(n):
        (la, a), (lb, b) = na[i], nb[i]
        walk_diff(a, b, "", la, lb, divs, False)
    if len(na) > n:
        divs.append(
            div(
                "structural",
                ".events",
                na[n][0],
                na[-1][0],
                "%d events" % len(na),
                "%d events" % len(nb),
                note="A has %d trailing event(s) with no B counterpart" % (len(na) - n),
            )
        )
    if len(nb) > n:
        divs.append(
            div(
                "structural",
                ".events",
                nb[n][0],
                nb[-1][0],
                "%d events" % len(na),
                "%d events" % len(nb),
                note="B has %d trailing event(s) with no A counterpart" % (len(nb) - n),
            )
        )
    divs.sort(key=lambda d: (line_num(d["la"]), line_num(d["lb"])))
    return divs, {"mode": "strict", "events_a": len(na), "events_b": len(nb)}


# --------------------------------------------------------------------------
# stream mode
# --------------------------------------------------------------------------


def ev_label(ev):
    t = ev.get("type")
    if t == "message_update":
        aev = ev.get("assistantMessageEvent") or {}
        return "message_update:%s" % aev.get("type")
    return str(t)


def build_stream(stream, mask_model):
    """Normalize + collapse delta runs + reassemble content per stream.

    Returns dict with:
      logical  - list of records; events carry {kind:"event", label, lines, obj};
                 delta runs carry {kind:"run", label, lines, contentIndex, msg}
      reasm    - (msg_ordinal, contentIndex, kind) -> reassembled text + span
      terms    - terminal *_end events for the internal consistency check
    """
    nz = Normalizer(mask_model)
    nev = [(ln, nz.norm(obj)) for ln, obj in stream["events"]]

    logical = []
    reasm = {}
    terms = []
    msg_ord = 0  # current assistant-message ordinal
    run = None

    for ln, ev in nev:
        label = ev_label(ev)
        aev = ev.get("assistantMessageEvent") if ev.get("type") == "message_update" else None

        if ev.get("type") == "message_start" and (ev.get("message") or {}).get("role") == "assistant":
            msg_ord += 1

        if aev is not None and aev.get("type") in DELTA_KINDS:
            kind = aev["type"]
            if run is not None and run["dkind"] == kind:
                run["lines"].append(ln)
                run["pieces"].append(aev.get("delta") or "")
                continue
            run = {
                "kind": "run",
                "label": "message_update:%s" % kind,
                "lines": [ln],
                "pieces": [aev.get("delta") or ""],
                "contentIndex": aev.get("contentIndex"),
                "msg": msg_ord,
                "dkind": kind,
            }
            logical.append(run)
            continue

        run = None
        logical.append({"kind": "event", "label": label, "lines": [ln], "obj": ev})

        if aev is not None and aev.get("type") in TERMINAL_KINDS:
            terms.append(
                {
                    "msg": msg_ord,
                    "contentIndex": aev.get("contentIndex"),
                    "dkind": aev["type"][: -len("_end")],
                    "lines": [ln],
                    "content": aev.get("content"),
                }
            )

    for r in logical:
        if r["kind"] == "run":
            r["text"] = "".join(r["pieces"])
            key = (r["msg"], r["contentIndex"], r["dkind"])
            r["reasm_key"] = key
            if key not in reasm:
                reasm[key] = r
            else:
                # non-consecutive deltas for the same block: keep both, flag later
                reasm[key + ("#dup",)] = r

    return {
        "path": stream["path"],
        "logical": logical,
        "reasm": reasm,
        "terms": terms,
        "events": nev,
    }


def compare_stream(va, vb):
    divs = []
    la, lb = va["logical"], vb["logical"]

    n = min(len(la), len(lb))
    for i in range(n):
        ra, rb = la[i], lb[i]
        if ra["label"] != rb["label"]:
            divs.append(
                div(
                    "structural",
                    ".event[%d]" % i,
                    ra["lines"][0],
                    rb["lines"][0],
                    ra["label"],
                    rb["label"],
                    note="event type/order divergence",
                )
            )
            continue
        if ra["kind"] == "run" or rb["kind"] == "run":
            # delta runs: compare contentIndex + reassembled text only
            if ra["contentIndex"] != rb["contentIndex"]:
                divs.append(
                    div(
                        "structural",
                        ".event[%d].contentIndex" % i,
                        span_lines(ra["lines"]),
                        span_lines(rb["lines"]),
                        fmt(ra["contentIndex"]),
                        fmt(rb["contentIndex"]),
                        note="content block index divergence",
                    )
                )
            if ra.get("text") != rb.get("text"):
                divs.append(
                    div(
                        "content",
                        ".event[%d].%s[reassembled]" % (i, ra["dkind"]),
                        span_lines(ra["lines"]),
                        span_lines(rb["lines"]),
                        fmt(ra.get("text")),
                        fmt(rb.get("text")),
                        note="reassembled content differs (segmentation ignored)",
                    )
                )
            continue
        # plain event: full field comparison
        walk_diff(ra["obj"], rb["obj"], "", ra["lines"][0], rb["lines"][0], divs, False)

    if len(la) > n or len(lb) > n:
        divs.append(
            div(
                "structural",
                ".events",
                la[n]["lines"][0] if len(la) > n else None,
                lb[n]["lines"][0] if len(lb) > n else None,
                "%d logical events" % len(la),
                "%d logical events" % len(lb),
                note="trailing logical events with no counterpart (after delta collapsing)",
            )
        )

    # content blocks present in one stream only
    keys_a = {k for k in va["reasm"] if k[-1] != "#dup"}
    keys_b = {k for k in vb["reasm"] if k[-1] != "#dup"}
    for k in sorted(keys_a - keys_b, key=str):
        r = va["reasm"][k]
        divs.append(
            div(
                "structural",
                ".contentBlock%s" % (k,),
                span_lines(r["lines"]),
                None,
                fmt(r.get("text")),
                fmt(MISSING),
                note="content block in A only (msg %s, contentIndex %s, %s)" % (k[0], k[1], k[2]),
            )
        )
    for k in sorted(keys_b - keys_a, key=str):
        r = vb["reasm"][k]
        divs.append(
            div(
                "structural",
                ".contentBlock%s" % (k,),
                None,
                span_lines(r["lines"]),
                fmt(MISSING),
                fmt(r.get("text")),
                note="content block in B only (msg %s, contentIndex %s, %s)" % (k[0], k[1], k[2]),
            )
        )

    # internal consistency: reassembled deltas must equal terminal *_end content
    for view, tag in ((va, "A"), (vb, "B")):
        for t in view["terms"]:
            if t["content"] is None:
                continue  # toolcall_end carries a parsed object, not raw text
            r = view["reasm"].get((t["msg"], t["contentIndex"], t["dkind"] + "_delta"))
            if r is None:
                if t["content"] != "":
                    divs.append(
                        div(
                            "internal",
                            ".%s.%s_end.content[consistency]" % (tag, t["dkind"]),
                            span_lines(t["lines"]),
                            None,
                            fmt(t["content"]),
                            fmt(MISSING),
                            note="terminal content with no preceding deltas",
                        )
                    )
                continue
            if r.get("text") != t["content"]:
                divs.append(
                    div(
                        "internal",
                        ".%s.%s_end.content[consistency]" % (tag, t["dkind"]),
                        span_lines(t["lines"]),
                        None,
                        fmt(t["content"]),
                        fmt(r.get("text")),
                        note="deltas do not reassemble to the terminal content within one stream",
                    )
                )

    divs.sort(key=lambda d: (line_num(d["la"]), line_num(d["lb"])))
    blocks = len(keys_a) + len(keys_b)
    return divs, {
        "mode": "stream",
        "logical_a": len(la),
        "logical_b": len(lb),
        "content_blocks": blocks,
    }


# --------------------------------------------------------------------------
# reporting
# --------------------------------------------------------------------------

CLASS_ORDER = ["structural", "content", "usage", "volatile", "internal"]
CLASS_MEANING = {
    "structural": "event type/order/shape mismatch",
    "content": "text/thinking/args/prompt content differs",
    "usage": "token/cost numbers differ",
    "volatile": "masked field still differs (masking gap)",
    "internal": "stream internally inconsistent (deltas vs terminal content)",
}


def render_report(sa, sb, divs, stats, max_divs, as_json, quiet=False):
    if as_json:
        out = {
            "mode": stats["mode"],
            "a": {"path": sa["path"], "events": len(sa["events"]), "skipped_header_lines": sa["skipped"]},
            "b": {"path": sb["path"], "events": len(sb["events"]), "skipped_header_lines": sb["skipped"]},
            "stats": stats,
            "divergences_total": len(divs),
            "by_class": {c: sum(1 for d in divs if d["cls"] == c) for c in CLASS_ORDER},
            "first": [
                {k: d[k] for k in ("cls", "path", "la", "lb", "a", "b", "note")}
                for d in divs[:max_divs]
            ],
            "verdict": "PARITY" if not divs else "DRIFT",
            "exit": 0 if not divs else 1,
        }
        json.dump(out, sys.stdout, indent=2, ensure_ascii=False)
        sys.stdout.write("\n")
        return out["exit"]

    w = sys.stdout.write
    w("serum parity diff\n")
    w("  mode:  %s\n" % stats["mode"])
    w("  A:     %s  (%d events, %d header/blank lines skipped)\n" % (sa["path"], len(sa["events"]), sa["skipped"]))
    w("  B:     %s  (%d events, %d header/blank lines skipped)\n" % (sb["path"], len(sb["events"]), sb["skipped"]))
    w("  masking: ids/timestamps/durations/cwd paths (per-file); model ids only with --mask-model\n")

    if divs and not quiet:
        w("\nfirst divergences (%d of %d shown):\n" % (min(max_divs, len(divs)), len(divs)))
        for i, d in enumerate(divs[:max_divs], 1):
            la = ("A:%s" % d["la"]) if d["la"] else "A:-"
            lb = ("B:%s" % d["lb"]) if d["lb"] else "B:-"
            w("  %2d. [%s] %s vs %s  %s\n" % (i, d["cls"], la, lb, d["path"]))
            if d["note"]:
                w("      %s\n" % d["note"])
            w("      A: %s\n" % d["a"])
            w("      B: %s\n" % d["b"])
        if len(divs) > max_divs:
            w("  … %d more (raise with --max)\n" % (len(divs) - max_divs))
    else:
        if not divs:
            w("\nno divergences.\n")
        elif quiet:
            w("\n(divergence list hidden by --quiet)\n")

    w("\nsummary:\n")
    w("  | class        | count | meaning                                    |\n")
    w("  |--------------|-------|--------------------------------------------|\n")
    for c in CLASS_ORDER:
        n = sum(1 for d in divs if d["cls"] == c)
        w("  | %-12s | %5d | %-42s |\n" % (c, n, CLASS_MEANING[c]))
    if stats["mode"] == "stream":
        w(
            "\n  logical events: A=%d B=%d (delta runs collapsed); content blocks compared: %d\n"
            % (stats["logical_a"], stats["logical_b"], stats["content_blocks"])
        )
    else:
        w("\n  paired lines compared: %d\n" % min(stats["events_a"], stats["events_b"]))

    verdict = "PARITY" if not divs else "DRIFT"
    w("\nVERDICT: %s — %d divergence(s)  (exit %d)\n" % (verdict, len(divs), 0 if not divs else 1))
    return 0 if not divs else 1


# --------------------------------------------------------------------------
# CLI
# --------------------------------------------------------------------------


def resolve_baseline(arg, baseline_name):
    """Baseline may be a file or a directory (pick a member with --baseline)."""
    if os.path.isdir(arg):
        if baseline_name:
            cand = os.path.join(arg, baseline_name)
            if os.path.isfile(cand):
                return cand
            # also allow paths relative to the dir (e.g. --baseline sub/x.txt)
            cand2 = os.path.normpath(os.path.join(arg, baseline_name))
            if os.path.isfile(cand2):
                return cand2
            die("no baseline %r inside %s" % (baseline_name, arg))
        members = sorted(
            e.name
            for e in os.scandir(arg)
            if e.is_file() and (e.name.endswith(".txt") or e.name.endswith(".jsonl"))
        )
        if len(members) == 1:
            return os.path.join(arg, members[0])
        die(
            "%s is a directory with %d baseline candidates (%s); pass --baseline NAME"
            % (arg, len(members), ", ".join(members))
        )
    return arg


def main(argv=None):
    p = argparse.ArgumentParser(
        prog="diff_baseline.sh",
        description="Diff a serum JSONL event stream against a pi baseline (strict or streaming-parity mode).",
        add_help=True,
    )
    p.add_argument("serum", help="serum JSONL stream (pi --mode json schema)")
    p.add_argument("baseline", help="pi baseline file, or directory (use --baseline to pick a member)")
    mode = p.add_mutually_exclusive_group()
    mode.add_argument("--strict", action="store_true", help="line-by-line compare after normalization (default)")
    mode.add_argument("--stream", action="store_true", help="streaming parity: collapse delta runs, compare reassembled content")
    p.add_argument("--mask-model", action="store_true", help="mask model/gateway ids (keys + embedded id strings)")
    p.add_argument("--baseline", dest="pick", metavar="NAME", help="which baseline member to use when the baseline arg is a directory")
    p.add_argument("--max", type=int, default=10, metavar="N", help="show first N divergences (default 10)")
    p.add_argument("--quiet", action="store_true", help="summary + verdict only")
    p.add_argument("--json", action="store_true", dest="as_json", help="machine-readable verdict on stdout")
    args = p.parse_args(argv)

    if args.strict and args.stream:
        p.error("--strict and --stream are mutually exclusive")

    a_path = args.serum
    b_path = resolve_baseline(args.baseline, args.pick)
    sa = load_stream(a_path)
    sb = load_stream(b_path)

    if args.stream:
        va = build_stream(sa, args.mask_model)
        vb = build_stream(sb, args.mask_model)
        divs, stats = compare_stream(va, vb)
    else:
        divs, stats = compare_strict(sa, sb, args.mask_model)

    if args.quiet and not args.as_json:
        return render_report(sa, sb, divs, stats, args.max, args.as_json, quiet=True)
    return render_report(sa, sb, divs, stats, args.max, args.as_json, quiet=args.quiet)


if __name__ == "__main__":
    sys.exit(main())
