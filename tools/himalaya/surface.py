"""True (3D) vs planimetric (map) area of terrain from a Copernicus DEM tile.

Planimetric area of each cell: area of the lat/lon cell on a sphere of the
authalic radius (equal-area). Surface area: planimetric area times
sqrt(1 + (dz/dx)^2 + (dz/dy)^2), with slopes from central differences.
"""
import numpy as np, rasterio

R = 6371007.2  # authalic Earth radius, m

def tile_areas(path, mask=None):
    with rasterio.open(path) as r:
        z = r.read(1).astype(np.float64)
        t = r.transform
        nodata = r.nodata
    h, w = z.shape
    dlon = np.radians(abs(t.a)); dlat = np.radians(abs(t.e))
    lat_top = np.radians(t.f)
    lat_edges = lat_top - dlat * np.arange(h + 1)
    lat_mid = (lat_edges[:-1] + lat_edges[1:]) / 2
    cell = R * R * dlon * np.abs(np.sin(lat_edges[:-1]) - np.sin(lat_edges[1:]))   # m², per row
    dx = R * np.cos(lat_mid) * dlon                                               # m, per row
    dy = R * dlat
    gy, gx = np.gradient(z)
    gx = gx / dx[:, None]; gy = gy / dy
    factor = np.sqrt(1 + gx * gx + gy * gy)
    valid = np.isfinite(z) if nodata is None else (z != nodata)
    if mask is not None:
        valid &= mask
    plan = (cell[:, None] * valid).sum()
    surf = (cell[:, None] * factor * valid).sum()
    return plan / 1e6, surf / 1e6, z

if __name__ == "__main__":
    import sys
    for p in sys.argv[1:]:
        plan, surf, z = tile_areas(p)
        print(f"{p.split('/')[-1][:30]}  res={'30m' if '_10_' in p else '90m'}  map {plan:,.0f} km²  surface {surf:,.0f} km²  ratio {surf/plan:.3f}")
