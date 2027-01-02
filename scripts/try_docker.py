#!/usr/bin/env python3
"""Runs Serum in Docker the way docs/USING.md says, with a made-up model. Needs Docker and the network."""

import http.server
import json
from pathlib import Path
import re
import subprocess
import sys
import tempfile
import threading
import uuid

USING = Path(__file__).resolve().parent.parent / "docs" / "USING.md"
NAME = "serum-try-" + uuid.uuid4().hex[:8]


class Model(http.server.BaseHTTPRequestHandler):
    asked = []

    def log_message(self, *_):
        pass

    def do_POST(self):
        body = json.loads(self.rfile.read(int(self.headers["Content-Length"])))
        self.asked.append(body["messages"])
        write = {"index": 0, "id": "call_1", "type": "function", "function": {"name": "bash", "arguments": json.dumps({"command": "pwd > made-here.txt"})}}
        first = len(self.asked) == 1
        self.send_response(200)
        self.send_header("Content-Type", "text/event-stream")
        self.end_headers()
        for delta, finish in [({"tool_calls": [write]} if first else {"content": "done"}, None), ({}, "tool_calls" if first else "stop")]:
            chunk = {"id": "fixture", "object": "chat.completion.chunk", "model": "fixture", "choices": [{"index": 0, "delta": delta, "finish_reason": finish}]}
            self.wfile.write(("data: " + json.dumps(chunk) + "\n\n").encode())
        self.wfile.write(b"data: [DONE]\n\n")


def docker(*args):
    done = subprocess.run(["docker", *args], capture_output=True, text=True)
    if done.returncode:
        sys.exit(f"docker {' '.join(args)}\n{done.stdout}{done.stderr}")
    return done.stdout


def main():
    image = re.search(r"```dockerfile\n(.*?)```", USING.read_text(), re.S).group(1)
    with tempfile.TemporaryDirectory() as path, http.server.ThreadingHTTPServer(("127.0.0.1", 0), Model) as server:
        threading.Thread(target=server.serve_forever, daemon=True).start()
        folder = Path(path)
        (folder / "Dockerfile.serum").write_text(image)
        work = folder / "work"
        work.mkdir()
        mounts = ["--rm", "--network", "host", "-v", f"{work}:/workspace", "-v", f"{NAME}:/root/.serum/agent"]
        models = json.dumps({"providers": {"fixture": {"baseUrl": f"http://127.0.0.1:{server.server_port}/v1", "api": "openai-completions",
                                                       "apiKey": "fixture-only", "models": [{"id": "fixture"}]}}})
        try:
            docker("build", "-t", NAME, "-f", str(folder / "Dockerfile.serum"), path)
            print(docker("run", *mounts, NAME, "--version").strip())
            docker("run", *mounts, "--entrypoint", "sh", NAME, "-c", 'printf %s "$1" > /root/.serum/agent/models.json', "sh", models)
            said = docker("run", *mounts, NAME, "--model", "fixture/fixture", "-p", "make a file")
            assert said.strip() == "done", said
            made = (work / "made-here.txt").read_text()
            assert made == "/workspace\n", made
            # Another container, with the same volume.
            docker("run", *mounts, NAME, "--model", "fixture/fixture", "--continue", "-p", "and again")
            assert "make a file" in json.dumps(Model.asked[-1]), Model.asked[-1]
        finally:
            subprocess.run(["docker", "volume", "rm", "-f", NAME], capture_output=True)
            subprocess.run(["docker", "rmi", "-f", NAME], capture_output=True)
    print("Serum works in Docker as docs/USING.md says.")


if __name__ == "__main__":
    main()
