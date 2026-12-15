"""One-off: carry the Disqus history (found on each post's public Disqus thread) into the responses store.

    python3 comments-api/seed_disqus_history.py --local
    python3 comments-api/seed_disqus_history.py --table panwar-responses --profile panwar-deployer

Safe to run more than once. --table needs boto3 (pip install boto3); already applied to AWS on 2026-12-15.
"""
import argparse, os, sys
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, "lambda"))
import app  # noqa: E402

COMMENTS = [  # Disqus thread 9190341736
    {"post": "/poetry/2022/05/27/kar-rhe-din-aise.html", "title": "काट रहे दिन", "id": "6146647396",
     "name": "Amrish khari", "created": "2023-03-26T12:39:18Z", "body": "Keep it up bro ,and superb lines"},
]
LIKES = {  # Disqus thread "recommend" counts → ❤️
    "/blog/2022/12/23/making-a-case-for-documentation.html": 1,
}

ap = argparse.ArgumentParser()
g = ap.add_mutually_exclusive_group(required=True)
g.add_argument("--local", action="store_true")
g.add_argument("--table")
ap.add_argument("--profile")
a = ap.parse_args()
if a.profile:
    os.environ["AWS_PROFILE"] = a.profile
st = app.MemoryStore(os.path.join(HERE, ".dev-data.json")) if a.local else app.DynamoStore(a.table)

for c in COMMENTS:
    ok = st.put_new({"pk": "P#" + c["post"], "sk": f"C#{c['created']}#dq{c['id']}", "status": "approved",
                     "name": c["name"], "body": c["body"], "email": "", "created": c["created"], "approved": c["created"],
                     "title": c["title"], "url": "", "source": "disqus"})
    print(("added" if ok else "already there") + f": comment by {c['name']} on {c['post']}")
for post, n in LIKES.items():
    # a marker per carried-over like keeps this idempotent
    if st.put_new({"pk": "P#" + post, "sk": "RV#heart#disqus-history", "created": "2022-12-24T07:51:46Z", "source": "disqus"}):
        st.add("P#" + post, "RC#heart", n)
        print(f"added: {n} ❤️ on {post}")
    else:
        print(f"already there: ❤️ on {post}")
