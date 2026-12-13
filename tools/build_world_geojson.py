# World countries for date-album's 해외 map. Natural Earth (public domain): 1:110m shapes, plus the small
# countries 110m leaves out (싱가포르, 홍콩, 괌, 몰디브…) from 1:50m. Korean names = NAME_KO.
# Usage: python3 -I build_world_geojson.py ne_110m_admin_0_countries.geojson ne_50m_admin_0_countries.geojson ../app/world.geojson
import json, sys
a, b, out = sys.argv[1:4]
TOL = 0.05
SKIP = {'남극', '대한민국'}  # 대한민국 is the 국내 map

def dp(pts, tol):
    if len(pts) < 3: return pts
    (x1, y1), (x2, y2) = pts[0], pts[-1]
    dx, dy = x2 - x1, y2 - y1; L = (dx*dx + dy*dy) ** .5 or 1e-12
    i, dmax = 0, 0
    for k in range(1, len(pts) - 1):
        d = abs(dy*pts[k][0] - dx*pts[k][1] + x2*y1 - y2*x1) / L
        if d > dmax: i, dmax = k, d
    if dmax <= tol: return [pts[0], pts[-1]]
    return dp(pts[:i+1], tol)[:-1] + dp(pts[i:], tol)

def ring(r):
    k = max(range(len(r)), key=lambda i: (r[i][0]-r[0][0])**2 + (r[i][1]-r[0][1])**2)
    s = dp(r[:k+1], TOL)[:-1] + dp(r[k:], TOL)
    return [[round(x, 2), round(y, 2)] for x, y in (s if len(s) >= 4 else r)]

def feat(f):
    p, g = f['properties'], f['geometry']
    polys = g['coordinates'] if g['type'] == 'MultiPolygon' else [g['coordinates']]
    return {'type': 'Feature', 'properties': {'k': p['NAME_KO'], 'p': [round(p['LABEL_X'], 2), round(p['LABEL_Y'], 2)]},
            'geometry': {'type': 'MultiPolygon', 'coordinates': [[ring(r) for r in pl] for pl in polys]}}

small = json.load(open(a))['features']; big = json.load(open(b))['features']
have = {f['properties']['NAME_KO'] for f in small}
feats = [feat(f) for f in small if f['properties']['NAME_KO'] not in SKIP]
feats += [feat(f) for f in big if f['properties']['NAME_KO'] not in have and f['properties']['NAME_KO'] not in SKIP]
names = [f['properties']['k'] for f in feats]
assert len(names) == len(set(names)), [n for n in names if names.count(n) > 1]
json.dump({'type': 'FeatureCollection', 'source': 'Natural Earth (public domain)', 'features': feats},
          open(out, 'w'), ensure_ascii=False, separators=(',', ':'))
print(len(feats))
