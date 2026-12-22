"""panwar.dev responses API: emoji reactions + moderated comments.

Runs as one AWS Lambda behind a Function URL (payload format 2.0).
The same handler runs locally via dev_server.py with an in-memory/JSON store
and a console "mailer", so the site can be tested without AWS.

Routes
  GET  /reactions?post=/blog/...&visitor=<id>      -> {counts:{heart:3,...}, mine:[...]}
  POST /reactions  {post, emoji, visitor, on}       -> {counts, mine}
  GET  /comments?post=/blog/...                     -> {comments:[...]}
  POST /comments   {post, title, url, name, email, body, website, visitor} -> 202 {status:"pending"}
  GET  /moderate?k=<key>&a=approve|delete&s=<sig>   -> confirmation page (no change yet)
  POST /moderate   (form: k, a, s, reply)           -> applies the action
  GET  /words                                       -> {words:[...]}  approved Khadi Boli dictionary entries
  POST /words  {word, roman, standard, meaning, example, example_en, districts, elsewhere, name, email, consent, website, visitor} -> 202
"""
import base64
import hashlib
import hmac
import html
import json
import logging
import os
import re
import time
import uuid
from datetime import datetime, timezone
from urllib.parse import parse_qs

log = logging.getLogger()
EMOJI = ("heart", "thanks", "think", "idea")
POST_RE = re.compile(r"^/[A-Za-z0-9/_\-.%]{1,200}$")
MAX_NAME, MAX_BODY, MAX_EMAIL = 60, 2000, 120

SECRET = os.environ.get("SECRET", "dev-secret-change-me").encode()
ALLOWED_ORIGINS = [o.strip() for o in os.environ.get(
    "ALLOWED_ORIGINS", "https://www.panwar.dev,https://panwar.dev").split(",") if o.strip()]
OWNER_EMAIL = os.environ.get("OWNER_EMAIL", "")
FROM_EMAIL = os.environ.get("FROM_EMAIL", OWNER_EMAIL)
OWNER_NAME = os.environ.get("OWNER_NAME", "Abhimanyu")

# Rate limits: (max events, window seconds)
RL_COMMENT = (3, 600)      # per reader (browser)
RL_COMMENT_IP = (10, 600)  # per network address (shared by households, offices)
RL_REACT = (40, 60)
RL_MAIL = (50, 86400)         # at most 50 notification emails a day, whatever happens


# ───────────────────────── storage ─────────────────────────
class DynamoStore:
    """Single-table layout (pk, sk):
       P#<post> / RC#<emoji>            reaction count   {n}
       P#<post> / RV#<emoji>#<visitor>  reaction marker  (dedupe)
       P#<post> / C#<iso>#<id>          comment          {status, name, body, email, created, reply}
       RL#<key> / <window>              rate-limit count {n, ttl}
    """

    def __init__(self, table):
        import boto3  # available in the Lambda runtime
        from boto3.dynamodb.conditions import Key
        self._Key = Key
        self.t = boto3.resource("dynamodb").Table(table)
        self._exc = self.t.meta.client.exceptions.ConditionalCheckFailedException

    def query(self, pk, prefix):
        out, kw = [], {"KeyConditionExpression": self._Key("pk").eq(pk) & self._Key("sk").begins_with(prefix)}
        while True:
            r = self.t.query(**kw)
            out += r.get("Items", [])
            if "LastEvaluatedKey" not in r:
                return out
            kw["ExclusiveStartKey"] = r["LastEvaluatedKey"]

    def get(self, pk, sk):
        return self.t.get_item(Key={"pk": pk, "sk": sk}).get("Item")

    def put(self, item):
        self.t.put_item(Item=item)

    def put_new(self, item):
        try:
            self.t.put_item(Item=item, ConditionExpression="attribute_not_exists(pk)")
            return True
        except self._exc:
            return False

    def delete_existing(self, pk, sk):
        try:
            self.t.delete_item(Key={"pk": pk, "sk": sk}, ConditionExpression="attribute_exists(pk)")
            return True
        except self._exc:
            return False

    def add(self, pk, sk, delta, ttl=None):
        expr, vals = "ADD n :d", {":d": delta}
        if ttl:
            expr += " SET #ttl = :t"
            vals[":t"] = ttl
        kw = {"Key": {"pk": pk, "sk": sk}, "UpdateExpression": expr, "ExpressionAttributeValues": vals, "ReturnValues": "UPDATED_NEW"}
        if ttl:
            kw["ExpressionAttributeNames"] = {"#ttl": "ttl"}
        return int(self.t.update_item(**kw)["Attributes"]["n"])

    def update(self, pk, sk, fields):
        names = {f"#{k}": k for k in fields}
        vals = {f":{k}": v for k, v in fields.items()}
        self.t.update_item(Key={"pk": pk, "sk": sk},
                           UpdateExpression="SET " + ", ".join(f"#{k} = :{k}" for k in fields),
                           ExpressionAttributeNames=names, ExpressionAttributeValues=vals)


class MemoryStore:
    """Same interface, kept in a dict and optionally saved to a JSON file (local testing)."""

    def __init__(self, path=None):
        self.path, self.d, self._mtime = path, {}, None
        self._load()

    def _load(self):
        """Re-read the file if something else (e.g. import_disqus.py) changed it."""
        if not self.path:
            return
        m = os.path.getmtime(self.path) if os.path.exists(self.path) else None
        if m != self._mtime:
            self.d = {}
            if m is not None:
                with open(self.path) as f:
                    self.d = {tuple(k.split("\x1f", 1)): v for k, v in json.load(f).items()}
            self._mtime = m

    def _save(self):
        if self.path:
            with open(self.path, "w") as f:
                json.dump({"\x1f".join(k): v for k, v in self.d.items()}, f, ensure_ascii=False, indent=1)
            self._mtime = os.path.getmtime(self.path)

    def query(self, pk, prefix):
        self._load()
        return [dict(v) for (p, s), v in sorted(self.d.items()) if p == pk and s.startswith(prefix)]

    def get(self, pk, sk):
        self._load()
        v = self.d.get((pk, sk))
        return dict(v) if v else None

    def put(self, item):
        self._load()
        self.d[(item["pk"], item["sk"])] = dict(item)
        self._save()

    def put_new(self, item):
        self._load()
        if (item["pk"], item["sk"]) in self.d:
            return False
        self.put(item)
        return True

    def delete_existing(self, pk, sk):
        self._load()
        if (pk, sk) not in self.d:
            return False
        del self.d[(pk, sk)]
        self._save()
        return True

    def add(self, pk, sk, delta, ttl=None):
        self._load()
        v = self.d.setdefault((pk, sk), {"pk": pk, "sk": sk, "n": 0})
        if v.get("ttl") and v["ttl"] < time.time():
            v["n"] = 0
        v["n"] = int(v.get("n", 0)) + delta
        if ttl:
            v["ttl"] = ttl
        self._save()
        return v["n"]

    def update(self, pk, sk, fields):
        self._load()
        self.d[(pk, sk)].update(fields)
        self._save()


# ───────────────────────── mail ─────────────────────────
class SESMailer:
    def __init__(self):
        import boto3
        self.ses = boto3.client("sesv2")

    def send(self, to, subject, text, html_body):
        self.ses.send_email(
            FromEmailAddress=FROM_EMAIL, Destination={"ToAddresses": [to]},
            Content={"Simple": {"Subject": {"Data": subject, "Charset": "UTF-8"},
                                "Body": {"Text": {"Data": text, "Charset": "UTF-8"},
                                         "Html": {"Data": html_body, "Charset": "UTF-8"}}}})


class OutboxMailer:
    """Local stand-in: keeps 'sent' emails so dev_server can show them."""

    def __init__(self):
        self.outbox = []

    def send(self, to, subject, text, html_body):
        self.outbox.insert(0, {"to": to, "subject": subject, "html": html_body, "at": now_iso()})
        print(f"\n[mail] To: {to}\n[mail] {subject}\n{text}\n")


_store, _mailer = None, None


def configure(store=None, mailer=None):
    global _store, _mailer
    _store, _mailer = store, mailer


def store():
    global _store
    if _store is None:
        _store = DynamoStore(os.environ["TABLE"])
    return _store


def mailer():
    global _mailer
    if _mailer is None:
        _mailer = SESMailer()
    return _mailer


# ───────────────────────── helpers ─────────────────────────
def now_iso():
    return datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


def h(s):
    return hashlib.sha256(SECRET + s.encode()).hexdigest()[:24]


def sign(*parts):
    return hmac.new(SECRET, "|".join(parts).encode(), hashlib.sha256).hexdigest()[:32]


def b64(s):
    return base64.urlsafe_b64encode(s.encode()).decode().rstrip("=")


def unb64(s):
    return base64.urlsafe_b64decode(s + "=" * (-len(s) % 4)).decode()


def rate_ok(key, limit):
    n_max, win = limit
    window = int(time.time() // win)
    n = store().add("RL#" + key, str(window), 1, ttl=int(time.time()) + win * 2)
    return n <= n_max


def clean(s, n):
    s = (s or "").replace("\r\n", "\n").replace("\r", "\n")
    s = re.sub(r"[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]", "", s)
    s = re.sub(r"\n{3,}", "\n\n", s).strip()
    return s[:n]


def resp(status, body=None, origin=None, ctype="application/json", extra=None):
    headers = {"Content-Type": ctype + ("; charset=utf-8" if "charset" not in ctype else ""), "Cache-Control": "no-store"}
    if origin:
        headers.update({"Access-Control-Allow-Origin": origin, "Vary": "Origin",
                        "Access-Control-Allow-Methods": "GET,POST,OPTIONS",
                        "Access-Control-Allow-Headers": "Content-Type", "Access-Control-Max-Age": "86400"})
    if extra:
        headers.update(extra)
    if body is None:
        b = ""
    elif ctype == "application/json":
        b = json.dumps(body, ensure_ascii=False)
    else:
        b = body
    return {"statusCode": status, "headers": headers, "body": b}


def counts_for(post, visitor):
    pk = "P#" + post
    counts = {e: 0 for e in EMOJI}
    for it in store().query(pk, "RC#"):
        e = it["sk"][3:]
        if e in counts:
            counts[e] = max(0, int(it.get("n", 0)))
    mine = []
    if visitor:
        vh = h("v:" + visitor)
        mine = [e for e in EMOJI if store().get(pk, f"RV#{e}#{vh}")]
    return {"counts": counts, "mine": mine}


def public_comment(it):
    c = {"id": it["sk"].rsplit("#", 1)[-1], "name": it["name"], "body": it["body"], "created": it["created"]}
    if it.get("in_reply_to"):
        c["in_reply_to"] = it["in_reply_to"]
    if it.get("reply"):
        c["reply"] = {"name": OWNER_NAME, "body": it["reply"]}
    return c


# ───────────────────────── routes ─────────────────────────
def get_reactions(q, origin):
    post = q.get("post", "")
    if not POST_RE.match(post):
        return resp(400, {"error": "Unknown post."}, origin)
    d = counts_for(post, "")
    d.pop("mine")
    return resp(200, d, origin)


def post_reactions(data, ip, origin):
    post, emoji, visitor, on = data.get("post", ""), data.get("emoji", ""), str(data.get("visitor", ""))[:64], bool(data.get("on"))
    if not POST_RE.match(post) or emoji not in EMOJI or len(visitor) < 8:
        return resp(400, {"error": "That reaction couldn't be saved."}, origin)
    if not rate_ok("react:" + h("ip:" + ip), RL_REACT):
        return resp(429, {"error": "Too many reactions at once. Try again in a minute."}, origin)
    pk, sk = "P#" + post, f"RV#{emoji}#{h('v:' + visitor)}"
    if on:
        if store().put_new({"pk": pk, "sk": sk, "created": now_iso()}):
            store().add(pk, "RC#" + emoji, 1)
    else:
        if store().delete_existing(pk, sk):
            store().add(pk, "RC#" + emoji, -1)
    return resp(200, counts_for(post, visitor), origin)


def get_comments(q, origin):
    post = q.get("post", "")
    if not POST_RE.match(post):
        return resp(400, {"error": "Unknown post."}, origin)
    items = [public_comment(it) for it in store().query("P#" + post, "C#") if it.get("status") == "approved"]
    return resp(200, {"comments": items}, origin)


def post_comment(data, ip, origin, base):
    if data.get("website"):  # honeypot: bots fill every field
        return resp(202, {"status": "pending"}, origin)
    post = data.get("post", "")
    name, body, email = clean(data.get("name"), MAX_NAME), clean(data.get("body"), MAX_BODY), clean(data.get("email"), MAX_EMAIL)
    if not POST_RE.match(post):
        return resp(400, {"error": "Unknown post."}, origin)
    if not name or not body:
        return resp(400, {"error": "Please add your name and a comment."}, origin)
    if len(body) < 2:
        return resp(400, {"error": "Your comment is a little too short."}, origin)
    if email and not re.match(r"^[^@\s]+@[^@\s]+\.[^@\s]+$", email):
        return resp(400, {"error": "That email address doesn't look right. Leave it blank if you prefer."}, origin)
    if len(re.findall(r"https?://", body)) > 2:
        return resp(400, {"error": "Please include at most two links."}, origin)
    visitor = str(data.get("visitor", ""))[:64]
    if not rate_ok("c:" + h("ip:" + ip), RL_COMMENT_IP) or (visitor and not rate_ok("cv:" + h("v:" + visitor), RL_COMMENT)):
        return resp(429, {"error": "You've sent a few comments just now. Please wait a few minutes."}, origin)

    cid = uuid.uuid4().hex[:12]
    created = now_iso()
    item = {"pk": "P#" + post, "sk": f"C#{created}#{cid}", "status": "pending", "name": name, "body": body,
            "email": email, "created": created, "title": clean(data.get("title"), 200), "url": clean(data.get("url"), 300)}
    store().put(item)
    notify_owner(item, base)
    return resp(202, {"status": "pending", "id": cid, "created": created}, origin)


def notify_owner(item, base):
    if not OWNER_EMAIL or not rate_ok("mail", RL_MAIL):
        return
    key = b64(item["pk"] + "\x1f" + item["sk"])
    link = lambda a: f"{base}/moderate?k={key}&a={a}&s={sign(key, a)}"
    title = item.get("title") or item["pk"][2:]
    text = (f"New comment on “{title}”\n\nFrom: {item['name']}" + (f" <{item['email']}>" if item["email"] else "") +
            f"\n\n{item['body']}\n\nApprove: {link('approve')}\nDelete: {link('delete')}\n")
    e = html.escape
    body = (f"<div style=\"font:15px/1.5 -apple-system,Segoe UI,sans-serif;max-width:560px\">"
            f"<p style=\"color:#716d65;margin:0 0 4px\">New comment on</p><h2 style=\"margin:0 0 16px;font-weight:600\">{e(title)}</h2>"
            f"<p style=\"margin:0 0 4px\"><b>{e(item['name'])}</b>" + (f" · <a href=\"mailto:{e(item['email'])}\">{e(item['email'])}</a>" if item["email"] else "") + "</p>"
            f"<blockquote style=\"margin:0 0 20px;padding:12px 16px;background:#f7f6f2;border-left:3px solid #e3c48d;white-space:pre-wrap\">{e(item['body'])}</blockquote>"
            f"<a href=\"{link('approve')}\" style=\"display:inline-block;background:#1d1c1a;color:#fff;padding:10px 18px;border-radius:4px;text-decoration:none;margin-right:8px\">Review and approve</a>"
            f"<a href=\"{link('delete')}\" style=\"display:inline-block;color:#1d1c1a;padding:10px 18px;border:1px solid #e3e0d8;border-radius:4px;text-decoration:none\">Delete</a>"
            + (f"<p style=\"color:#716d65;margin-top:20px\">Post: <a href=\"{e(item['url'])}\">{e(item['url'])}</a></p>" if item.get("url") else "") + "</div>")
    try:
        mailer().send(OWNER_EMAIL, f"New comment from {item['name']}: {title}", text, body)
    except Exception as ex:  # the comment is stored either way
        log.error("mail failed: %r", ex)


MOD_CSS = ("body{margin:0;background:#f7f6f2;color:#1d1c1a;font:16px/1.55 -apple-system,'Segoe UI',Inter,sans-serif}"
           ".w{max-width:560px;margin:48px auto;padding:0 20px}h1{font:500 28px/1.2 Georgia,serif;margin:0 0 16px}"
           "blockquote{margin:0 0 20px;padding:12px 16px;background:#fff;border-left:3px solid #e3c48d;white-space:pre-wrap}"
           "input:not([type=hidden]){width:100%;font:inherit;padding:9px 10px;border:1px solid #e3e0d8;border-radius:6px;box-sizing:border-box;margin-bottom:12px}"
           ".wf textarea{margin-bottom:12px}textarea{width:100%;min-height:90px;font:inherit;padding:10px;border:1px solid #e3e0d8;border-radius:6px;box-sizing:border-box}"
           "button{font:500 15px inherit;padding:10px 18px;border-radius:4px;border:1px solid #1d1c1a;background:#1d1c1a;color:#fff;cursor:pointer}"
           "button.del{background:#fff;color:#a12b2b;border-color:#e3c3c3}.m{color:#716d65}label{display:block;margin:0 0 6px}")


def mod_page(title, inner, status=200):
    page = f"<!doctype html><meta charset=utf-8><meta name=viewport content='width=device-width,initial-scale=1'><title>{html.escape(title)}</title><style>{MOD_CSS}</style><div class=w>{inner}</div>"
    return resp(status, page, ctype="text/html")


def moderate(method, q, form):
    src = form if method == "POST" else q
    key, action, sig = src.get("k", ""), src.get("a", ""), src.get("s", "")
    if action not in ("approve", "delete") or not hmac.compare_digest(sig, sign(key, action)):
        return mod_page("Link not valid", "<h1>This link isn't valid</h1><p class=m>It may have been copied incorrectly.</p>", 403)
    try:
        pk, sk = unb64(key).split("\x1f", 1)
    except Exception:
        return mod_page("Link not valid", "<h1>This link isn't valid</h1>", 403)
    it = store().get(pk, sk)
    if not it:
        return mod_page("Not found", "<h1>Not found</h1><p class=m>It may already have been deleted.</p>", 404)
    if sk.startswith("W#"):
        return moderate_word(method, key, action, sig, it, form)
    e = html.escape
    title = it.get("title") or pk[2:]
    if method == "GET":
        state = {"pending": "Waiting for approval", "approved": "Already approved"}.get(it.get("status"), it.get("status"))
        reply = ("<label for=reply>Reply (optional, shown under the comment)</label>"
                 f"<textarea id=reply name=reply>{e(it.get('reply', ''))}</textarea><p></p>") if action == "approve" else ""
        btn = "<button>Approve comment</button>" if action == "approve" else "<button class=del>Delete comment</button>"
        inner = (f"<p class=m>{e(state)} · {e(title)}</p><h1>{e(it['name'])}</h1><blockquote>{e(it['body'])}</blockquote>"
                 f"<form method=post><input type=hidden name=k value='{e(key)}'><input type=hidden name=a value={action}>"
                 f"<input type=hidden name=s value={sig}>{reply}{btn}</form>")
        return mod_page("Review comment", inner)
    if action == "approve":
        fields = {"status": "approved", "approved": now_iso()}
        reply = clean(form.get("reply"), MAX_BODY)
        if reply:
            fields["reply"] = reply
        store().update(pk, sk, fields)
        link = f" <a href='{e(it.get('url', ''))}#comments'>View it on the post →</a>" if it.get("url") else ""
        return mod_page("Approved", f"<h1>Approved</h1><p class=m>{e(it['name'])}’s comment is now live.{link}</p>")
    store().delete_existing(pk, sk)
    return mod_page("Deleted", f"<h1>Deleted</h1><p class=m>{e(it['name'])}’s comment was removed.</p>")


# ───────────────────────── Khadi Boli dictionary contributions ─────────────────────────
WORDS_PK = "W#khadi-boli"
WORD_FIELDS = {"word": 160, "roman": 60, "standard": 60, "meaning": 400, "example": 200, "example_en": 200, "elsewhere": 80}
WORD_EDITABLE = ("word", "roman", "standard", "meaning", "example", "example_en")
DISTRICT_RE = re.compile(r"^[A-Za-z][A-Za-z ()\-]{1,39}$")
RL_WORD, RL_WORD_IP = (12, 3600), (30, 3600)
WORDS_URL = "/khadi-boli/shabdkosh/"


def public_word(it):
    w = {k: it.get(k, "") for k in WORD_FIELDS}
    w.update(id=it["sk"].rsplit("#", 1)[-1], kind=it.get("kind", "word"), districts=it.get("districts", []), name=it.get("name", ""), created=it["created"])
    return w


def get_words(origin):
    items = [public_word(it) for it in store().query(WORDS_PK, "W#") if it.get("status") == "approved"]
    return resp(200, {"words": items}, origin)


def post_word(data, ip, origin, base):
    if data.get("website"):
        return resp(202, {"status": "pending"}, origin)
    f = {k: clean(data.get(k), n) for k, n in WORD_FIELDS.items()}
    name, email = clean(data.get("name"), MAX_NAME), clean(data.get("email"), MAX_EMAIL)
    dists = data.get("districts") or []
    if not isinstance(dists, list):
        dists = []
    dists = [d for d in (clean(str(x), 40) for x in dists[:12]) if DISTRICT_RE.match(d)]
    if not f["word"]:
        return resp(400, {"error": "Please add the word."}, origin)
    if not f["meaning"] and not f["standard"]:
        return resp(400, {"error": "Please tell us what it means."}, origin)
    if data.get("consent") is not True:
        return resp(400, {"error": "Please tick the box to let us share it."}, origin)
    if email and not re.match(r"^[^@\s]+@[^@\s]+\.[^@\s]+$", email):
        return resp(400, {"error": "That email address doesn't look right. Leave it blank if you prefer."}, origin)
    if re.search(r"https?://", " ".join(f.values())):
        return resp(400, {"error": "Please leave links out."}, origin)
    visitor = str(data.get("visitor", ""))[:64]
    if not rate_ok("w:" + h("ip:" + ip), RL_WORD_IP) or (visitor and not rate_ok("wv:" + h("v:" + visitor), RL_WORD)):
        return resp(429, {"error": "You've sent a lot of words just now. Thank you! Please wait a little before adding more."}, origin)
    wid, created = uuid.uuid4().hex[:12], now_iso()
    kind = "saying" if data.get("kind") == "saying" else "word"
    item = {"pk": WORDS_PK, "sk": f"W#{created}#{wid}", "status": "pending", "kind": kind, **f, "districts": dists,
            "name": name, "email": email, "created": created, "license": "CC BY-SA 4.0"}
    store().put(item)
    notify_word(item, base)
    return resp(202, {"status": "pending", "id": wid}, origin)


def word_where(it):
    return ", ".join(it.get("districts", []) + ([it["elsewhere"]] if it.get("elsewhere") else [])) or "not given"


def notify_word(item, base):
    if not OWNER_EMAIL or not rate_ok("mail", RL_MAIL):
        return
    key = b64(item["pk"] + "\x1f" + item["sk"])
    link = lambda a: f"{base}/moderate?k={key}&a={a}&s={sign(key, a)}"
    who = item["name"] or "someone"
    rows = [("Word", item["word"] + (f"  ({item['roman']})" if item["roman"] else "")), ("Standard Hindi", item["standard"]),
            ("Meaning", item["meaning"]), ("Example", item["example"]), ("Example in English", item["example_en"]),
            ("Where", word_where(item)), ("From", who + (f" <{item['email']}>" if item["email"] else ""))]
    rows = [(k, v) for k, v in rows if v]
    text = "New Khadi Boli word\n\n" + "\n".join(f"{k}: {v}" for k, v in rows) + f"\n\nReview: {link('approve')}\nDelete: {link('delete')}\n"
    e = html.escape
    body = (f"<div style=\"font:15px/1.5 -apple-system,Segoe UI,sans-serif;max-width:560px\">"
            f"<p style=\"color:#716d65;margin:0 0 4px\">New {item['kind']} for the Khadi Boli dictionary</p>"
            f"<h2 style=\"margin:0 0 16px;font:400 34px/1.3 serif;color:#b0582a\">{e(item['word'])}</h2><table style=\"border-collapse:collapse;margin-bottom:20px\">"
            + "".join(f"<tr><td style=\"color:#716d65;padding:3px 14px 3px 0;vertical-align:top\">{e(k)}</td><td style=\"padding:3px 0\">{e(v)}</td></tr>" for k, v in rows[1:])
            + f"</table><a href=\"{link('approve')}\" style=\"display:inline-block;background:#1d1c1a;color:#fff;padding:10px 18px;border-radius:4px;text-decoration:none;margin-right:8px\">Review, edit and approve</a>"
            f"<a href=\"{link('delete')}\" style=\"display:inline-block;color:#1d1c1a;padding:10px 18px;border:1px solid #e3e0d8;border-radius:4px;text-decoration:none\">Delete</a></div>")
    try:
        mailer().send(OWNER_EMAIL, f"New Khadi Boli {item['kind']} from {who}: {item['word']}", text, body)
    except Exception as ex:
        log.error("mail failed: %r", ex)


def moderate_word(method, key, action, sig, it, form):
    e, pk, sk = html.escape, it["pk"], it["sk"]
    if method == "GET":
        state = {"pending": "Waiting for approval", "approved": "Already live"}.get(it.get("status"), it.get("status"))
        meta = f"<p class=m>{e(state)} · from {e(it.get('name') or 'someone')} · {e(word_where(it))}</p>"
        if action == "delete":
            return mod_page("Delete word", meta + f"<h1>{e(it['word'])}</h1><blockquote>{e(it.get('meaning', ''))}</blockquote>"
                            f"<form method=post><input type=hidden name=k value='{e(key)}'><input type=hidden name=a value=delete>"
                            f"<input type=hidden name=s value={sig}><button class=del>Delete word</button></form>")
        labels = {"word": "Word (Devanagari)", "roman": "In English letters", "standard": "Standard Hindi",
                  "meaning": "Meaning", "example": "Example sentence", "example_en": "Example in English"}
        fields = "".join(f"<label for={k}>{labels[k]}</label>" + (
            f"<textarea id={k} name={k}>{e(it.get(k, ''))}</textarea>" if k == "meaning" else
            f"<input id={k} name={k} value='{e(it.get(k, ''))}'>") for k in WORD_EDITABLE)
        return mod_page("Review word", meta + f"<h1>Review a word</h1><p class=m>Fix anything before it goes live.</p>"
                        f"<form method=post class=wf><input type=hidden name=k value='{e(key)}'><input type=hidden name=a value=approve>"
                        f"<input type=hidden name=s value={sig}>{fields}<p></p><button>Approve and publish</button></form>")
    if action == "approve":
        upd = {k: clean(form.get(k), WORD_FIELDS[k]) for k in WORD_EDITABLE if k in form}
        if not upd.get("word", it["word"]):
            return mod_page("Missing word", "<h1>The word can't be empty</h1><p class=m>Go back and fill it in.</p>", 400)
        store().update(pk, sk, {**upd, "status": "approved", "approved": now_iso()})
        word = upd.get("word", it["word"])
        return mod_page("Approved", f"<h1>Approved</h1><p class=m>{e(word)} is now in the dictionary. <a href='https://panwar.dev{WORDS_URL}'>See it →</a></p>")
    store().delete_existing(pk, sk)
    return mod_page("Deleted", f"<h1>Deleted</h1><p class=m>{e(it['word'])} was removed.</p>")


# Connect during Lambda's init phase (faster CPU, not counted against the request timeout).
if os.environ.get("TABLE") and os.environ.get("AWS_LAMBDA_FUNCTION_NAME"):
    _store = DynamoStore(os.environ["TABLE"])


# ───────────────────────── entry point ─────────────────────────
def handler(event, context=None):
    http = event.get("requestContext", {}).get("http", {})
    method, path = http.get("method", "GET"), event.get("rawPath", "/")
    ip = http.get("sourceIp", "0.0.0.0")
    headers = {k.lower(): v for k, v in (event.get("headers") or {}).items()}
    req_origin = headers.get("origin", "")
    origin = req_origin if req_origin in ALLOWED_ORIGINS else None
    q = {k: v for k, v in (event.get("queryStringParameters") or {}).items()}
    raw = event.get("body") or ""
    if event.get("isBase64Encoded"):
        raw = base64.b64decode(raw).decode("utf-8", "replace")
    proto = headers.get("x-forwarded-proto", "https")
    base = f"{proto}://{headers.get('host', '')}"

    try:
        if path == "/moderate":
            form = {k: v[0] for k, v in parse_qs(raw, keep_blank_values=True).items()} if method == "POST" else {}
            return moderate(method, q, form)
        if method == "OPTIONS":
            return resp(204, None, origin)
        if req_origin and not origin:
            return resp(403, {"error": "Origin not allowed."})
        data = {}
        if method == "POST":
            if len(raw) > 8000:
                return resp(413, {"error": "That's too long."}, origin)
            data = json.loads(raw or "{}")
            if not isinstance(data, dict):
                return resp(400, {"error": "Bad request."}, origin)
        if path == "/reactions":
            return get_reactions(q, origin) if method == "GET" else post_reactions(data, ip, origin)
        if path == "/comments":
            return get_comments(q, origin) if method == "GET" else post_comment(data, ip, origin, base)
        if path == "/words":
            return get_words(origin) if method == "GET" else post_word(data, ip, origin, base)
        return resp(404, {"error": "Not found."}, origin)
    except json.JSONDecodeError:
        return resp(400, {"error": "Bad request."}, origin)
    except Exception as ex:
        log.error("error: %r", ex)
        return resp(500, {"error": "Something went wrong on our side. Please try again."}, origin)
