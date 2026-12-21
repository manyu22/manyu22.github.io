"""Fully read every 30 m tile; re-download any that fail (up to 3 tries)."""
import subprocess, rasterio
from concurrent.futures import ThreadPoolExecutor
names = [l.strip() for l in open(".cache/hkh_tiles30.txt") if l.strip()]
def ok(n):
    try:
        with rasterio.open(f".cache/glo30/{n}.tif") as r: r.read(1)
        return True
    except Exception: return False
def check(n):
    for t in range(3):
        if ok(n): return (n, t)
        subprocess.run(["curl", "-s", "--retry", "4", "-o", f".cache/glo30/{n}.tif", f"https://copernicus-dem-30m.s3.amazonaws.com/{n}/{n}.tif"])
    return (n, None if not ok(n) else 3)
with ThreadPoolExecutor(6) as ex: res = list(ex.map(check, names))
fixed = [n for n, t in res if t]; failed = [n for n, t in res if t is None]
print(f"{len(names)} tiles fully read · re-downloaded {len(fixed)} {fixed} · still failing {len(failed)} {failed}")
