"""Local stand-in for the Lambda, for testing the blog's responses section.

    python3 comments-api/dev_server.py            # http://127.0.0.1:8787

Data is kept in comments-api/.dev-data.json. Emails that would be sent to the
owner appear at http://127.0.0.1:8787/dev/outbox with working approve links.
"""
import html
import json
import os
import sys
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import urlsplit, parse_qsl

HERE = os.path.dirname(os.path.abspath(__file__))
os.environ.setdefault("ALLOWED_ORIGINS", "http://127.0.0.1:4000,http://localhost:4000")
os.environ.setdefault("OWNER_EMAIL", "owner@example.test")
sys.path.insert(0, os.path.join(HERE, "lambda"))
import app  # noqa: E402

app.RL_COMMENT, app.RL_COMMENT_IP = (20, 600), (50, 600)  # relaxed for local testing
MAILER = app.OutboxMailer()
app.configure(store=app.MemoryStore(os.path.join(HERE, ".dev-data.json")), mailer=MAILER)
PORT = int(os.environ.get("PORT", "8787"))


class H(BaseHTTPRequestHandler):
    def _run(self, method):
        u = urlsplit(self.path)
        if u.path == "/dev/outbox":
            return self._outbox()
        n = int(self.headers.get("Content-Length") or 0)
        body = self.rfile.read(n).decode("utf-8", "replace") if n else ""
        event = {
            "rawPath": u.path,
            "queryStringParameters": dict(parse_qsl(u.query)),
            "headers": {k: v for k, v in self.headers.items()} | {"x-forwarded-proto": "http"},
            "body": body,
            "isBase64Encoded": False,
            "requestContext": {"http": {"method": method, "sourceIp": self.client_address[0]}},
        }
        r = app.handler(event)
        self.send_response(r["statusCode"])
        for k, v in r["headers"].items():
            self.send_header(k, v)
        out = r["body"].encode()
        self.send_header("Content-Length", str(len(out)))
        self.end_headers()
        self.wfile.write(out)

    def _outbox(self):
        items = "".join(
            f"<article><p class=m>{html.escape(m['at'])} · to {html.escape(m['to'])}</p><h2>{html.escape(m['subject'])}</h2>{m['html']}</article>"
            for m in MAILER.outbox) or "<p class=m>No emails yet. Post a comment on any article, then refresh this page.</p>"
        page = ("<!doctype html><meta charset=utf-8><title>Local outbox</title><meta http-equiv=refresh content=10>"
                "<style>body{font:15px/1.5 -apple-system,sans-serif;background:#efede7;margin:0}main{max-width:640px;margin:32px auto;padding:0 16px}"
                "article{background:#fff;padding:20px;border-radius:8px;margin:0 0 16px}h1{font:600 20px sans-serif}h2{font-size:15px;margin:0 0 14px}.m{color:#716d65;margin:0 0 4px;font-size:13px}</style>"
                f"<main><h1>Local outbox</h1><p class=m>Emails the comment system would send you. This page refreshes every 10 seconds.</p>{items}</main>")
        out = page.encode()
        self.send_response(200)
        self.send_header("Content-Type", "text/html; charset=utf-8")
        self.send_header("Content-Length", str(len(out)))
        self.end_headers()
        self.wfile.write(out)

    def do_GET(self):
        self._run("GET")

    def do_POST(self):
        self._run("POST")

    def do_OPTIONS(self):
        self._run("OPTIONS")

    def log_message(self, fmt, *args):
        sys.stderr.write("[api] " + (fmt % args) + "\n")


if __name__ == "__main__":
    print(f"Responses API (local) on http://127.0.0.1:{PORT}  ·  outbox: http://127.0.0.1:{PORT}/dev/outbox")
    ThreadingHTTPServer(("127.0.0.1", PORT), H).serve_forever()
