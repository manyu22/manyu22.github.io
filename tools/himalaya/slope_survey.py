"""How steep is the Hindu Kush Himalaya? Area and hidden ground by slope class (GLO-90, ICIMOD boundary).
Optionally restrict to a Natural Earth country (e.g. Nepal) and choose the DEM resolution.
usage: slope_survey.py [--country Nepal] [--res 90|30]
"""
import argparse, glob, json, re
import numpy as np, rasterio, shapely, pyogrio
from rasterio.features import geometry_mask

ap = argparse.ArgumentParser(); ap.add_argument("--country"); ap.add_argument("--res", default="90"); a = ap.parse_args()
R = 6371007.2
_, _, wkb, _ = pyogrio.raw.read(".cache/hkh_boundary/data/outline.shp")
region = shapely.union_all(shapely.from_wkb(wkb))
if a.country:
    _, _, w2, _ = pyogrio.raw.read(".cache/ne/ne_50m_admin_0_countries.shp", columns=["NAME"], where=f"NAME = '{a.country}'")
    region = shapely.intersection(region, shapely.from_wkb(w2[0]))
shapely.prepare(region)
EDGES = [0, 5, 10, 20, 30, 45, 60, 90]
plan_c = np.zeros(len(EDGES) - 1); surf_c = np.zeros(len(EDGES) - 1)
pat = ".cache/glo90/*_COG_30_*.tif" if a.res == "90" else ".cache/glo30/*_COG_10_*.tif"
for p in sorted(glob.glob(pat)):
    m = re.search(r"_([NS])(\d+)_00_([EW])(\d+)_00_", p)
    lat = int(m[2]); lon = int(m[4]); box = shapely.box(lon, lat, lon + 1, lat + 1)
    if not region.intersects(box): continue
    with rasterio.open(p) as r:
        z = r.read(1).astype(np.float64); t = r.transform
    clip = region.intersection(box)
    inside = geometry_mask([clip], out_shape=z.shape, transform=t, invert=True)
    if not inside.any(): continue
    h, w = z.shape; dl = np.radians(abs(t.a)); dlat = np.radians(abs(t.e))
    le = np.radians(t.f) - dlat * np.arange(h + 1); lm = (le[:-1] + le[1:]) / 2
    cell = (R * R * dl * np.abs(np.sin(le[:-1]) - np.sin(le[1:])))[:, None] * np.ones((1, w))
    gy, gx = np.gradient(z); sx = gx / (R * np.cos(lm) * dl)[:, None]; sy = gy / (R * dlat)
    slope = np.degrees(np.arctan(np.hypot(sx, sy))); f = np.sqrt(1 + sx * sx + sy * sy)
    ci = np.clip(np.digitize(slope, EDGES) - 1, 0, len(EDGES) - 2)
    np.add.at(plan_c, ci[inside], cell[inside]); np.add.at(surf_c, ci[inside], (cell * f)[inside])
P, S = plan_c.sum(), surf_c.sum()
name = a.country or "Hindu Kush Himalaya (ICIMOD)"
print(f"{name} at {a.res} m: map {P/1e6:,.0f} km², surface {S/1e6:,.0f} km², hidden +{(S-P)/1e6:,.0f} km² (+{(S/P-1)*100:.1f}%)")
print("slope class   share of map area   share of hidden ground")
for i in range(len(EDGES) - 1):
    print(f"  {EDGES[i]:>2}–{EDGES[i+1]:<2}°        {plan_c[i]/P*100:5.1f}%            {(surf_c[i]-plan_c[i])/(S-P)*100:5.1f}%")
mean_slope = None
json.dump({"name": name, "res_m": int(a.res), "map_km2": round(P / 1e6), "surface_km2": round(S / 1e6),
           "classes": [{"from": EDGES[i], "to": EDGES[i + 1], "map_share": round(plan_c[i] / P, 4),
                        "hidden_share": round((surf_c[i] - plan_c[i]) / (S - P), 4)} for i in range(len(EDGES) - 1)]},
          open(f"out/slopes_{(a.country or 'hkh').lower()}_{a.res}.json", "w"), indent=1)
