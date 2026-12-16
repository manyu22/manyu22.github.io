"""Rivers of the Hindu Kush Himalaya from HydroRIVERS v1.0 (Lehner & Grill 2013; WWF HydroSHEDS).

1. Drawing layer: reaches inside the explorer box with upstream area >= 8,000 km2, simplified, with
   modelled long-term average discharge (DIS_AV_CMS, WaterGAP 1971-2000).
2. "Water leaving the mountains": every reach that starts inside the ICIMOD HKH boundary and flows
   to a reach outside it. Their discharge is summed and grouped by river system (MAIN_RIV),
   then the system is named from the location of its mouth.
"""
import json, os
import numpy as np, pyogrio, shapely

SHP = ".cache/hydro/HydroRIVERS_v10_as_shp/HydroRIVERS_v10_as.shp"
OUT = "../../himalaya/data"
BOX = (60.0, 15.0, 106.0, 40.0)

_, _, wkb, _ = pyogrio.raw.read(".cache/hkh_boundary/data/outline.shp")
region = shapely.union_all(shapely.from_wkb(wkb)); shapely.prepare(region)

cols = ["HYRIV_ID", "NEXT_DOWN", "MAIN_RIV", "UPLAND_SKM", "DIS_AV_CMS", "ORD_FLOW", "ENDORHEIC"]
meta, fid, geom, fields = pyogrio.raw.read(SHP, columns=cols, bbox=(BOX[0] - 1, BOX[1] - 1, BOX[2] + 1, BOX[3] + 1), where="UPLAND_SKM >= 50")
F = dict(zip(meta["fields"], fields))
g = shapely.from_wkb(geom)
ids = F["HYRIV_ID"]; nxt = F["NEXT_DOWN"]; main = F["MAIN_RIV"]; up = F["UPLAND_SKM"]; q = F["DIS_AV_CMS"]
print("reaches read:", len(ids))

# reach start/end points: HydroRIVERS lines are digitised downstream
start = shapely.get_point(g, 0); end = shapely.get_point(g, -1)
s_in = shapely.contains(region, start); e_in = shapely.contains(region, end)
idx = {int(i): k for k, i in enumerate(ids)}
def inside_next(k):
    n = int(nxt[k])
    if n == 0 or n not in idx:          # flows to sea/sink or to a reach we didn't read (outside box) -> outside
        return False if n else bool(e_in[k])
    return bool(s_in[idx[n]])
crossing = [k for k in range(len(ids)) if s_in[k] and not inside_next(k)]
def reenters(k):
    """Walk downstream from an exiting reach; True if the river comes back inside the boundary."""
    n, seen = int(nxt[k]), 0
    while n and n in idx and seen < 100000:
        j = idx[n]
        if s_in[j]: return True
        n, seen = int(nxt[j]), seen + 1
    return False
exiting = [k for k in crossing if not reenters(k)]
print("boundary crossings:", len(crossing), "| final exits:", len(exiting))

# outlets (mouths) of each system: the reach whose id == MAIN_RIV (may be far outside the box)
systems = sorted({int(main[k]) for k in exiting})
where = "HYRIV_ID IN (" + ",".join(map(str, systems)) + ")"
m2, _, g2, f2 = pyogrio.raw.read(SHP, columns=["HYRIV_ID", "UPLAND_SKM", "ENDORHEIC"], where=where)
mouth = {int(i): shapely.get_point(shapely.from_wkb(w), -1) for i, w in zip(f2[0], g2)}
mouth_up = {int(i): float(u) for i, u in zip(f2[0], f2[1])}

NAMES = [  # (name, mouth lon, lat, radius deg)
    ("Ganges–Brahmaputra–Meghna", 90.5, 22.3, 2.0), ("Indus", 67.5, 24.0, 1.5), ("Yangtze", 121.5, 31.5, 1.5),
    ("Yellow River", 119.0, 37.7, 1.5), ("Mekong", 106.5, 9.8, 1.5), ("Salween", 97.6, 16.4, 1.0),
    ("Irrawaddy", 95.0, 16.0, 1.6), ("Amu Darya", 59.5, 43.6, 2.5), ("Tarim", 87.5, 40.5, 4.0),
]
def name_of(sid):
    p = mouth.get(sid)
    if p is None: return None
    for n, x, y, r in NAMES:
        if abs(p.x - x) <= r and abs(p.y - y) <= r: return n
    return None

flow = {}
for k in exiting:
    n = name_of(int(main[k])) or "Other rivers"
    flow[n] = flow.get(n, 0.0) + float(q[k])
total = sum(flow.values())
ranked = sorted(flow.items(), key=lambda x: -x[1])
for n, v in ranked: print(f"  {n:<28} {v:>10,.0f} m³/s  {v/total*100:5.1f}%")
print(f"  TOTAL leaving the HKH       {total:>10,.0f} m³/s  = {total*86400*365.25/1e9:,.0f} km³ per year")

# drawing layer: big rivers inside the box, merged into long lines per discharge class, simplified
CLASSES = [0, 100, 500, 2000, 8000, 1e9]
buckets = {i: [] for i in range(len(CLASSES) - 1)}
for k in range(len(ids)):
    if up[k] < 8000: continue
    b = shapely.bounds(g[k])
    if b[2] < BOX[0] or b[0] > BOX[2] or b[3] < BOX[1] or b[1] > BOX[3]: continue
    ci = int(np.digitize(q[k], CLASSES) - 1)
    buckets[ci].append(g[k])
draw = []
for ci, lines in buckets.items():
    if not lines: continue
    merged = shapely.line_merge(shapely.union_all(lines))
    parts = list(merged.geoms) if hasattr(merged, "geoms") else [merged]
    for part in parts:
        c = np.round(shapely.get_coordinates(shapely.simplify(part, 0.015)), 2)
        if len(c) >= 2:
            draw.append({"k": ci, "c": c.tolist()})
json.dump({"source": "HydroRIVERS v1.0 (Lehner & Grill 2013, WWF HydroSHEDS); discharge = WaterGAP modelled long-term average 1971-2000",
           "classes_m3s": CLASSES[:-1], "lines": draw}, open(f"{OUT}/rivers.json", "w"), separators=(",", ":"))
json.dump({"total_m3s": round(total), "total_km3_per_year": round(total * 86400 * 365.25 / 1e9),
           "by_river": [{"river": n, "m3s": round(v), "share": round(v / total, 4)} for n, v in ranked]},
          open("out/rivers_out.json", "w"), indent=1, ensure_ascii=False)
print("drawing reaches:", len(draw), "file KB:", os.path.getsize(f"{OUT}/rivers.json") // 1024)
