"""Compare options, caching and tokens through real Pi and Serum executables.

usage: python3 parity/reconcile_models.py --pi PATH --serum PATH [--only NAME]
"""

import argparse
import http.server
import json
import os
from pathlib import Path
import re
import subprocess
import tempfile
import threading

APIS = {"chat": "openai-completions", "responses": "openai-responses", "claude": "anthropic-messages"}
HEADERS = ["session_id", "session-id", "x-client-request-id", "x-session-affinity", "x-session-id", "anthropic-beta"]


class Provider(http.server.ThreadingHTTPServer):
    """Answers in the API that is asked for."""

    def __init__(self):
        self.asked = []
        super().__init__(("127.0.0.1", 0), Answer)


class Answer(http.server.BaseHTTPRequestHandler):
    def log_message(self, *_):
        pass

    def do_GET(self):
        self.send_error(404)

    def do_POST(self):
        body = json.loads(self.rfile.read(int(self.headers["Content-Length"])))
        number = len(self.server.asked) + 1
        self.server.asked.append((body, {name: self.headers[name] for name in HEADERS if self.headers[name]}))
        self.send_response(200)
        self.send_header("Content-Type", "text/event-stream")
        self.end_headers()
        kind = "chat" if "completions" in self.path else "responses" if "responses" in self.path else "claude"
        for event in getattr(self, "say_" + kind)(number):
            name = f"event: {event['type']}\n" if "type" in event else ""
            self.wfile.write(f"{name}data: {json.dumps(event)}\n\n".encode())
            self.wfile.flush()

    def say_chat(self, number):
        usage = {"prompt_tokens": 100, "completion_tokens": 7, "total_tokens": 9999,
                 "prompt_tokens_details": {"cached_tokens": 30, "cache_write_tokens": 20}}
        base = {"id": f"chat-{number}", "object": "chat.completion.chunk", "created": 1, "model": "served-model"}
        yield {**base, "choices": [{"index": 0, "delta": {"content": "hello"}, "finish_reason": None}], "usage": usage}
        yield {**base, "choices": [{"index": 0, "delta": {}, "finish_reason": "stop"}], "usage": usage}

    def say_responses(self, number):
        base = {"id": f"resp_{number}", "model": "served-model"}
        yield {"type": "response.created", "response": base}
        items = []
        for place, words in enumerate(["hello", "again"]):
            item = {"type": "message", "id": f"msg_{number}_{place}", "role": "assistant", "status": "completed",
                    "content": [{"type": "output_text", "text": words, "annotations": []}]}
            items.append(item)
        for place, item in enumerate(items):
            yield {"type": "response.output_item.added", "output_index": place, "item": {**item, "content": []}}
            yield {"type": "response.output_text.delta", "output_index": place, "content_index": 0, "delta": item["content"][0]["text"]}
            yield {"type": "response.output_item.done", "output_index": place, "item": item}
        yield {"type": "response.completed", "response": {**base, "status": "completed", "output": items,
               "usage": {"input_tokens": 100, "output_tokens": 7, "total_tokens": 107, "input_tokens_details": {"cached_tokens": 30}}}}

    def say_claude(self, number):
        yield {"type": "message_start", "message": {"id": f"msg_{number}", "model": "served-model", "usage": {
            "input_tokens": 50, "output_tokens": 1, "cache_read_input_tokens": 30, "cache_creation_input_tokens": 20}}}
        yield {"type": "content_block_start", "index": 0, "content_block": {"type": "text", "text": ""}}
        yield {"type": "content_block_delta", "index": 0, "delta": {"type": "text_delta", "text": "hello"}}
        yield {"type": "content_block_stop", "index": 0}
        yield {"type": "message_delta", "delta": {"stop_reason": "end_turn"}, "usage": {"output_tokens": 7}}
        yield {"type": "message_stop"}


class Seat:
    """One program in a home of its own."""

    def __init__(self, kind, binary, root, server):
        self.kind, self.binary, self.root, self.server = kind, binary, root, server
        self.agent = root / "agent"
        self.agent.mkdir()
        level = {"minimal": None, "low": "low", "medium": "medium", "high": "high", "xhigh": None, "max": None}
        many = {"id": "many", "reasoning": True, "contextWindow": 128000, "maxTokens": 8192}
        few = {**many, "id": "few", "thinkingLevelMap": level}
        base = f"http://127.0.0.1:{server.server_port}"
        providers = {name: {"baseUrl": base if name == "claude" else base + "/v1", "api": api, "apiKey": "fixture-only",
                            "models": [{**one, "compat": {"sendSessionAffinityHeaders": True}} if name != "responses" else one for one in (many, few)]}
                     for name, api in APIS.items()}
        (self.agent / "models.json").write_text(json.dumps({"providers": providers}))
        self.env = {key: os.environ[key] for key in ["PATH", "TERM"] if key in os.environ}
        self.env.update(HOME=str(root), PI_OFFLINE="1", PI_CODING_AGENT_DIR=str(self.agent), SERUM_CODING_AGENT_DIR=str(self.agent))

    def run(self, *args, **env):
        """Exit code, what it said, requests and final assistant messages of one prompt."""
        before = len(self.server.asked)
        done = subprocess.run([self.binary] + ([] if self.kind == "pi" else ["run"]) + ["--mode", "json", *args], cwd=self.root, env={**self.env, **env},
                              capture_output=True, text=True, timeout=30, stdin=subprocess.DEVNULL)
        replies = []
        for line in done.stdout.splitlines():
            event = json.loads(line) if line.startswith("{") else {}
            if event.get("type") == "message_end" and event["message"]["role"] == "assistant":
                replies.append(event["message"])
        return done, self.server.asked[before:], replies


def settled(text, seat):
    """Without what differs from run to run, and without the program's name."""
    text = text.replace(str(seat.root.resolve()), "ROOT").replace(str(seat.root), "ROOT")
    return re.sub(r"\x1b\[[0-9;]*m", "", text).strip()


def counted(reply):
    use = reply["usage"]
    assert use["totalTokens"] == use["input"] + use["output"] + use["cacheRead"] + use["cacheWrite"], use
    return [use[name] for name in ["input", "output", "cacheRead", "cacheWrite", "totalTokens"]]


def thinking(seat):
    out = {}
    for level in ["off", "minimal", "low", "medium", "high", "xhigh", "max"]:
        for model in ["chat/many", "chat/few", "chat/many:high"]:
            done, asked, _ = seat.run("--no-session", "--model", model, "--thinking", level, "hi")
            out[f"{model} {level}"] = [done.returncode, asked[0][0].get("reasoning_effort")]
    done, asked, _ = seat.run("--no-session", "--model", "chat/many", "--thinking", "silly", "hi")
    assert "silly" in done.stderr
    out["silly"] = [done.returncode, [body.get("reasoning_effort") for body, _ in asked]]
    return out


def conflicts(seat):
    out = {}
    pairs = [["--fork", "x", other] for other in ["--session=y", "--continue", "--no-session"]]
    pairs += [["--session-id", "x", other] for other in ["--session=y", "--continue"]]
    for first, value, other in pairs:
        extra = other.split("=")
        done, asked, _ = seat.run("--model", "chat/many", first, value, *extra, "hi")
        assert done.returncode != 0 and not asked, (first, other, done)
        said = settled(done.stderr, seat)
        assert first in said and extra[0] in said, (first, other, said)
        out[f"{first} {other}"] = "refused, both named, nobody asked"
    assert not list(seat.agent.glob("sessions/**/*.jsonl"))
    return out


def templates(seat):
    def prompt(*args):
        done, asked, _ = seat.run("--no-session", "--model", "chat/many", *args)
        assert done.returncode == 0, done.stderr
        text = asked[0][0]["messages"][-1]["content"]
        return text if isinstance(text, str) else text[0]["text"]
    (seat.agent / "prompts").mkdir()
    (seat.agent / "prompts" / "found.md").write_text("found says $1")
    (seat.root / "one.md").write_text("one says $1")
    (seat.root / "more").mkdir()
    for name in ["two", "three"]:
        (seat.root / "more" / f"{name}.md").write_text(f"{name} says $1")
    both = ["--prompt-template", "one.md", "--prompt-template", "more"]
    out = {}
    for name in ["one", "two", "three", "found"]:
        out[name] = [prompt(*both, f"/{name} hey"), prompt(*both, "-np", f"/{name} hey"), prompt("--no-prompt-templates", f"/{name} hey")]
    assert out["one"] == ["one says hey", "one says hey", "/one hey"]
    assert out["found"] == ["found says hey", "/found hey", "/found hey"]
    return out


def caching(seat):
    out = {}
    for api in APIS:
        for keep in ["short", "long"]:
            done, asked, _ = seat.run("--session-id", f"{api}-{keep}", "--model", f"{api}/many", "one", PI_CACHE_RETENTION=keep, SERUM_CACHE_RETENTION=keep)
            assert done.returncode == 0, done.stderr
            _, again, _ = seat.run("--session", f"{api}-{keep}", "--model", f"{api}/many", "two", PI_CACHE_RETENTION=keep, SERUM_CACHE_RETENTION=keep)
            shown = []
            for body, headers in asked + again:
                marks = json.dumps(body).count('"cache_control"')
                shown.append([body.get("prompt_cache_key"), body.get("prompt_cache_retention"), marks, headers])
            out[f"{api} {keep}"] = shown
            if api == "claude":
                assert all(marks > 0 and headers["x-session-affinity"] == f"{api}-{keep}" for _, _, marks, headers in shown), shown
            else:
                assert any(f"{api}-{keep}" in str(one) for one in shown[0]) and shown[0] == shown[1], shown
    return out


def replies(seat):
    out = {}
    for api in APIS:
        done, _, said = seat.run("--no-session", "--model", f"{api}/many", "hi")
        assert done.returncode == 0 and said[0]["responseId"].endswith("1" if not out else str(len(seat.server.asked))), said
        # Pi keeps the served model for these two. From Responses neither program does, though the server names it.
        served = None if api == "responses" else "served-model"
        assert said[0].get("responseModel") == served, (api, said[0])
        out[api] = [said[0].get("responseModel"), re.sub(r"\d+$", "N", said[0]["responseId"]), counted(said[0])]
    return out


CASES = {
    "thinking": thinking, "conflicts": conflicts, "templates": templates, "caching": caching, "replies": replies,
}


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--pi", required=True)
    parser.add_argument("--serum", required=True)
    parser.add_argument("--only", choices=list(CASES))
    options = parser.parse_args()
    wrong = []

    def compare(name):
        shown = {}
        for kind in ["pi", "serum"]:
            with Provider() as server, tempfile.TemporaryDirectory() as path:
                threading.Thread(target=server.serve_forever, daemon=True).start()
                try:
                    shown[kind] = CASES[name](Seat(kind, str(Path(getattr(options, kind)).absolute()), Path(path), server))
                except (AssertionError, KeyError, IndexError, StopIteration) as error:
                    shown[kind] = f"{kind}: {type(error).__name__} {error}"
                    wrong.append(name)
                finally:
                    server.shutdown()
        if json.dumps(shown["pi"]) == json.dumps(shown["serum"]) and name not in wrong:
            print("same", name)
        else:
            wrong.append(name)
            print("DIFFERENT", name, "\n  pi   ", json.dumps(shown["pi"]), "\n  serum", json.dumps(shown["serum"]))

    runs = [threading.Thread(target=compare, args=(name,)) for name in ([options.only] if options.only else CASES)]
    for one in runs:
        one.start()
    for one in runs:
        one.join()
    raise SystemExit(1 if wrong else 0)


if __name__ == "__main__":
    main()
