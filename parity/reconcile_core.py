"""Compare the core checklist fixtures through real Pi and Serum executables."""

import argparse
import http.server
import json
import os
from pathlib import Path
import subprocess
import tempfile
import threading

def tool(name, args):
    return {"tool_calls": [{"index": 0, "id": "call_fixture", "type": "function",
                            "function": {"name": name, "arguments": json.dumps(args)}}]}

def chunks(case):
    if case == "session":
        return [[({"content": f"answer {index}"}, None), ({}, "stop")] for index in range(8)]
    if case == "text":
        return [[({"reasoning_content": "think"}, None), ({"content": "hello "}, None),
                 ({"content": "world"}, None), ({}, "stop")]]
    if case.startswith("linear-"):
        count = int(case.split("-")[1])
        return [[({"content": "x" * 64}, None) for _ in range(count)] + [({}, "stop")]]
    if case in {"length", "write"}:
        return [[(tool("write", {"path": "side-effect.txt", "content": "executed"}), None),
                 ({}, "length" if case == "length" else "tool_calls")],
                [({"content": "fin"}, None), ({}, "stop")]]
    args = {} if case == "invalid" else {"path": 42 if case == "coerce" else "fixture.txt"}
    wanted = tool("unknown" if case == "unknown" else "read", args)
    return [[(wanted, None), ({}, "tool_calls")],
            [({"content": "fin"}, None), ({}, "stop")]]

def exercise(kind, binary, case, output):
    requests = []
    scripted = chunks(case)
    class Handler(http.server.BaseHTTPRequestHandler):
        def log_message(self, *_):
            pass
        def do_GET(self):
            self.send_error(404)
        def do_POST(self):
            body = json.loads(self.rfile.read(int(self.headers["Content-Length"])))
            index = len(requests)
            requests.append(body)
            if case == "error":
                self.send_response(400)
                self.send_header("Content-Type", "application/json")
                self.end_headers()
                self.wfile.write(b'{"error":{"message":"fixture error","type":"invalid_request_error"}}')
                return
            if index >= len(scripted):
                self.send_error(400, "Unexpected request")
                return
            self.send_response(200)
            self.send_header("Content-Type", "text/event-stream")
            self.end_headers()
            for number, (delta, reason) in enumerate(scripted[index]):
                item = {"id": "fixture", "object": "chat.completion.chunk", "created": 1,
                        "model": body["model"], "choices": [{"index": 0, "delta": delta, "finish_reason": reason}]}
                if case == "text" or case.startswith("linear-"):
                    item["usage"] = {"prompt_tokens": 17, "completion_tokens": number + 1, "total_tokens": number + 18}
                self.wfile.write(("data: " + json.dumps(item) + "\n\n").encode())
            self.wfile.write(b"data: [DONE]\n\n")
    with http.server.ThreadingHTTPServer(("127.0.0.1", 0), Handler) as server, tempfile.TemporaryDirectory() as path:
        root = Path(path)
        thread = threading.Thread(target=server.serve_forever, daemon=True)
        thread.start()
        agent = root / "agent"
        agent.mkdir()
        (root / "fixture.txt").write_text("fixture content\n")
        (root / "42").write_text("coerced path\n")
        config = {"providers": {"fixture": {"baseUrl": f"http://127.0.0.1:{server.server_port}/v1",
                  "api": "openai-completions", "apiKey": "fixture-only",
                  "models": [{"id": "fixture-model", "reasoning": True, "contextWindow": 128000, "maxTokens": 8192}]}}}
        (agent / "models.json").write_text(json.dumps(config))
        env = {key: os.environ[key] for key in ["PATH", "TERM"] if key in os.environ}
        env.update(HOME=str(root), PI_CODING_AGENT_DIR=str(agent), SERUM_CODING_AGENT_DIR=str(agent))
        cmd = ([binary] if kind == "pi" else [binary, "run"]) + [
            "--model", "fixture/fixture-model", "--mode", "json"]
        def run(*args, cwd=root):
            return subprocess.run(cmd + list(args), cwd=cwd, env=env, capture_output=True, text=True, timeout=15)
        try:
            if case == "session":
                def files():
                    return sorted(agent.glob("sessions/**/*.jsonl"))
                ephemeral = run("--no-session", "ephemeral")
                assert ephemeral.returncode == 0 and not files()
                oldest = run("older prompt")
                assert oldest.returncode == 0 and len(files()) == 1
                started = run("first prompt")
                assert started.returncode == 0 and len(files()) == 2
                original = next(path for path in files() if "first prompt" in path.read_text())
                session_id = json.loads(original.read_text().splitlines()[0])["id"]
                other = root / "other"
                other.mkdir()
                foreign = run("foreign prompt", cwd=other)
                assert foreign.returncode == 0 and len(files()) == 3
                unchanged = {path: path.read_bytes() for path in files() if path != original}
                continued = run("--continue", "second prompt")
                assert continued.returncode == 0 and len(files()) == 3
                assert "second prompt" in original.read_text()
                assert all(path.read_bytes() == value for path, value in unchanged.items())
                by_id = run("--session", session_id, "third prompt")
                assert by_id.returncode == 0 and len(files()) == 3
                by_path = run("--session", str(original), "fourth prompt")
                assert by_path.returncode == 0 and len(files()) == 3
                previous = {path: path.read_bytes() for path in files()}
                proc = run("--fork", session_id, "forked prompt")
                assert proc.returncode == 0 and len(files()) == 4
                forked = next(path for path in files() if path not in previous)
                assert forked.parent == original.parent
                assert all(path.read_bytes() == value for path, value in previous.items())
            else:
                proc = run("--no-session", "first prompt")
                side_effect = root / "side-effect.txt"
                if case == "write":
                    assert side_effect.read_text() == "executed"
                if case == "length":
                    assert not side_effect.exists()
        finally:
            server.shutdown()
        events = [json.loads(line) for line in proc.stdout.splitlines()]
        if output is not None:
            (output / f"{case}.{kind}.jsonl").write_text(proc.stdout)
            (output / f"{case}.{kind}.stderr").write_text(proc.stderr)
            (output / f"{case}.{kind}.requests.json").write_text(json.dumps(requests, indent=2))
        print(case, kind, proc.returncode, len(requests))
        return events, requests, proc.returncode


def of_type(events, name):
    return [event for event in events if event["type"] == name]


def message_shape(message):
    return {key: message[key] for key in ("role", "content", "stopReason") if key in message}


def check_events(events, case):
    starts = of_type(events, "agent_start")
    assert starts == [{"type": "agent_start"}]
    turns = of_type(events, "turn_end")
    assert len(of_type(events, "turn_start")) == len(turns)
    updates = [event["assistantMessageEvent"] for event in of_type(events, "message_update")]
    assert all(event["type"] not in {"start", "done", "error"} for event in updates)
    messages = of_type(events, "message_end")
    ended = [message_shape(event["message"]) for event in messages]
    assert [message_shape(event["message"])["role"] for event in of_type(events, "message_start")] == [
        message["role"] for message in ended
    ]
    tool_turns = [
        (message_shape(event["message"]), [message_shape(result) for result in event["toolResults"]])
        for event in turns
    ]
    assert [turn[0] for turn in tool_turns] == [m for m in ended if m["role"] == "assistant"]
    assert [result for _, results in tool_turns for result in results] == [
        m for m in ended if m["role"] == "toolResult"
    ]
    assert ended[-1]["stopReason"] == ("error" if case == "error" else "stop")
    if case == "text" or case.startswith("linear-"):
        usage = of_type(events, "message_update")
        assert all("message" not in event and "partial" not in event["assistantMessageEvent"] for event in usage)
        outputs = [event["usage"]["output"] for event in usage]
        assert outputs == sorted(outputs) and outputs[0] < outputs[-1]
    if case.startswith("linear-"):
        count = int(case.split("-")[1])
        assert [e["delta"] for e in updates if e["type"] == "text_delta"] == ["x" * 64] * count
        assert ended[-1]["content"] == [{"type": "text", "text": "x" * (count * 64)}]
    return ended, tool_turns, updates


def compare(case, pi, serum):
    (pi_events, pi_requests, _), (serum_events, serum_requests, _) = pi, serum
    if case == "session":
        expected = [["ephemeral"], ["older prompt"], ["first prompt"], ["foreign prompt"]]
        history = ["first prompt"]
        for prompt in ("second prompt", "third prompt", "fourth prompt", "forked prompt"):
            history = history + [prompt]
            expected.append(history)
        for requests in (pi_requests, serum_requests):
            actual = [[m["content"][0]["text"] for m in request["messages"] if m["role"] == "user"]
                      for request in requests]
            assert actual == expected
        return
    assert [event["type"] for event in pi_events] == [event["type"] for event in serum_events]
    compared_pi = check_events(pi_events, case)
    compared_serum = check_events(serum_events, case)
    if case != "length":
        assert compared_pi == compared_serum
    assert of_type(pi_events, "tool_execution_start") == of_type(serum_events, "tool_execution_start")
    if case == "read":
        assert len(pi_requests) == len(serum_requests) == 2
        assert len(compared_pi[1][0][1]) == 1 and compared_pi[1][1][1] == []
    for events in (pi_events, serum_events):
        results = of_type(events, "tool_execution_end")
        for result in results:
            assert result["isError"] == (case not in {"read", "coerce", "write"})
            assert ("durationMs" in result) == (case in {"read", "coerce", "write"})
            assert result["result"]["content"]
            if case == "length":
                assert "was not executed" in result["result"]["content"][0]["text"]
    if case == "coerce":
        for events in (pi_events, serum_events):
            result = of_type(events, "tool_execution_end")[0]["result"]
            assert result["content"] == [{"type": "text", "text": "coerced path\n"}]
    if case in {"invalid", "unknown", "read", "coerce"}:
        pi_end = [{k: v for k, v in event.items() if k != "durationMs"}
                  for event in of_type(pi_events, "tool_execution_end")]
        serum_end = [{k: v for k, v in event.items() if k != "durationMs"}
                     for event in of_type(serum_events, "tool_execution_end")]
        assert pi_end == serum_end


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--pi", required=True, type=lambda path: str(Path(path).resolve()))
    parser.add_argument("--serum", required=True, type=lambda path: str(Path(path).resolve()))
    parser.add_argument("--output", type=Path)
    args = parser.parse_args()
    if args.output is not None:
        args.output.mkdir(parents=True, exist_ok=True)
    sizes = {}
    for case in ("text", "read", "unknown", "invalid", "coerce", "write", "length", "error", "session",
                 "linear-64", "linear-256"):
        pi = exercise("pi", args.pi, case, args.output)
        serum = exercise("serum", args.serum, case, args.output)
        compare(case, pi, serum)
        if case.startswith("linear-"):
            for kind, result in (("pi", pi), ("serum", serum)):
                size = sum(len(json.dumps(event, separators=(",", ":")).encode()) + 1
                           for event in of_type(result[0], "message_update"))
                sizes[kind, case] = size
    for kind in ("pi", "serum"):
        small, large = sizes[kind, "linear-64"], sizes[kind, "linear-256"]
        assert 3.5 * small < large < 4.5 * small, (kind, small, large)
        print(kind, "message_update bytes at 64/256 deltas:", small, large)
    print("Core fixture comparisons passed")


if __name__ == "__main__":
    main()
