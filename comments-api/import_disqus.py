"""Import comments from a Disqus export into the responses store.

Get the export from Disqus: Admin → (site z2a-dev) → Community → Export,
then unzip the emailed .xml.gz file.

    # preview only (nothing is written)
    python3 comments-api/import_disqus.py export.xml --dry-run

    # into the local test store used by dev_server.py
    python3 comments-api/import_disqus.py export.xml --local

    # into the real DynamoDB table after deployment
    python3 comments-api/import_disqus.py export.xml --table <TableName> --profile panwar

Only visible comments are imported: deleted and spam comments are skipped.
Imported comments are marked approved. Running the script again does not
create duplicates. Replies keep a note of who they were replying to, and
your own replies (matched by --owner) are attached under the comment they
answer, the same way replies from the moderation page are shown.
"""
import argparse
import html
import os
import re
import sys
import urllib.request
import xml.etree.ElementTree as ET
from datetime import datetime, timezone
from urllib.parse import urlsplit

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, "lambda"))
import app  # noqa: E402

NS = {"d": "http://disqus.com", "dsq": "http://disqus.com/disqus-internals"}
DSQ_ID = "{http://disqus.com/disqus-internals}id"


def text(el, path):
    x = el.find(path, NS)
    return (x.text or "").strip() if x is not None and x.text else ""


def to_plain(message):
    """Disqus stores comment HTML; keep the words, line breaks and link targets."""
    s = message or ""
    s = re.sub(r"<a [^>]*href=\"([^\"]+)\"[^>]*>(.*?)</a>",
               lambda m: m.group(2) if m.group(2).strip() in m.group(1) else f"{m.group(2)} ({m.group(1)})", s, flags=re.S | re.I)
    s = re.sub(r"<br\s*/?>", "\n", s, flags=re.I)
    s = re.sub(r"</p>\s*<p[^>]*>", "\n\n", s, flags=re.I)
    s = re.sub(r"<[^>]+>", "", s)
    return app.clean(html.unescape(s), app.MAX_BODY)


def iso(s):
    try:
        return datetime.strptime(s, "%Y-%m-%dT%H:%M:%SZ").replace(tzinfo=timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
    except ValueError:
        return s


def site_paths(feed):
    try:
        with urllib.request.urlopen(feed, timeout=10) as r:
            xml = r.read().decode()
        return [urlsplit(u).path for u in re.findall(r"<link>([^<]+)</link>", xml)[1:]]
    except Exception as e:
        print(f"! Couldn't read {feed} ({e}); thread URLs will be used as-is.")
        return []


def match_path(link, known, overrides):
    p = urlsplit(link).path or "/"
    if p in overrides:
        return overrides[p]
    if not known or p in known:
        return p
    cands = {p, p.rstrip("/") + ".html", re.sub(r"\.html$", "", p), p.rstrip("/")}
    for k in known:
        if k in cands or re.sub(r"\.html$", "", k) in cands:
            return k
    slug = re.sub(r"\.html$", "", p.rstrip("/").rsplit("/", 1)[-1])
    hits = [k for k in known if re.sub(r"\.html$", "", k.rsplit("/", 1)[-1]) == slug]
    return hits[0] if len(hits) == 1 else None


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("export")
    where = ap.add_mutually_exclusive_group(required=True)
    where.add_argument("--dry-run", action="store_true")
    where.add_argument("--local", action="store_true", help="write to comments-api/.dev-data.json")
    where.add_argument("--table", help="DynamoDB table name")
    ap.add_argument("--profile", help="AWS profile for --table")
    ap.add_argument("--feed", default="http://127.0.0.1:4000/feed.xml", help="site feed used to match old URLs to posts")
    ap.add_argument("--owner", action="append", default=[], help="your Disqus display name or username (repeatable)")
    ap.add_argument("--map", action="append", default=[], help="old-path=new-path for threads that don't match automatically")
    a = ap.parse_args()

    root = ET.parse(a.export).getroot()
    threads = {t.get(DSQ_ID): {"link": text(t, "d:link"), "title": text(t, "d:title")} for t in root.findall("d:thread", NS)}
    posts = root.findall("d:post", NS)
    known = site_paths(a.feed)
    overrides = dict(m.split("=", 1) for m in a.map)
    owners = {o.lower() for o in a.owner}

    by_id, skipped = {}, {"deleted": 0, "spam": 0}
    for p in posts:
        if text(p, "d:isDeleted") == "true":
            skipped["deleted"] += 1
            continue
        if text(p, "d:isSpam") == "true":
            skipped["spam"] += 1
            continue
        th = p.find("d:thread", NS)
        par = p.find("d:parent", NS)
        name = text(p, "d:author/d:name") or text(p, "d:author/d:username") or "Guest"
        by_id[p.get(DSQ_ID)] = {
            "id": p.get(DSQ_ID), "thread": th.get(DSQ_ID) if th is not None else None,
            "parent": par.get(DSQ_ID) if par is not None else None,
            "name": app.clean(name, app.MAX_NAME), "body": to_plain(text(p, "d:message")),
            "created": iso(text(p, "d:createdAt")),
            "owner": name.lower() in owners or text(p, "d:author/d:username").lower() in owners,
        }

    plan, unmatched = [], {}
    for c in sorted(by_id.values(), key=lambda c: c["created"]):
        th = threads.get(c["thread"], {})
        path = match_path(th.get("link", ""), known, overrides)
        if not path or not app.POST_RE.match(path):
            unmatched.setdefault(th.get("link", "?"), 0)
            unmatched[th.get("link", "?")] += 1
            continue
        parent = by_id.get(c["parent"]) if c["parent"] else None
        if c["owner"] and parent and not parent.get("_reply"):
            parent["_reply"] = c["body"]          # shown as your reply under the comment
            continue
        c["path"], c["title"] = path, th.get("title", "")
        if parent:
            c["in_reply_to"] = parent["name"]
        plan.append(c)

    print(f"Disqus export: {len(threads)} threads, {len(posts)} comments "
          f"({skipped['deleted']} deleted, {skipped['spam']} spam skipped)")
    per = {}
    for c in plan:
        per.setdefault(c["path"], 0)
        per[c["path"]] += 1
    for path, n in sorted(per.items()):
        print(f"  {n:3d}  {path}")
    if unmatched:
        print("Not matched to a current post (use --map old-path=new-path):")
        for link, n in unmatched.items():
            print(f"  {n:3d}  {link}")
    if a.dry_run:
        print("Dry run: nothing written.")
        return

    if a.local:
        st = app.MemoryStore(os.path.join(HERE, ".dev-data.json"))
    else:
        if a.profile:
            os.environ["AWS_PROFILE"] = a.profile
        st = app.DynamoStore(a.table)
    new = 0
    for c in plan:
        item = {"pk": "P#" + c["path"], "sk": f"C#{c['created']}#dq{c['id']}", "status": "approved",
                "name": c["name"], "body": c["body"], "email": "", "created": c["created"],
                "approved": c["created"], "title": c["title"], "url": "", "source": "disqus"}
        if c.get("in_reply_to"):
            item["in_reply_to"] = c["in_reply_to"]
        if c.get("_reply"):
            item["reply"] = c["_reply"]
        if not item["body"]:
            continue
        new += 1 if st.put_new(item) else 0
    print(f"Imported {new} new comment(s); {len(plan) - new} were already there.")


if __name__ == "__main__":
    main()
