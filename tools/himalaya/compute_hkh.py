"""Flat (map) vs true 3D surface area of the Hindu Kush Himalaya.

Inputs
  .cache/hkh_boundary/data/outline.shp   ICIMOD, Outline Boundary of HKH Region (doi:10.26066/RDS.3924), CC BY 4.0
  .cache/glo90/*.tif                     Copernicus DEM GLO-90 (ESA), 3 arc-second tiles

Method (per 90 m pixel inside the boundary)
  map area      = equal-area cell on a sphere of the authalic radius
  surface area  = map area x sqrt(1 + (dz/dx)^2 + (dz/dy)^2), slopes by central differences
Outputs
  out/hkh_totals.json      totals, by elevation band, tile counts
  out/hkh_grid.npz         0.1 deg grid of map area, surface area, mean/max elevation (for the explorer)
"""
import argparse, glob, json, os, re, time
import numpy as np, rasterio, shapely, pyogrio
from rasterio.features import geometry_mask

ap = argparse.ArgumentParser(); ap.add_argument("--res", default="90"); ARGS = ap.parse_args()
SUF = "" if ARGS.res == "90" else "_" + ARGS.res
PATTERN = ".cache/glo90/*_COG_30_*.tif" if ARGS.res == "90" else ".cache/glo30/*_COG_10_*.tif"
R = 6371007.2
BANDS = [0, 500, 1000, 1500, 2000, 2500, 3000, 3500, 4000, 4500, 5000, 5500, 6000, 6500, 7000, 8000, 9000]
GRID = 0.1  # degrees, summary grid for the explorer

os.makedirs("out", exist_ok=True)
_, _, wkb, _ = pyogrio.raw.read(".cache/hkh_boundary/data/outline.shp")
region = shapely.union_all(shapely.from_wkb(wkb))
shapely.prepare(region)
minx, miny, maxx, maxy = region.bounds

gx0, gy1 = np.floor(minx), np.ceil(maxy)
gw = int(np.ceil((maxx - gx0) / GRID)); gh = int(np.ceil((gy1 - miny) / GRID))
g_plan = np.zeros((gh, gw)); g_surf = np.zeros((gh, gw))
g_zsum = np.zeros((gh, gw)); g_zmax = np.full((gh, gw), -1e9)

tot_plan = tot_surf = 0.0
band_plan = np.zeros(len(BANDS) - 1); band_surf = np.zeros(len(BANDS) - 1)
used = missing_sea = 0
peak = (-1, None)
t0 = time.time()

def tile_box(name):
    m = re.search(r"_([NS])(\d+)_00_([EW])(\d+)_00_", name)
    lat = int(m[2]) * (1 if m[1] == "N" else -1); lon = int(m[4]) * (1 if m[3] == "E" else -1)
    return shapely.box(lon, lat, lon + 1, lat + 1)

for path in sorted(glob.glob(PATTERN)):
    box = tile_box(path)
    if not region.intersects(box):
        continue
    with rasterio.open(path) as r:
        z = r.read(1).astype(np.float64)
        t = r.transform
        clip = region.intersection(box)
        inside = geometry_mask([clip], out_shape=z.shape, transform=t, invert=True)
    if not inside.any():
        continue
    used += 1
    h, w = z.shape
    dlon = np.radians(abs(t.a)); dlat = np.radians(abs(t.e))
    lat_edges = np.radians(t.f) - dlat * np.arange(h + 1)
    lat_mid = (lat_edges[:-1] + lat_edges[1:]) / 2
    cell = (R * R * dlon * np.abs(np.sin(lat_edges[:-1]) - np.sin(lat_edges[1:])))[:, None]
    dx = (R * np.cos(lat_mid) * dlon)[:, None]; dy = R * dlat
    gy_, gx_ = np.gradient(z)
    factor = np.sqrt(1 + (gx_ / dx) ** 2 + (gy_ / dy) ** 2)
    plan = cell * inside; surf = plan * factor

    tot_plan += plan.sum(); tot_surf += surf.sum()
    zi = np.where(inside, z, np.nan)
    bi = np.clip(np.digitize(z, BANDS) - 1, 0, len(BANDS) - 2)
    band_plan += np.bincount(bi[inside], weights=plan[inside], minlength=len(BANDS) - 1)
    band_surf += np.bincount(bi[inside], weights=surf[inside], minlength=len(BANDS) - 1)
    k = np.nanargmax(zi)
    if zi.flat[k] > peak[0]:
        rr, cc = np.unravel_index(k, z.shape)
        peak = (float(zi.flat[k]), (round(t.f - (rr + .5) * abs(t.e), 4), round(t.c + (cc + .5) * t.a, 4)))

    # summary grid (pixel centres -> 0.1 deg cells)
    lons = t.c + (np.arange(w) + .5) * t.a; lats = t.f - (np.arange(h) + .5) * abs(t.e)
    gi = ((gy1 - lats) / GRID).astype(np.int64); gj = ((lons - gx0) / GRID).astype(np.int64)
    flat = (gi[:, None] * gw + gj[None, :])[inside]
    n = gh * gw
    g_plan.flat[:] += np.bincount(flat, weights=plan[inside], minlength=n)
    g_surf.flat[:] += np.bincount(flat, weights=surf[inside], minlength=n)
    g_zsum.flat[:] += np.bincount(flat, weights=(z * plan)[inside], minlength=n)
    order = np.argsort(flat); fs = flat[order]; zs = z[inside][order]
    starts = np.r_[0, np.flatnonzero(np.diff(fs)) + 1]
    np.maximum.at(g_zmax.reshape(-1), fs[starts], np.maximum.reduceat(zs, starts))

res = {
    "source": {"boundary": "ICIMOD (2008) Outline Boundary of Hindu Kush Himalayan (HKH) Region, doi:10.26066/RDS.3924, CC BY 4.0",
               "dem": f"Copernicus DEM GLO-{ARGS.res} (ESA, produced using Copernicus WorldDEM-90, (c) DLR e.V. 2010-2014 and (c) Airbus Defence and Space GmbH 2014-2018)"},
    "method": "equal-area cells on authalic sphere (R=6371007.2 m); surface = cell x sqrt(1+gx^2+gy^2), central differences",
    "tiles_used": used,
    "map_area_km2": round(tot_plan / 1e6),
    "surface_area_km2": round(tot_surf / 1e6),
    "extra_km2": round((tot_surf - tot_plan) / 1e6),
    "ratio": round(tot_surf / tot_plan, 4),
    "highest_pixel_m": peak[0], "highest_pixel_latlon": peak[1],
    "bands": [{"from_m": BANDS[i], "to_m": BANDS[i + 1], "map_km2": round(band_plan[i] / 1e6),
               "surface_km2": round(band_surf[i] / 1e6),
               "ratio": round(band_surf[i] / band_plan[i], 4) if band_plan[i] else None} for i in range(len(BANDS) - 1)],
    "seconds": round(time.time() - t0),
}
res["res_m"] = int(ARGS.res)
json.dump(res, open(f"out/hkh_totals{SUF}.json", "w"), indent=1, ensure_ascii=False)
with np.errstate(invalid="ignore", divide="ignore"):
    np.savez_compressed(f"out/hkh_grid{SUF}.npz", plan_km2=g_plan / 1e6, surf_km2=g_surf / 1e6,
                        zmean=np.where(g_plan > 0, g_zsum / g_plan, np.nan), zmax=np.where(g_plan > 0, g_zmax, np.nan),
                        lon0=gx0, lat0=gy1, step=GRID)
print(json.dumps({k: v for k, v in res.items() if k != "bands"}, indent=1, ensure_ascii=False))
for b in res["bands"]:
    if b["map_km2"]:
        print(f'{b["from_m"]:>5}-{b["to_m"]:<5} m  map {b["map_km2"]:>9,} km²  surface {b["surface_km2"]:>9,} km²  x{b["ratio"]}')
