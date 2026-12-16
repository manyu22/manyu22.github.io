"""Build the explorer's terrain assets for the Hindu Kush Himalaya.

Outputs (in ../../himalaya/data/):
  height.png        mesh heightmap, 0.04 deg grid; elevation in metres = R*256 + G (16-bit split), B = inside-HKH mask
  terrain-4k.jpg    colour texture, 0.01 deg grid: NASA Blue Marble (June 2004, topo) x hillshade from GLO-90
  terrain-2k.jpg    same, half resolution (phones)
  fold.png          0.1 deg "hidden ground" map: R = extra surface % x 4 (0..255), A = inside mask
  terrain.json      grid geometry and value ranges
Sources: Copernicus DEM GLO-90 (ESA/Airbus), NASA Blue Marble Next Generation (public domain), ICIMOD HKH outline (CC BY 4.0).
"""
import glob, json, os, re
import numpy as np, rasterio, shapely, pyogrio
from rasterio.enums import Resampling
from rasterio.features import rasterize
from rasterio.transform import from_origin
from PIL import Image, ImageFilter

Image.MAX_IMAGE_PIXELS = None
OUT = "../../himalaya/data"
os.makedirs(OUT, exist_ok=True)

LON0, LON1, LAT0, LAT1 = 60.0, 106.0, 15.0, 40.0          # whole-degree box around the HKH
FINE = 0.01; COARSE = 0.04
W, H = int(round((LON1 - LON0) / FINE)), int(round((LAT1 - LAT0) / FINE))   # 4600 x 2500
per_tile = int(round(1 / FINE))                                              # 100 px per degree tile

# ── 1. elevation mosaic at 0.01 deg (average of 90 m pixels) ─────────────────────
z = np.zeros((H, W), dtype=np.float32)
for p in glob.glob(".cache/glo90/*.tif"):
    m = re.search(r"_([NS])(\d+)_00_([EW])(\d+)_00_", p)
    lat = int(m[2]) * (1 if m[1] == "N" else -1); lon = int(m[4]) * (1 if m[3] == "E" else -1)
    if not (LON0 <= lon < LON1 and LAT0 <= lat < LAT1):
        continue
    with rasterio.open(p) as r:
        a = r.read(1, out_shape=(per_tile, per_tile), resampling=Resampling.average)
    row = int(round((LAT1 - (lat + 1)) / FINE)); col = int(round((lon - LON0) / FINE))
    z[row:row + per_tile, col:col + per_tile] = np.maximum(a, 0)
print("elevation mosaic", z.shape, "max", z.max())

# ── 2. HKH mask ──────────────────────────────────────────────────────────────────
_, _, wkb, _ = pyogrio.raw.read(".cache/hkh_boundary/data/outline.shp")
region = shapely.union_all(shapely.from_wkb(wkb))
tf_fine = from_origin(LON0, LAT1, FINE, FINE)
mask = rasterize([(region, 1)], out_shape=(H, W), transform=tf_fine, dtype=np.uint8).astype(bool)

# ── 3. hillshade (sun from the north-west, 45 deg), with true metric spacing ──────
R = 6371007.2
lat_mid = np.radians(LAT1 - (np.arange(H) + .5) * FINE)[:, None]
dx = R * np.cos(lat_mid) * np.radians(FINE); dy = R * np.radians(FINE)
gy, gx = np.gradient(z)
sx = gx / dx; sy = -gy / dy                     # east and north slope components
az, alt = np.radians(315), np.radians(40)
nx, ny, nz = -sx, -sy, np.ones_like(sx)
norm = np.sqrt(nx * nx + ny * ny + nz * nz)
lx, ly, lz = np.sin(az) * np.cos(alt), np.cos(az) * np.cos(alt), np.sin(alt)
shade = np.clip((nx * lx + ny * ly + nz * lz) / norm, 0, 1)
shade = shade / np.sin(alt)                       # flat ground = 1.0

# ── 4. NASA Blue Marble crop (C1: 0-90E, D1: 90-180E; both 0-90N, 240 px/deg) ─────
def bmng_crop():
    ppd = 240
    top, bottom = int((90 - LAT1) * ppd), int((90 - LAT0) * ppd)
    c1 = Image.open(".cache/bmng/topo.bathy.200406.C1.jpg").crop((int(LON0 * ppd), top, 90 * ppd, bottom))
    d1 = Image.open(".cache/bmng/topo.bathy.200406.D1.jpg").crop((0, top, int((LON1 - 90) * ppd), bottom))
    im = Image.new("RGB", (c1.width + d1.width, c1.height)); im.paste(c1, (0, 0)); im.paste(d1, (c1.width, 0))
    return im.resize((W, H), Image.LANCZOS)
base = np.asarray(bmng_crop()).astype(np.float32) / 255
print("blue marble crop", base.shape)

# ── 5. compose: imagery x shading; outside the HKH washed toward paper ──────────
lit = base * (0.55 + 0.6 * shade[..., None])
lit = np.clip(lit, 0, 1)
paper = np.array([0.93, 0.91, 0.87], dtype=np.float32)
grey = lit.mean(axis=2, keepdims=True)
outside = 0.55 * paper + 0.45 * (0.6 * grey + 0.4 * lit)
soft = np.asarray(Image.fromarray((mask * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(2))).astype(np.float32)[..., None] / 255
col = soft * lit + (1 - soft) * outside
img = Image.fromarray((col * 255).astype(np.uint8))
img.save(f"{OUT}/terrain-4k.jpg", quality=82, optimize=True, progressive=True)
img.resize((W // 2, H // 2), Image.LANCZOS).save(f"{OUT}/terrain-2k.jpg", quality=80, optimize=True, progressive=True)

# ── 6. coarse heightmap for the mesh (0.04 deg) ───────────────────────────────────
f = int(round(COARSE / FINE))
zc = z.reshape(H // f, f, W // f, f).mean(axis=(1, 3))
mc = mask.reshape(H // f, f, W // f, f).mean(axis=(1, 3)) > 0.5
zi = np.clip(np.round(zc), 0, 65535).astype(np.uint16)
rgb = np.dstack([(zi >> 8).astype(np.uint8), (zi & 255).astype(np.uint8), (mc * 255).astype(np.uint8)])
Image.fromarray(rgb, "RGB").save(f"{OUT}/height.png", optimize=True)

# ── 7. fold map from the 0.1 deg area grid ────────────────────────────────────────
g = np.load("out/hkh_grid.npz")
plan, surf = g["plan_km2"], g["surf_km2"]
with np.errstate(invalid="ignore", divide="ignore"):
    extra = np.where(plan > 0, (surf / plan - 1) * 100, 0)
fold_rgba = np.dstack([np.clip(extra * 4, 0, 255).astype(np.uint8), np.zeros_like(plan, np.uint8),
                       np.zeros_like(plan, np.uint8), (plan > 0).astype(np.uint8) * 255])
Image.fromarray(fold_rgba, "RGBA").save(f"{OUT}/fold.png", optimize=True)

meta = {"bbox": [LON0, LAT0, LON1, LAT1], "fine_deg": FINE, "coarse_deg": COARSE,
        "mesh": [int(zc.shape[1]), int(zc.shape[0])], "texture": [W, H],
        "fold": {"lon0": float(g["lon0"]), "lat0": float(g["lat0"]), "step": float(g["step"]), "size": [int(plan.shape[1]), int(plan.shape[0])], "scale": "R = extra% x 4"},
        "zmax_mesh": float(zc.max())}
json.dump(meta, open(f"{OUT}/terrain.json", "w"), indent=1)
print(json.dumps(meta, indent=1))
for n in ("terrain-4k.jpg", "terrain-2k.jpg", "height.png", "fold.png"):
    print(n, os.path.getsize(f"{OUT}/{n}") // 1024, "KB")
