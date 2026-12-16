"""Ruler paradox: the same 1x1 degree tiles measured at 90 m and 30 m (Copernicus GLO-90 / GLO-30)."""
import json
from surface import tile_areas
PLACES = [("Everest & Khumbu", "N27_00_E086"), ("K2 & Baltoro", "N35_00_E076"), ("Nanga Parbat", "N35_00_E074"),
          ("Hindu Kush", "N36_00_E071"), ("Kathmandu mid-hills", "N27_00_E085"), ("Changtang, Tibet", "N33_00_E088")]
rows = []
for name, t in PLACES:
    p90, s90, z = tile_areas(f".cache/glo90/Copernicus_DSM_COG_30_{t}_00_DEM.tif")
    _, s30, _ = tile_areas(f".cache/glo30/Copernicus_DSM_COG_10_{t}_00_DEM.tif")
    rows.append({"place": name, "tile": t, "map_km2": round(p90), "surface90_km2": round(s90), "surface30_km2": round(s30),
                 "extra90_pct": round((s90 / p90 - 1) * 100, 1), "extra30_pct": round((s30 / p90 - 1) * 100, 1),
                 "max_m": round(float(z.max())), "min_m": round(float(z.min()))})
    r = rows[-1]
    print(f'{name:<22} map {r["map_km2"]:>7,}  90m +{r["extra90_pct"]:>5}%  30m +{r["extra30_pct"]:>5}%   relief {r["min_m"]:>5}–{r["max_m"]} m')
json.dump(rows, open("out/ruler.json", "w"), indent=1)
