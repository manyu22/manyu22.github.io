"""Assemble the explorer's numbers (himalaya/data/stats.json) and the fold map from a given resolution.

usage: make_stats.py --res 30     (90 m results are kept as the comparison reference)
Needs: out/hkh_totals[_30].json, out/hkh_grid[_30].npz, out/slopes_hkh_<res>.json, out/slopes_nepal_{90,30}.json,
       out/ruler.json, out/rivers_out.json
"""
import argparse, json
import numpy as np
from PIL import Image

ap = argparse.ArgumentParser(); ap.add_argument("--res", default="30"); A = ap.parse_args()
SUF = "" if A.res == "90" else "_" + A.res
OUT = "../../himalaya/data"
t = json.load(open(f"out/hkh_totals{SUF}.json")); t90 = json.load(open("out/hkh_totals.json"))
slopes = json.load(open(f"out/slopes_hkh_{A.res}.json"))
n90 = json.load(open("out/slopes_nepal_90.json")); n30 = json.load(open("out/slopes_nepal_30.json"))

ITALY = 302073   # km², ISTAT
# areas in km²: Italy (ISTAT); Indian states (Census of India 2011); Nepal (official); Germany (Destatis)
CANDIDATES = [("Uttar Pradesh and Uttarakhand combined", 240928 + 53483), ("Uttar Pradesh and Bihar combined", 240928 + 94163),
              ("Uttar Pradesh, Uttarakhand and Bihar combined", 240928 + 53483 + 94163), ("Maharashtra", 307713),
              ("Rajasthan", 342239), ("Germany", 357588), ("Nepal twice over", 2 * 147516)]
extra = t["extra_km2"]
best = min(CANDIDATES, key=lambda c: abs(c[1] / extra - 1))
compare = {"label": best[0], "km2": best[1]} if abs(best[1] / extra - 1) <= 0.06 else None

stats = {
    "res_m": int(A.res), "map_km2": t["map_area_km2"], "surface_km2": t["surface_area_km2"], "extra_km2": extra, "ratio": t["ratio"],
    "ref90": {"surface_km2": t90["surface_area_km2"], "extra_km2": t90["extra_km2"], "ratio": t90["ratio"]},
    "bands": [b for b in t["bands"] if b["map_km2"]],
    "slopes": [{"from": c["from"], "to": c["to"], "map_share": c["map_share"], "hidden_share": c["hidden_share"]} for c in slopes["classes"]],
    "nepal": {"map_km2": n30["map_km2"], "hidden90_km2": n90["surface_km2"] - n90["map_km2"],
              "pct90": round((n90["surface_km2"] / n90["map_km2"] - 1) * 100, 1),
              "hidden30_km2": n30["surface_km2"] - n30["map_km2"], "pct30": round((n30["surface_km2"] / n30["map_km2"] - 1) * 100, 1)},
    "ruler": json.load(open("out/ruler.json")), "rivers": json.load(open("out/rivers_out.json")),
    "italy_km2": ITALY, "compare": compare,
}
json.dump(stats, open(f"{OUT}/stats.json", "w"), indent=1, ensure_ascii=False)
print(f"{A.res} m: map {stats['map_km2']:,} · surface {stats['surface_km2']:,} · hidden {extra:,} km² (+{(t['ratio']-1)*100:.2f}%) "
      f"= {stats['map_km2']/ITALY:.1f} Italys on the map, +{extra/ITALY:.2f} Italys hidden; compare: {compare}")

# fold map from this resolution's grid
g = np.load(f"out/hkh_grid{SUF}.npz"); plan, surf = g["plan_km2"], g["surf_km2"]
with np.errstate(invalid="ignore", divide="ignore"):
    ex = np.where(plan > 0, (surf / plan - 1) * 100, 0)
Image.fromarray(np.dstack([np.clip(ex * 4, 0, 255).astype(np.uint8), np.zeros_like(plan, np.uint8), np.zeros_like(plan, np.uint8),
                           (plan > 0).astype(np.uint8) * 255]), "RGBA").save(f"{OUT}/fold.png", optimize=True)
print("fold.png rebuilt; steepest 10 km cell +%.1f%%" % np.nanmax(ex))
