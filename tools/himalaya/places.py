"""Clickable places for the explorer, enriched from our own computed grids.

Heights of named peaks are the commonly cited survey values; 'fold' and 'grid elevation' come from the
0.1 deg grid computed by compute_hkh.py (Copernicus DEM GLO-90 inside the ICIMOD boundary).
Also writes the Italy outline (Natural Earth 1:50m, public domain) for the scale comparison.
"""
import argparse, json
import numpy as np, pyogrio, shapely

ap = argparse.ArgumentParser(); ap.add_argument("--res", default="30"); A = ap.parse_args()
g = np.load("out/hkh_grid.npz" if A.res == "90" else f"out/hkh_grid_{A.res}.npz")
plan, surf, zmean = g["plan_km2"], g["surf_km2"], g["zmean"]
lon0, lat0, step = float(g["lon0"]), float(g["lat0"]), float(g["step"])

def cell(lon, lat, r=1):
    i, j = int((lat0 - lat) / step), int((lon - lon0) / step)
    p = plan[i - r:i + r + 1, j - r:j + r + 1].sum(); s = surf[i - r:i + r + 1, j - r:j + r + 1].sum()
    return (round((s / p - 1) * 100, 1) if p > 0 else None)

PLACES = [
    # id, name, lon, lat, kind, height_m (survey), blurb
    ("everest", "Mount Everest · Sagarmatha · Chomolungma", 86.925, 27.988, "peak", 8849,
     "The highest point on Earth, on the border of Nepal and China. Its height of 8,848.86 m comes from the joint China–Nepal survey of 2020."),
    ("k2", "K2", 76.513, 35.881, "peak", 8611,
     "The second-highest mountain, in the Karakoram, one of the most deeply folded parts of the region in our calculation."),
    ("kangchenjunga", "Kangchenjunga", 88.147, 27.703, "peak", 8586,
     "The third-highest mountain, on the border of Nepal and Sikkim in India."),
    ("nangaparbat", "Nanga Parbat", 74.589, 35.237, "peak", 8126,
     "The western anchor of the Himalaya. Its Rupal face rises about 4,600 m from base to summit, one of the tallest mountain faces anywhere."),
    ("tirichmir", "Tirich Mir", 71.842, 36.255, "peak", 7708,
     "The highest peak of the Hindu Kush, at the western end of the region."),
    ("namchabarwa", "Namcha Barwa", 95.059, 29.631, "peak", 7782,
     "The eastern anchor of the Himalaya, where the Yarlung Tsangpo bends around it through one of the deepest canyons on Earth."),
    ("kailash", "Mount Kailash", 81.312, 31.067, "peak", 6638,
     "A peak sacred to four religions. The headwaters of the Indus, Sutlej, Karnali and Yarlung Tsangpo (Brahmaputra) all rise near it."),
    ("gaumukh", "Gaumukh, source of the Ganga", 79.081, 30.926, "source", None,
     "The snout of the Gangotri Glacier, where the Bhagirathi, the source stream of the Ganga, emerges from the ice."),
    ("changtang", "The Changtang", 85.0, 33.5, "plateau", None,
     "A vast high plateau of northern Tibet, mostly above 4,500 m. It is high but gentle, so ironing it flat adds very little ground."),
    ("baltoro", "Baltoro Glacier", 76.40, 35.73, "glacier", None,
     "One of the longest glaciers outside the polar regions, flowing past K2 and the Gasherbrum peaks in the Karakoram."),
    ("tsangpo", "Yarlung Tsangpo Grand Canyon", 94.95, 29.75, "canyon", None,
     "Where the Yarlung Tsangpo (Brahmaputra) cuts through the eastern Himalaya, carving one of the deepest canyons on Earth."),
    ("threeparallel", "Three Parallel Rivers", 98.9, 27.6, "rivers", None,
     "The Jinsha (Yangtze), Lancang (Mekong) and Nu (Salween) run side by side here in deep gorges, a UNESCO World Heritage Site of exceptional biodiversity."),
    ("kathmandu", "Kathmandu Valley", 85.32, 27.71, "city", None,
     "A valley city in Nepal's mid-hills, where the Himalaya's green middle belt is home to millions."),
]
out = []
for pid, name, lon, lat, kind, h, blurb in PLACES:
    i, j = int((lat0 - lat) / step), int((lon - lon0) / step)
    out.append({"id": pid, "name": name, "lon": lon, "lat": lat, "kind": kind, "height_m": h, "text": blurb,
                "fold_pct": cell(lon, lat), "grid_mean_m": None if np.isnan(zmean[i, j]) else int(zmean[i, j])})
    print(f"{name[:34]:<34} fold {out[-1]['fold_pct']}%  mean elev {out[-1]['grid_mean_m']} m")
json.dump({"note": f"fold_pct = extra true surface vs map area in a ~30 km square around the point (Copernicus GLO-{A.res}, our calculation)",
           "places": out}, open("../../himalaya/data/places.json", "w"), indent=1, ensure_ascii=False)

# Italy outline for the scale comparison
meta, _, wkb, f = pyogrio.raw.read(".cache/ne/ne_50m_admin_0_countries.shp", columns=["NAME"], where="NAME = 'Italy'")
italy = shapely.from_wkb(wkb[0])
parts = sorted(italy.geoms, key=lambda p: -p.area)[:3] if hasattr(italy, "geoms") else [italy]
from pyproj import Geod
area = abs(Geod(ellps="WGS84").geometry_area_perimeter(italy)[0]) / 1e6
json.dump({"name": "Italy", "area_km2_natural_earth": round(area), "source": "Natural Earth 1:50m (public domain)",
           "rings": [np.round(shapely.get_coordinates(shapely.simplify(p.exterior, 0.03)), 2).tolist() for p in parts]},
          open("../../himalaya/data/italy.json", "w"), separators=(",", ":"))
print("Italy (Natural Earth outline) area km²:", round(area))
