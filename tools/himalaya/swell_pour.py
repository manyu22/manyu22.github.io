"""Animation fields for 'iron it out'.

SWELL: a displacement field u = grad(phi) with laplacian(phi) = s, where s = (true area / map area - 1) in each
0.1 deg cell (0 outside the HKH). To first order a region then grows by exactly its own hidden area, so steep
belts push outward and the total growth equals the hidden ground (the first step of a diffusion cartogram).
Solved with FFT on a zero-padded grid, in kilometres.

POUR: the hidden area spread over the flat plains below the Himalayan front (seeded along the HKH edge from
Uttarakhand to Sikkim, 77.5-89E; spreading over land outside the HKH below 400 m, south of 33N). Cells are filled in order of distance from that edge (Dijkstra on a 0.05 deg grid);
'cum_km2' is the cumulative area when each cell is reached, so a threshold of the hidden area paints exactly that much.

usage: swell_pour.py [--res 30|90]
"""
import argparse, heapq, json, os
import numpy as np
from PIL import Image

ap = argparse.ArgumentParser(); ap.add_argument("--res", default="30"); A = ap.parse_args()
SUF = "" if A.res == "90" else "_" + A.res
OUT = "../../himalaya/data"
g = np.load(f"out/hkh_grid{SUF}.npz")
plan, surf = g["plan_km2"], g["surf_km2"]; lon0, lat0, step = float(g["lon0"]), float(g["lat0"]), float(g["step"])
H, W = plan.shape
inside = plan > 0
with np.errstate(invalid="ignore", divide="ignore"):
    s = np.where(inside, surf / plan - 1, 0.0)
hidden = float((surf - plan).sum())

# ── SWELL ───────────────────────────────────────────────────────────────────────
LATC = 27.5
dxk = step * np.cos(np.radians(LATC)) * 111.32; dyk = step * 110.57     # km per cell (scene metric)
# fraction of each cell that is inside (cells on the edge are partly outside): weight by plan / full cell area
lat_c = lat0 - (np.arange(H) + .5) * step
full = (step * np.cos(np.radians(lat_c)) * 111.32 * step * 110.57)[:, None]
src = s * np.clip(plan / full, 0, 1)
PH, PW = 2 * H, 2 * W
pad = np.zeros((PH, PW)); pad[H // 2:H // 2 + H, W // 2:W // 2 + W] = src
pad -= pad.mean()
ky = np.fft.fftfreq(PH, d=dyk) * 2 * np.pi; kx = np.fft.fftfreq(PW, d=dxk) * 2 * np.pi
K2 = ky[:, None] ** 2 + kx[None, :] ** 2; K2[0, 0] = 1
phi_hat = -np.fft.fft2(pad) / K2; phi_hat[0, 0] = 0
ux = np.real(np.fft.ifft2(1j * kx[None, :] * phi_hat))[H // 2:H // 2 + H, W // 2:W // 2 + W]   # km, +east
uy = np.real(np.fft.ifft2(1j * ky[:, None] * phi_hat))[H // 2:H // 2 + H, W // 2:W // 2 + W]   # km, +down the rows (south)
# check: growth of the HKH outline = flux of u across it ~ hidden area
div = np.gradient(ux, dxk, axis=1) + np.gradient(uy, dyk, axis=0)
print(f"swell: max shift {np.hypot(ux, uy).max():.1f} km; divergence inside sums to {(div * dxk * dyk)[inside].sum():,.0f} km² vs hidden {hidden:,.0f} km²")
SCALE = float(np.ceil(np.abs(np.r_[ux.ravel(), uy.ravel()]).max()))
enc = lambda v: np.clip(np.round((v / SCALE * 0.5 + 0.5) * 65535), 0, 65535).astype(np.uint16)
ex, ey = enc(ux), enc(uy)
Image.fromarray(np.dstack([(ex >> 8), (ex & 255), (ey >> 8), (ey & 255)]).astype(np.uint8), "RGBA").save(f"{OUT}/swell.png", optimize=True)

# ── POUR ────────────────────────────────────────────────────────────────────────
from rasterio.features import rasterize
from rasterio.transform import from_origin
import shapely, pyogrio, glob, re, rasterio
from rasterio.enums import Resampling
PS = 0.05; LON0, LON1, LAT0, LAT1 = 60.0, 106.0, 15.0, 40.0
PW_, PH_ = int((LON1 - LON0) / PS), int((LAT1 - LAT0) / PS)
z = np.zeros((PH_, PW_), np.float32); land = np.zeros((PH_, PW_), bool)
n = int(round(1 / PS))
for p in glob.glob(".cache/glo90/*_COG_30_*.tif"):
    m = re.search(r"_([NS])(\d+)_00_([EW])(\d+)_00_", p); la, lo = int(m[2]), int(m[4])
    if not (LON0 <= lo < LON1 and LAT0 <= la < LAT1): continue
    with rasterio.open(p) as r: a = r.read(1, out_shape=(n, n), resampling=Resampling.average)
    rr = int(round((LAT1 - la - 1) / PS)); cc = int(round((lo - LON0) / PS))
    z[rr:rr + n, cc:cc + n] = a; land[rr:rr + n, cc:cc + n] = a > 0.5
_, _, wkb, _ = pyogrio.raw.read(".cache/hkh_boundary/data/outline.shp")
region = shapely.union_all(shapely.from_wkb(wkb))
ins = rasterize([(region, 1)], out_shape=(PH_, PW_), transform=from_origin(LON0, LAT1, PS, PS), dtype=np.uint8).astype(bool)
latc = LAT1 - (np.arange(PH_) + .5) * PS
cellkm = (PS * np.cos(np.radians(latc)) * 111.32 * PS * 110.57)[:, None] * np.ones((1, PW_))
ok = (~ins) & land & (z < 400) & (latc[:, None] < 33)
dist = np.full((PH_, PW_), np.inf); heap = []
for i, j in zip(*np.nonzero(ok)):
    lon_c, lat_cc = LON0 + (j + .5) * PS, LAT1 - (i + .5) * PS
    if 77.5 <= lon_c <= 89.0 and lat_cc < 31.5 and ins[max(i - 1, 0):i + 2, max(j - 1, 0):j + 2].any():   # Himalayan front, Uttarakhand to Sikkim
        dist[i, j] = 0; heap.append((0.0, i, j))
heapq.heapify(heap)
kx_ = PS * np.cos(np.radians(latc)) * 111.32; ky_ = PS * 110.57
while heap:
    d, i, j = heapq.heappop(heap)
    if d > dist[i, j]: continue
    for di in (-1, 0, 1):
        for dj in (-1, 0, 1):
            if not di and not dj: continue
            a, b = i + di, j + dj
            if 0 <= a < PH_ and 0 <= b < PW_ and ok[a, b]:
                nd = d + np.hypot(dj * kx_[i], di * ky_)
                if nd < dist[a, b]: dist[a, b] = nd; heapq.heappush(heap, (nd, a, b))
reach = np.isfinite(dist)
order = np.argsort(dist[reach]); cum = np.empty(order.size); cum[order] = np.cumsum(cellkm[reach][order])
cum_grid = np.zeros((PH_, PW_)); cum_grid[reach] = cum
covered = cum_grid[reach] <= hidden
print(f"pour: plains available {cellkm[ok].sum():,.0f} km²; hidden {hidden:,.0f} km² reaches {dist[reach][covered].max():.0f} km from the foothills")
CMAX = float(cum.max())
ce = np.where(reach, np.clip(np.round(cum_grid / CMAX * 65534) + 1, 1, 65535), 0).astype(np.uint16)
Image.fromarray(np.dstack([(ce >> 8), (ce & 255), np.zeros_like(ce, np.uint8)]).astype(np.uint8), "RGB").save(f"{OUT}/pour.png", optimize=True)

meta = json.load(open(f"{OUT}/terrain.json"))
meta["swell"] = {"lon0": lon0, "lat0": lat0, "step": step, "size": [W, H], "scale_km": SCALE, "encoding": "x = RG, y(south) = BA; 16-bit, 0.5 = 0"}
meta["pour"] = {"lon0": LON0, "lat0": LAT1, "step": PS, "size": [PW_, PH_], "cum_max_km2": CMAX, "hidden_km2": round(hidden),
                "encoding": "RG 16-bit: 0 = not plains, else cumulative km² = (v-1)/65534*cum_max"}
json.dump(meta, open(f"{OUT}/terrain.json", "w"), indent=1)
print("swell.png", os.path.getsize(f"{OUT}/swell.png") // 1024, "KB | pour.png", os.path.getsize(f"{OUT}/pour.png") // 1024, "KB")
