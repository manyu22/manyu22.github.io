"""Khadi Boli map data: districts (geoBoundaries IND ADM2, ODbL; LGD 2021), state lines (ADM1),
rivers (HydroRIVERS v1.0) and a hillshade (Copernicus GLO-90), projected to SVG coordinates.

usage (from tools/himalaya, for its venv and caches):  .venv/bin/python ../khadi/build_map.py
"""
import glob, json, re
import numpy as np, shapely, shapely.ops, pyogrio
from shapely.geometry import shape, box
from PIL import Image
import rasterio
from rasterio.enums import Resampling

OUT = "../../khadi-boli/data"
LON0, LON1, LAT0, LAT1 = 76.0, 80.15, 27.75, 30.95
LATC = (LAT0 + LAT1) / 2; KX = np.cos(np.radians(LATC))
W = 1000; S = W / ((LON1 - LON0) * KX); H = round((LAT1 - LAT0) * S)
P = lambda x, y: ((x - LON0) * KX * S, (LAT1 - y) * S)
BBOX = box(LON0 - .3, LAT0 - .3, LON1 + .3, LAT1 + .3)

def path(geom, tol=0.004):
    geom = geom.simplify(tol, preserve_topology=True)
    polys = geom.geoms if hasattr(geom, "geoms") else [geom]
    out = []
    for g in polys:
        if g.geom_type == "Polygon":
            for ring in [g.exterior, *g.interiors]:
                pts = [P(x, y) for x, y in ring.coords]
                out.append("M" + "L".join(f"{a:.1f},{b:.1f}" for a, b in pts) + "Z")
        elif g.geom_type == "LineString":
            pts = [P(x, y) for x, y in g.coords]
            out.append("M" + "L".join(f"{a:.1f},{b:.1f}" for a, b in pts))
    return "".join(out)

# status: 2 = spoken across the district, 1 = spoken in part of it (draft, after the sources in the post)
DIST = {
    "Saharanpur": ("सहारनपुर", 2), "Muzaffarnagar": ("मुज़फ़्फ़रनगर", 2), "Samli": ("शामली", 2, "Shamli"),
    "Baghpat": ("बागपत", 2), "Meerut": ("मेरठ", 2), "Ghaziabad": ("ग़ाज़ियाबाद", 2), "Hapur": ("हापुड़", 2),
    "Bijnor": ("बिजनौर", 2), "Jyotiba Phule Nagar": ("अमरोहा", 2, "Amroha"), "Moradabad": ("मुरादाबाद", 2),
    "Rampur": ("रामपुर", 2), "Yamunanagar": ("यमुनानगर", 1), "Karnal": ("करनाल", 1),
    "Bulandshahr": ("बुलंदशहर", 1), "Gautam Buddha Nagar": ("गौतम बुद्ध नगर", 1),
    "Hardwar": ("हरिद्वार", 1, "Haridwar"), "Dehradun": ("देहरादून", 1), "Garhwal": ("पौड़ी गढ़वाल", 1, "Pauri Garhwal"),
    "Udham Singh Nagar": ("ऊधम सिंह नगर", 1), "Nainital": ("नैनीताल", 1), "Kurukshetra": ("कुरुक्षेत्र", 1),
    "Panipat": ("पानीपत", 1), "Sonipat": ("सोनीपत", 1),
    "East": ("पूर्वी दिल्ली", 1, "East Delhi"), "North East": ("उत्तर-पूर्वी दिल्ली", 1, "North East Delhi"),
    "Shahdara": ("शाहदरा", 1, "Shahdara (Delhi)"),
}
NOTE = {
    "Karnal": "Some use along the Yamuna, where the Khadar boli is close to Khadi Boli. Inland, Bangru takes over.",
    "Yamunanagar": "Possibly some use; Ambalvi, Khadar and Punjabi are more common.",
    "Garhwal": "Only the Kotdwar plains; the hills speak Garhwali.",
    "Dehradun": "The Doon valley plains; the hills around speak Garhwali and Jaunsari.",
    "Nainital": "The plains around Haldwani; the hills speak Kumaoni.",
    "Kurukshetra": "Eastern part, towards the Yamuna.", "Panipat": "Eastern part, towards the Yamuna.",
    "Sonipat": "Eastern part, towards the Yamuna.", "Bulandshahr": "Northern part; Braj begins to the south.",
    "Gautam Buddha Nagar": "Northern part; Braj begins to the south.",
    "East": "Delhi across the Yamuna (Jamnapaar).", "North East": "Delhi across the Yamuna (Jamnapaar).",
    "Shahdara": "Delhi across the Yamuna (Jamnapaar).",
}

# hillshade (alpha mask) from GLO-90
RES = 1 / 120
nx, ny = int((LON1 - LON0) / RES), int((LAT1 - LAT0) / RES)
z = np.zeros((ny, nx), np.float32); n = 120
for la in range(int(LAT0), int(np.ceil(LAT1))):
    for lo in range(int(LON0), int(np.ceil(LON1))):
        p = glob.glob(f".cache/glo90/*_N{la:02d}_00_E{lo:03d}_00_DEM.tif")
        if not p: continue
        with rasterio.open(p[0]) as r: a = r.read(1, out_shape=(n, n), resampling=Resampling.average)
        big = np.zeros((n, n), np.float32); big[:] = a
        r0 = round((LAT1 - la - 1) / RES); c0 = round((lo - LON0) / RES)
        rs, cs = max(r0, 0), max(c0, 0); re_, ce = min(r0 + n, ny), min(c0 + n, nx)
        z[rs:re_, cs:ce] = big[rs - r0:re_ - r0, cs - c0:ce - c0]
dx = RES * 111320 * KX; dy = RES * 110570
gy, gx = np.gradient(z, dy, dx)
az, alt = np.radians(315), np.radians(40)
slope = np.arctan(np.hypot(gx, gy)); aspect = np.arctan2(-gx, gy)
shade = np.sin(alt) * np.cos(slope) + np.cos(alt) * np.sin(slope) * np.cos(az - aspect)
dark = np.clip((np.sin(alt) - shade) * 1.6, 0, 1)        # 0 on flat ground
hi_ = np.clip((z - 300) / 2500, 0, 1)                    # mountains get a faint tint
img = np.zeros((ny, nx, 4), np.uint8)
img[..., 3] = np.clip(dark * 200 + hi_ * 40, 0, 255).astype(np.uint8)
Image.fromarray(img, "RGBA").resize((W * 2, H * 2), Image.LANCZOS).save(f"{OUT}/relief.png", optimize=True)


from rasterio.features import shapes as rshapes
from rasterio.transform import from_origin
TR = from_origin(LON0, LAT1, RES, RES)
def lowland(thr):
    m = (z > 1) & (z < thr)
    return shapely.union_all([shape(g) for g, v in rshapes(m.astype(np.uint8), mask=m, transform=TR) if v == 1]).buffer(0)
PLAINS = {"Dehradun": 900, "Garhwal": 450, "Nainital": 450}
d2 = json.load(open("../khadi/.cache/IND_ADM2.geojson"))
dists = []
for f in d2["features"]:
    g = shape(f["geometry"])
    if not g.intersects(BBOX): continue
    n = f["properties"]["shapeName"].strip()
    info = DIST.get(n)
    c = g.representative_point(); cx, cy = P(c.x, c.y)
    rec = {"id": re.sub(r"\W+", "-", n.lower()).strip("-"), "name": (info[2] if info and len(info) > 2 else n),
           "d": path(g.intersection(BBOX)), "cx": round(cx, 1), "cy": round(cy, 1)}
    if info: rec.update(hi=info[0], status=info[1])
    if n in PLAINS:   # the speech area is the plains part; the hills keep the plain fill
        rec["d_k"] = path(g.intersection(lowland(PLAINS[n])).intersection(BBOX))
    if n in NOTE: rec["note"] = NOTE[n]
    dists.append(rec)

d1 = json.load(open("../khadi/.cache/IND_ADM1.geojson"))
states = []
for f in d1["features"]:
    g = shape(f["geometry"])
    if g.intersects(BBOX): states.append({"name": f["properties"]["shapeName"], "d": path(g.boundary.intersection(BBOX), .006)})

# rivers: main stems only
_, _, wkb, fld = pyogrio.raw.read(".cache/hydro/HydroRIVERS_v10_as_shp/HydroRIVERS_v10_as.shp", bbox=(LON0 - .3, LAT0 - .3, LON1 + .3, LAT1 + .3),
                                  columns=["UPLAND_SKM"])
geoms = shapely.from_wkb(wkb); up = np.asarray(fld[0])
NAMES = {"Yamuna": ("यमुना", 77.2, 29.75, 8000), "Ganga": ("गंगा", 78.12, 29.15, 15000), "Ramganga": ("रामगंगा", 78.95, 29.1, 2000),
         "Hindon": ("हिंडन", 77.52, 29.25, 3000)}
rivers = []
for w, lo_, hi_u in ((3, 15000, 1e12), (2, 5000, 15000), (1, 1500, 5000)):
    seg = shapely.union_all([g for g, u in zip(geoms, up) if lo_ < u <= hi_u]).intersection(BBOX)
    rivers.append({"w": w, "d": path(shapely.line_merge(seg), .003)})
labels = []
for en, (hi, x, y, umin) in NAMES.items():
    ln = shapely.union_all([g for g, u in zip(geoms, up) if u > umin and g.distance(shapely.Point(x, y)) < .25])
    if ln.is_empty: print("no river near", en); continue
    q = shapely.ops.nearest_points(ln, shapely.Point(x, y))[0]
    labels.append({"en": en, "hi": hi, "x": round(P(q.x, q.y)[0], 1), "y": round(P(q.x, q.y)[1], 1)})

json.dump({"w": W, "h": H, "bbox": [LON0, LAT0, LON1, LAT1], "districts": dists, "states": states, "rivers": rivers,
           "river_labels": labels}, open(f"{OUT}/map.json", "w"), ensure_ascii=False, separators=(",", ":"))
print(W, H, len(dists), "districts,", sum("status" in d for d in dists), "Khadi Boli;", len(rivers), "river lines")
