#!/usr/bin/env python3
"""Installs, updates and removes Serum in a temporary home, from releases served on this computer.

    scripts/try_install.py <folder>   with the archive that package_release.sh made: the real program updates itself
    scripts/try_install.py            with stand-ins for the program: tries install.sh alone

The newer release to update to is always a stand-in, version 99.0.0.
"""
import hashlib
import http.server
import io
import os
import pathlib
import platform
import subprocess
import sys
import tarfile
import tempfile
import threading

REPO = pathlib.Path(__file__).resolve().parent.parent
PLATFORM = {"Darwin arm64": "macos-arm64", "Linux x86_64": "linux-x64", "Linux aarch64": "linux-arm64"}[
    f"{platform.system()} {platform.machine()}"
]
served = {}
latest = None


class Releases(http.server.BaseHTTPRequestHandler):
    """Answers as github.com/<owner>/<repo>/releases does."""

    def do_GET(self):
        if self.path == "/releases/latest":
            self.send_response(302)
            base = f"http://127.0.0.1:{self.server.server_port}/releases"
            self.send_header("Location", f"{base}/tag/v{latest}" if latest else base)
            self.send_header("Content-Length", "0")
            self.end_headers()
            return
        body = served.get(self.path)
        self.send_response(200 if body is not None else 404)
        self.send_header("Content-Length", str(len(body or b"")))
        self.end_headers()
        self.wfile.write(body or b"")

    def log_message(self, *args):
        pass


def publish(version, archive, sha256=None):
    global latest
    name = f"serum-{version}-{PLATFORM}.tar.gz"
    served[f"/releases/download/v{version}/{name}"] = archive
    digest = sha256 or hashlib.sha256(archive).hexdigest()
    served[f"/releases/download/v{version}/SHA256SUMS"] = f"{digest}  {name}\n".encode()
    latest = version


def stand_in(version, says=None):
    """An archive whose program only knows its version."""
    script = f'#!/bin/sh\necho "{says or version}"\n'.encode()
    out = io.BytesIO()
    with tarfile.open(fileobj=out, mode="w:gz") as tar:
        for name, data in (("serum", script), ("install.sh", (REPO / "install.sh").read_bytes())):
            info = tarfile.TarInfo(f"serum-{version}-{PLATFORM}/{name}")
            info.size, info.mode = len(data), 0o755
            tar.addfile(info, io.BytesIO(data))
    return out.getvalue()


def check(what, ok, ran=None):
    print(("ok      " if ok else "FAILED  ") + what, flush=True)
    if not ok:
        if ran:
            print(ran.stdout + ran.stderr)
        sys.exit(1)


def main():
    given = sorted(pathlib.Path(sys.argv[1]).glob(f"serum-*-{PLATFORM}.tar.gz")) if len(sys.argv) > 1 else []
    if len(sys.argv) > 1 and len(given) != 1:
        sys.exit(f"expected one archive for {PLATFORM} in {sys.argv[1]}, found {len(given)}")
    real = given[0] if given else None
    first = real.name.removeprefix("serum-").removesuffix(f"-{PLATFORM}.tar.gz") if real else "0.1.0"

    server = http.server.ThreadingHTTPServer(("127.0.0.1", 0), Releases)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    with tempfile.TemporaryDirectory(prefix="serum try ") as temporary:
        home = pathlib.Path(temporary).resolve()
        bin_folder = home / ".local/bin"
        bin_folder.mkdir(parents=True)
        root = home / ".serum/agent/install"
        environment = {
            "HOME": str(home),
            "PATH": f"{bin_folder}:/usr/bin:/bin:/usr/sbin:/sbin",
            "SERUM_RELEASES_URL": f"http://127.0.0.1:{server.server_port}/releases",
        }

        def run(*command, **more):
            return subprocess.run(command, env={**environment, **more}, cwd=home, capture_output=True, text=True, timeout=60)

        def install(*options, **more):
            # As `curl | sh` does it.
            return subprocess.run(["sh", "-s", "--", *options], input=(REPO / "install.sh").read_text(), env={**environment, **more},
                                  cwd=home, capture_output=True, text=True, timeout=60)

        def version():
            return run("serum", "--version").stdout.strip()

        ran = install()
        check("without a release it says so and installs nothing", ran.returncode == 1 and "no release" in ran.stderr and not root.exists(), ran)

        publish(first, real.read_bytes() if real else stand_in(first))
        ran = install()
        check(f"installs {first}", ran.returncode == 0 and version() == first, ran)
        check("and says how to run and update it", "Run it with: serum\n" in ran.stdout and "serum update" in ran.stdout, ran)
        settings = home / ".serum/agent/settings.json"
        settings.write_text("{}")
        ran = install()
        check("installing again changes nothing", ran.returncode == 0 and "Downloading" not in ran.stdout and version() == first, ran)

        def update(**more):
            if real:
                return run("serum", "update", **more)
            return install("--root", str(root), "--no-link", **more)

        ran = update()
        check("updating to the same version does nothing", ran.returncode == 0 and version() == first, ran)
        if real:
            check("and says that it's up to date", "already up to date" in ran.stdout, ran)

        publish("99.0.0", stand_in("99.0.0"), sha256="0" * 64)
        ran = update()
        check("refuses a download with another checksum", ran.returncode != 0 and "SHA-256" in ran.stderr and version() == first, ran)
        publish("99.0.0", stand_in("99.0.0", says="1.0.0"))
        ran = update()
        check("refuses a program that doesn't work", ran.returncode != 0 and "doesn't run" in ran.stderr and version() == first, ran)
        check("and leaves nothing behind", sorted(p.name for p in root.iterdir()) == ["bin", "managed-install.json", "releases"])

        (root / "update.lock").mkdir()
        (root / "update.lock/pid").write_text(str(os.getpid()))
        publish("99.0.0", stand_in("99.0.0"))
        ran = update()
        check("waits for nobody: a second update at once is refused", ran.returncode != 0 and "is running" in ran.stderr, ran)
        gone = subprocess.Popen(["true"])
        gone.wait()
        (root / "update.lock/pid").write_text(str(gone.pid))

        if real:
            ran = update(SERUM_OFFLINE="1")
            check("SERUM_OFFLINE keeps it from looking", ran.returncode == 1 and version() == first, ran)
        ran = update()
        check("updates to 99.0.0, past the lock of an update that died", ran.returncode == 0 and version() == "99.0.0", ran)
        if real:
            check("and says so", f"Updated serum from {first} to 99.0.0" in ran.stdout, ran)
        check("the one from before is kept while it may run", (root / "releases" / first / "serum").exists())
        publish("99.1.0", stand_in("99.1.0"))
        ran = install()
        check("the one before that goes", ran.returncode == 0 and sorted(p.name for p in (root / "releases").iterdir()) == ["99.0.0", "99.1.0"], ran)
        ran = install("--version", f"v{first}")
        check("an older version can be asked for", ran.returncode == 0 and version() == first, ran)

        (root / "update.lock").mkdir()
        (root / "update.lock/pid").write_text(str(os.getpid()))
        ran = install("--uninstall")
        check("doesn't uninstall during an update", ran.returncode == 1 and "is running" in ran.stderr and version() == first and (root / "update.lock/pid").exists(), ran)
        (root / "update.lock/pid").write_text(str(gone.pid))
        ran = install("--uninstall")
        check("uninstalls, and leaves the settings", ran.returncode == 0 and not root.exists() and not (bin_folder / "serum").is_symlink() and settings.exists(), ran)

        (bin_folder / "serum").write_text("somebody else's")
        ran = install()
        check("leaves another program called serum alone", ran.returncode == 0 and (bin_folder / "serum").read_text() == "somebody else's" and "another serum" in ran.stdout, ran)
        (bin_folder / "serum").unlink()
        install("--uninstall")
        ran = install(PATH="/usr/bin:/bin:/usr/sbin:/sbin")
        check("says which line a PATH without it needs", ran.returncode == 0 and "export PATH=" in ran.stdout, ran)
        other = home / "other"
        other.mkdir()
        (other / "mine.txt").write_text("mine")
        ran = install("--root", str(other))
        check("refuses a folder with other things in it", ran.returncode == 1 and (other / "mine.txt").exists(), ran)
        ran = install("--root", str(other), "--uninstall")
        check("and doesn't remove one it didn't make", ran.returncode == 1 and (other / "mine.txt").exists(), ran)
        for marker in ('{"kind":"somebody-else"}', ""):
            (other / "managed-install.json").write_text(marker)
            for options in ([], ["--uninstall"]):
                ran = install("--root", str(other), *options)
                check("nor one with somebody else's marker", ran.returncode == 1 and sorted(p.name for p in other.iterdir()) == ["managed-install.json", "mine.txt"], ran)
        added = home / "added"
        install("--root", str(added), "--no-link")
        (added / "mine.txt").write_text("mine")
        ran = install("--root", str(added), "--uninstall")
        check("keeps a file that was added to its folder", ran.returncode == 0 and [p.name for p in added.iterdir()] == ["mine.txt"], ran)


if __name__ == "__main__":
    main()
