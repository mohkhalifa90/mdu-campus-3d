"""Turn an OpenStreetMap export (.osm) into the compact JSON the 3D page draws.

Usage: python3 tools/osm2json.py data/osm/vasteras.osm data/vasteras.json
Coordinates become metres east (x) and south (z) of the export's centre.
"""
import sys, json, math, xml.etree.ElementTree as ET

src, dst = sys.argv[1], sys.argv[2]
root = ET.parse(src).getroot()
b = root.find('bounds')
lat0 = (float(b.get('minlat')) + float(b.get('maxlat'))) / 2
lon0 = (float(b.get('minlon')) + float(b.get('maxlon'))) / 2
kx = 111320 * math.cos(math.radians(lat0)); kz = 110540
P = {n.get('id'): (round((float(n.get('lon')) - lon0) * kx, 1), round(-(float(n.get('lat')) - lat0) * kz, 1))
     for n in root.findall('node')}
NT = {n.get('id'): {t.get('k'): t.get('v') for t in n.findall('tag')} for n in root.findall('node')}

# MDU buildings, by OSM way id: short label, full name, floors, and where "Open in Campus Navigator" should go
CAMPUS = {
    # the U footprint in OSM also covers the T block wing
    '95150996':   {'label': 'U · T', 'name': 'U and T Blocks · Rosenhill', 'floors': 3, 'nav': 'U'},
    '1091932415': {'label': 'R', 'name': 'R Block', 'floors': 3, 'nav': 'R'},
    '92201504':   {'label': 'Kårhuset', 'name': 'Kårhuset (student union house)', 'floors': 2},
    # Eskilstuna: the new campus building in the Väpnaren block, and the older white building beside it
    '1230822775': {'label': 'MDU', 'name': 'Campus Eskilstuna', 'floors': 4, 'nav': 'E'},
}

def height(tags, area, wid):
    if wid in CAMPUS: return CAMPUS[wid]['floors'] * 4.2 + 1.0
    if 'height' in tags:
        try: return float(tags['height'].split()[0])
        except ValueError: pass
    lv = tags.get('building:levels')
    if lv and lv.replace('.', '').isdigit() and float(lv) > 0: return float(lv) * 3.0 + 1.0
    kind = tags.get('building')
    if kind == 'church': return 14
    if kind == 'apartments': return 13
    if kind in ('school', 'university', 'commercial', 'office'): return 11
    return 6.5 if area < 250 else 9.5

def area(pts):
    return abs(sum(pts[i][0] * pts[i - 1][1] - pts[i - 1][0] * pts[i][1] for i in range(len(pts)))) / 2

out = {'source': 'OpenStreetMap contributors (ODbL)', 'buildings': [], 'roads': [], 'areas': [], 'stops': []}
ROADW = {'secondary': 10, 'tertiary': 8, 'primary': 11, 'residential': 6, 'unclassified': 6, 'service': 4,
         'cycleway': 2.6, 'footway': 2.2, 'path': 1.8, 'pedestrian': 5, 'steps': 2, 'living_street': 5}
for w in root.findall('way'):
    tags = {t.get('k'): t.get('v') for t in w.findall('tag')}
    pts = [P[n.get('ref')] for n in w.findall('nd') if n.get('ref') in P]
    if len(pts) < 2: continue
    wid = w.get('id')
    closed = pts[0] == pts[-1]
    if 'building' in tags and closed and len(pts) > 3:
        ring = pts[:-1]; a = area(ring)
        bl = {'id': wid, 'pts': ring, 'h': round(height(tags, a, wid), 1)}
        if wid in CAMPUS: bl.update(CAMPUS[wid]); bl['campus'] = 1
        elif tags.get('name'): bl['name'] = tags['name']
        out['buildings'].append(bl)
    elif tags.get('highway') in ROADW and tags.get('area') != 'yes':
        out['roads'].append({'t': tags['highway'], 'w': ROADW[tags['highway']], 'pts': pts,
                             'bridge': 1 if tags.get('bridge') == 'yes' else 0})
    elif closed:
        kind = None
        if tags.get('natural') == 'water': kind = 'water'
        elif tags.get('amenity') == 'parking': kind = 'parking'
        elif tags.get('amenity') == 'university': kind = 'campus'
        elif tags.get('leisure') in ('park', 'garden') or tags.get('landuse') in ('grass', 'meadow', 'recreation_ground'): kind = 'park'
        elif tags.get('leisure') in ('pitch', 'stadium', 'track', 'sports_centre'): kind = 'pitch'
        elif tags.get('leisure') == 'playground': kind = 'park'
        if kind: out['areas'].append({'k': kind, 'pts': pts[:-1], 'name': tags.get('name')})
# multipolygon relations (the river, some big buildings): join their outer ways into closed rings
WAYS = {w.get('id'): [n.get('ref') for n in w.findall('nd')] for w in root.findall('way')}
def rings(refs_list):
    segs = [r[:] for r in refs_list if r]; out_r = []
    while segs:
        ring = segs.pop(0)
        changed = True
        while ring[0] != ring[-1] and changed:
            changed = False
            for i, sg in enumerate(segs):
                if sg[0] == ring[-1]: ring += sg[1:]
                elif sg[-1] == ring[-1]: ring += sg[::-1][1:]
                elif sg[-1] == ring[0]: ring = sg[:-1] + ring
                elif sg[0] == ring[0]: ring = sg[::-1][:-1] + ring
                else: continue
                segs.pop(i); changed = True; break
        pts = [P[r] for r in ring if r in P]
        if len(pts) > 3: out_r.append(pts[:-1] if ring[0] == ring[-1] else pts)
    return out_r
for rel in root.findall('relation'):
    tags = {t.get('k'): t.get('v') for t in rel.findall('tag')}
    if tags.get('type') != 'multipolygon': continue
    outers = [WAYS.get(m.get('ref')) for m in rel.findall('member') if m.get('type') == 'way' and m.get('role') in ('outer', '')]
    for ring in rings([o for o in outers if o]):
        if tags.get('natural') == 'water' or tags.get('waterway') == 'riverbank':
            out['areas'].append({'k': 'water', 'pts': ring, 'name': tags.get('name')})
        elif 'building' in tags:
            out['buildings'].append({'id': 'r' + rel.get('id'), 'pts': ring, 'h': round(height(tags, area(ring), ''), 1)})
for nid, tags in NT.items():
    if tags.get('highway') == 'bus_stop' and tags.get('name'):
        out['stops'].append({'name': tags['name'], 'p': P[nid]})
json.dump(out, open(dst, 'w'), separators=(',', ':'), ensure_ascii=False)
print(dst, {k: len(v) for k, v in out.items() if isinstance(v, list)})
