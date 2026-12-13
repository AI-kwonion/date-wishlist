# Seoul map data for date-album: 25 구 outlines (dissolved from 행정동), every 동's name, 구 and center,
# and the Han river line ([lat, lng], traced from 구 borders).
# Source: vuski/admdongkor ver20261001 (SGIS 행정동, KOGL-1; CC BY 4.0) — keep the attribution on the map.
# Usage: python3 -I build_seoul_geojson.py HangJeongDong_ver20261001.geojson ../app/seoul.geojson
import json, sys
from collections import Counter, defaultdict
src, out = sys.argv[1], sys.argv[2]
TOL = 0.0004  # ~40 m; the map is shown at one fixed zoom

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
    # A closed ring starts and ends on one point: split at the farthest point first, or it collapses.
    k = max(range(len(r)), key=lambda i: (r[i][0]-r[0][0])**2 + (r[i][1]-r[0][1])**2)
    s = dp(r[:k+1], TOL)[:-1] + dp(r[k:], TOL)
    return [[round(x, 5), round(y, 5)] for x, y in (s if len(s) >= 4 else r)]

def centroid(r):
    a = cx = cy = 0
    for (x1, y1), (x2, y2) in zip(r, r[1:]):
        c = x1*y2 - x2*y1; a += c; cx += (x1+x2)*c; cy += (y1+y2)*c
    return (cx/(3*a), cy/(3*a), abs(a)/2) if a else (r[0][0], r[0][1], 0)

d = json.load(open(src))
edges = defaultdict(Counter)  # 구 → edge → how many of its 동 use it; used once = on the 구's outline
dongs = []
for f in d['features']:
    p = f['properties']
    if str(p.get('sido')) != '11': continue
    polys = f['geometry']['coordinates'] if f['geometry']['type'] == 'MultiPolygon' else [f['geometry']['coordinates']]
    best = max((centroid(pl[0]) for pl in polys), key=lambda c: c[2])
    dongs.append({'n': p['adm_nm'].split()[-1], 'g': p['sggnm'], 'c': [round(best[0], 5), round(best[1], 5)]})
    for pl in polys:
        for r in pl:
            for a, b in zip(r, r[1:]):
                a, b = tuple(a), tuple(b)
                edges[p['sggnm']][(min(a, b), max(a, b))] += 1

# Han river: 구 borders inside Seoul run down the river's middle, so the edges a north-bank 구 shares with a
# south-bank 구 trace it (마포·용산·성동·광진 vs 강서·영등포·동작·서초·강남·송파·강동).
NORTH, SOUTH = {'마포구', '용산구', '성동구', '광진구'}, {'강서구', '영등포구', '동작구', '서초구', '강남구', '송파구', '강동구'}
owner = defaultdict(set)
for g, cnt in edges.items():
    for e in cnt: owner[e].add(g)
riv = defaultdict(list)
for e, gs in owner.items():
    if gs & NORTH and gs & SOUTH:
        a, b = e; riv[a].append(b); riv[b].append(a)
river, used = [], set()
for start in [v for v in riv if len(riv[v]) == 1]:  # walk from each loose end
    if start in used: continue
    line, cur, prev = [start], start, None
    used.add(start)
    while True:
        nx = [x for x in riv[cur] if x != prev and x not in used]
        if not nx: break
        prev, cur = cur, nx[0]; used.add(cur); line.append(cur)
    if len(line) > 10: river.append([[round(y, 5), round(x, 5)] for x, y in dp(line, TOL)])

feats = []
for g, cnt in edges.items():
    nxt = defaultdict(list)
    for (a, b), n in cnt.items():
        if n == 1: nxt[a].append(b); nxt[b].append(a)
    rings, seen = [], set()
    for start in list(nxt):
        for first in nxt[start]:
            if (start, first) in seen: continue
            r, prev, cur = [start], start, first
            seen.add((start, first)); seen.add((first, start))
            while cur != start:
                r.append(cur)
                cand = [x for x in nxt[cur] if (cur, x) not in seen]
                if not cand: break
                prev, cur = cur, cand[0]
                seen.add((prev, cur)); seen.add((cur, prev))
            if cur == start and len(r) >= 3: rings.append(ring(r + [start]))
    rings.sort(key=lambda r: -centroid(r)[2])
    assert rings, g
    feats.append({'type': 'Feature', 'properties': {'g': g}, 'geometry': {'type': 'MultiPolygon', 'coordinates': [[r] for r in rings if centroid(r)[2] > 1e-6]}})

assert len(feats) == len({x['g'] for x in dongs}) == 25, len(feats)
json.dump({'type': 'FeatureCollection', 'source': 'SGIS 행정동 경계(공공누리 제1유형) 가공: vuski/admdongkor ver20261001, CC BY 4.0',
           'features': feats, 'dongs': dongs, 'river': river}, open(out, 'w'), ensure_ascii=False, separators=(',', ':'))
print(len(feats), len(dongs), [len(r) for r in river])
