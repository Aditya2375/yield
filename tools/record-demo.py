#!/usr/bin/env python3
"""Record a demo of the app by driving Chrome over CDP and capturing the page.

Chrome streams frames through Page.startScreencast, so no X server and no
ffmpeg screen grabber is needed; ffmpeg only assembles the frames.

Usage: python3 tools/record-demo.py OUT.mp4
This is a build tool, not part of the site.
"""

import base64
import json
import os
import queue
import shutil
import subprocess
import sys
import tempfile
import threading
import time
import urllib.request

import websocket

WIDTH, HEIGHT = 1440, 900
PORT = 9333
BASE = "http://localhost:8123/?still"


def wait_for(url, timeout=25):
    start = time.time()
    while time.time() - start < timeout:
        try:
            with urllib.request.urlopen(url, timeout=1) as response:
                return response.read()
        except Exception:
            time.sleep(0.2)
    raise RuntimeError(f"nothing answering at {url}")


class SteadyCapture(threading.Thread):
    """Grabs a screenshot on a fixed cadence; screencast alone stalls on a static page."""

    def __init__(self, page, frame_dir, fps=10.0):
        super().__init__(daemon=True)
        self.page = page
        self.frame_dir = frame_dir
        self.interval = 1.0 / fps
        self.running = True
        self.frames = []

    def run(self):
        while self.running:
            started = time.time()
            try:
                result = self.page.send("Page.captureScreenshot", format="png", fromSurface=True)
                data = result.get("data")
                if data:
                    path = os.path.join(self.frame_dir, f"frame-{len(self.frames):05d}.png")
                    with open(path, "wb") as handle:
                        handle.write(base64.b64decode(data))
                    self.frames.append((started, path))
            except Exception:
                return
            time.sleep(max(0.0, self.interval - (time.time() - started)))


class Page:
    """A CDP connection with a reader thread, so events and replies both flow."""

    def __init__(self, ws_url, frame_dir):
        self.ws = websocket.create_connection(ws_url, timeout=30)
        self.frame_dir = frame_dir
        self.frames = []
        self.next_id = 0
        self.replies = {}
        self.lock = threading.Lock()
        self.reader = threading.Thread(target=self._read, daemon=True)
        self.reader.start()

    def _read(self):
        while True:
            try:
                message = json.loads(self.ws.recv())
            except Exception:
                return
            if "id" in message:
                with self.lock:
                    self.replies[message["id"]] = message
                continue
            if message.get("method") == "Page.screencastFrame":
                params = message["params"]
                data = params.get("data")
                stamp = params.get("metadata", {}).get("timestamp", time.time())
                if data:
                    path = os.path.join(self.frame_dir, f"frame-{len(self.frames):05d}.png")
                    with open(path, "wb") as handle:
                        handle.write(base64.b64decode(data))
                    self.frames.append((stamp, path))
                self.send_nowait("Page.screencastFrameAck", sessionId=params.get("sessionId"))

    def send_nowait(self, method, **params):
        self.next_id += 1
        self.ws.send(json.dumps({"id": self.next_id, "method": method, "params": params}))

    def send(self, method, **params):
        self.next_id += 1
        ident = self.next_id
        self.ws.send(json.dumps({"id": ident, "method": method, "params": params}))
        start = time.time()
        while time.time() - start < 20:
            with self.lock:
                if ident in self.replies:
                    return self.replies.pop(ident).get("result", {})
            time.sleep(0.01)
        raise RuntimeError(f"no reply to {method}")

    def eval(self, expression):
        result = self.send("Runtime.evaluate", expression=expression, returnByValue=True)
        return result.get("result", {}).get("value")

    def navigate(self, url):
        self.send("Page.navigate", url=url)
        time.sleep(1.4)

    def glide(self, x0, y0, x1, y1, steps=18, pause=0.014):
        for i in range(steps + 1):
            t = i / steps
            self.send("Input.dispatchMouseEvent", type="mouseMoved", x=x0 + (x1 - x0) * t, y=y0 + (y1 - y0) * t)
            time.sleep(pause)

    def click(self, x, y):
        self.send("Input.dispatchMouseEvent", type="mouseMoved", x=x, y=y)
        time.sleep(0.1)
        self.send("Input.dispatchMouseEvent", type="mousePressed", x=x, y=y, button="left", clickCount=1)
        time.sleep(0.07)
        self.send("Input.dispatchMouseEvent", type="mouseReleased", x=x, y=y, button="left", clickCount=1)

    def box(self, selector):
        return self.eval(
            "(() => { const el = document.querySelector(%s); if (!el) return null;"
            " const r = el.getBoundingClientRect();"
            " return {x: r.x + r.width/2, y: r.y + r.height/2}; })()" % json.dumps(selector)
        )

    def click_selector(self, selector, settle=1.0):
        target = self.box(selector)
        if not target:
            raise RuntimeError(f"selector not found: {selector}")
        self.click(target["x"], target["y"])
        time.sleep(settle)

    def scroll(self, amount, times=1, pause=0.7):
        for _ in range(times):
            self.send("Input.dispatchMouseEvent", type="mouseWheel", x=WIDTH // 2, y=HEIGHT // 2, deltaX=0, deltaY=amount)
            time.sleep(pause)


def assemble(frames, out, seconds):
    if not frames:
        raise RuntimeError("no frames captured")
    fps = max(5.0, min(30.0, len(frames) / max(1.0, seconds)))
    pattern = os.path.join(os.path.dirname(frames[0][1]), "frame-%05d.png")
    subprocess.run(
        ["ffmpeg", "-y", "-framerate", f"{fps:.3f}", "-i", pattern,
         "-vf", "scale=trunc(iw/2)*2:trunc(ih/2)*2",
         "-c:v", "libx264", "-pix_fmt", "yuv420p", "-crf", "20", out],
        check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL,
    )


def main():
    out = sys.argv[1] if len(sys.argv) > 1 else "/workspace/yield/docs/demo.mp4"
    frame_dir = tempfile.mkdtemp(prefix="yield-frames-")
    server = subprocess.Popen([sys.executable, "-m", "http.server", "8123"], cwd="/workspace/yield",
                              stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    chrome = subprocess.Popen(
        ["google-chrome", "--headless=new", f"--remote-debugging-port={PORT}", "--no-sandbox",
         "--disable-gpu", "--hide-scrollbars", f"--window-size={WIDTH},{HEIGHT}",
         "--user-data-dir=/tmp/demo-profile-cdp", BASE + "#/"],
        stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL,
    )
    try:
        wait_for(f"http://127.0.0.1:{PORT}/json/version")
        tabs = json.loads(wait_for(f"http://127.0.0.1:{PORT}/json"))
        page_ws = [t for t in tabs if t.get("type") == "page"][0]["webSocketDebuggerUrl"]
        page = Page(page_ws, frame_dir)
        page.send("Page.enable")
        page.send("Runtime.enable")
        page.navigate(BASE + "#/")
        started = time.time()
        capture = SteadyCapture(page, frame_dir, fps=10.0)
        capture.start()
        time.sleep(1.0)

        capture = SteadyCapture(page, frame_dir, fps=12.0)
        capture.start()

        # 1. The term, and what it says.
        time.sleep(1.5)
        page.glide(300, 300, 900, 330, steps=30, pause=0.02)
        time.sleep(3.0)
        page.glide(900, 330, 760, 430, steps=16, pause=0.02)
        time.sleep(2.5)

        # 2. Down to the ledger, then into a course.
        page.scroll(360, pause=1.6)
        time.sleep(2.5)
        page.glide(500, 500, 620, 560, steps=14, pause=0.02)
        time.sleep(1.5)
        page.click_selector('.ledger-row', settle=1.8)
        time.sleep(2.5)
        page.scroll(240, pause=1.4)
        time.sleep(2.0)

        # 3. Change two confidence ratings; the projection moves.
        page.click_selector('.topic-row:nth-of-type(2) .confidence-btn:nth-child(4)', settle=1.2)
        time.sleep(2.5)
        page.click_selector('.topic-row:nth-of-type(3) .confidence-btn:nth-child(3)', settle=1.2)
        time.sleep(2.5)
        page.scroll(-240, pause=1.2)
        time.sleep(1.5)

        # 4. The plan.
        page.click_selector('.nav a[href="#/plan"]', settle=2.0)
        time.sleep(2.5)
        page.scroll(420, pause=1.6)
        time.sleep(2.5)
        page.scroll(420, pause=1.6)
        time.sleep(2.0)

        # 5. Log a block and watch the plan re-form.
        page.scroll(-840, pause=1.4)
        time.sleep(1.2)
        page.click_selector('.block-done', settle=1.6)
        time.sleep(2.5)

        # 6. Back to the term for the closing number.
        page.click_selector('.nav a[href="#/"]', settle=1.8)
        time.sleep(2.0)
        page.scroll(180, pause=1.2)
        time.sleep(3.0)

        capture.running = False
        capture.join(timeout=2)
        assemble(capture.frames, out, time.time() - started)
    finally:
        if chrome.poll() is None:
            chrome.terminate()
        if server.poll() is None:
            server.terminate()
        shutil.rmtree(frame_dir, ignore_errors=True)
    print("wrote", out, os.path.getsize(out) if os.path.exists(out) else "missing")


if __name__ == "__main__":
    main()
