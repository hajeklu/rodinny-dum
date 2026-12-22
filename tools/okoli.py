#!/usr/bin/env python3
"""Builds teren/ — the surroundings of the house for the 3D model (index.html) — from open data:

  * DMR 5G (terrain) and DMP 1G (surface incl. trees and roofs) of ČÚZK, ArcGIS ImageServer, S-JTSK (EPSG:5514)
  * ČÚZK orthophoto (ArcGIS MapServer export), laid on the terrain
  * RÚIAN building footprints, only to keep roofs out of the tree detection, and the parcel 49/5
  * OSM roads (Overpass API, © OpenStreetMap contributors, ODbL)

Only the near surroundings (±400 m): terrain with the orthophoto, roads and the trees measured in the canopy model.
Neighbouring buildings and the distant hills are left out on purpose; a 360° photo taken on the plot is meant to show
the view around.

Placement of the house: the C2 site plan (dokumentace/PD arch_stav/C2_situace_Hajek_M_1_250.pdf) was fitted to the
cadastral parcel 49/5 by its four boundary corners (similarity with reflection, residuals 0.06–0.13 m, 1 : 249). The
outline of SO 01 in C2 (18.94 × 8.41 m) then has its centre at S-JTSK −679504.68, −955776.50 and its long axis at a
bearing of 73.06°, so the HS facade looks to 163.06°. ±0,000 = 351,70 m n. m. Bpv.

Run:  python3 tools/okoli.py        (needs numpy and pillow; downloads about 2 MB, writes teren/)
"""
import io, json, math, os, sys, time, urllib.error, urllib.parse, urllib.request
import numpy as np
from PIL import Image, ImageDraw, ImageEnhance

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, 'teren')
CE, CN = -679504.68, -955776.50           # centre of SO 01 (S-JTSK, EPSG:5514: easting, northing)
AXIS = 73.06                              # bearing of the long axis of SO 01
FLOOR = 351.70                            # ±0,000
KU, PARCEL = 673960, (49, 5)              # k. ú. Krásný Les u Frýdlantu, p. č. 49/5
NH, NS = 400.0, 400                       # terrain grid: ±400 m, 2 m cells
UA = {'User-Agent': 'rodinny-dum-okoli/1.0'}
AGS = 'https://ags.cuzk.gov.cz'
RUIAN = AGS + '/arcgis/rest/services/RUIAN/Prohlizeci_sluzba_nad_daty_RUIAN/MapServer'


def get(url, data=None, timeout=180, tries=4):
    for i in range(tries):
        try:
            return urllib.request.urlopen(urllib.request.Request(url, data=data, headers=UA), timeout=timeout).read()
        except (urllib.error.HTTPError, urllib.error.URLError, TimeoutError) as e:
            if i == tries - 1: raise
            print(f'  {e}, retrying'); time.sleep(5 * (i + 1))


def get_json(url, **params):
    return json.loads(get(url + '?' + urllib.parse.urlencode(params)))


def elevation(svc):
    q = {'bbox': f'{CE-NH},{CN-NH},{CE+NH},{CN+NH}', 'bboxSR': 5514, 'imageSR': 5514, 'size': f'{NS},{NS}', 'format': 'tiff',
         'pixelType': 'F32', 'compression': 'None', 'interpolation': 'RSP_BilinearInterpolation', 'noData': -9999, 'f': 'image'}
    return np.array(Image.open(io.BytesIO(get(f'{AGS}/arcgis2/rest/services/{svc}/ImageServer/exportImage?' + urllib.parse.urlencode(q)))), dtype=np.float32)


def terms(a, b):
    return np.stack([np.ones_like(a), a, b, a * a, a * b, b * b], 1)


def inside(pt, poly):
    x, y = pt; c = False
    for i in range(len(poly)):
        x1, y1 = poly[i]; x2, y2 = poly[(i + 1) % len(poly)]
        if (y1 > y) != (y2 > y) and x < (x2 - x1) * (y - y1) / (y2 - y1) + x1: c = not c
    return c


def main():
    os.makedirs(OUT, exist_ok=True)
    print('parcel and coordinate transform')
    where = f'katastralniuzemi={KU} AND kmenovecislo={PARCEL[0]} AND poddelenicisla={PARCEL[1]}'
    par = {sr: get_json(RUIAN + '/5/query', where=where, outFields='objectid', returnGeometry='true', outSR=sr, f='json')['features'][0]['geometry']['rings'][0][:-1] for sr in (5514, 4326)}
    pts = [[CE + dx, CN + dy] for dx in (-2000, 0, 2000) for dy in (-2000, 0, 2000)]
    geo = get_json(AGS + '/arcgis/rest/services/Utilities/Geometry/GeometryServer/project', inSR=5514, outSR=4326, f='json',
                   geometries=json.dumps({'geometryType': 'esriGeometryPoint', 'geometries': [{'x': x, 'y': y} for x, y in pts]}))['geometries']
    S = np.array(pts + par[5514]) - [CE, CN]
    G = np.array([[p['x'], p['y']] for p in geo] + par[4326]) - [15.1444, 50.9398]
    cE = np.linalg.lstsq(terms(G[:, 0], G[:, 1]), S[:, 0], rcond=None)[0]
    cN = np.linalg.lstsq(terms(G[:, 0], G[:, 1]), S[:, 1], rcond=None)[0]
    ll2en = lambda lon, lat: (terms(np.atleast_1d(lon - 15.1444), np.atleast_1d(lat - 50.9398)) @ cE, terms(np.atleast_1d(lon - 15.1444), np.atleast_1d(lat - 50.9398)) @ cN)
    # RÚIAN (and OSM, which copies it) converts S-JTSK to WGS84 a little differently from the geometry service
    r = np.array(par[4326]); e, n = ll2en(r[:, 0], r[:, 1]); P5 = np.array(par[5514]) - [CE, CN]
    cE[0] += (P5[:, 0] - e).mean(); cN[0] += (P5[:, 1] - n).mean()
    lon0, lat0 = r[:, 0].mean(), r[:, 1].mean()

    print('terrain, surface and orthophoto')
    dtm, dsm = elevation('dmr5g'), elevation('dmp1g')    # row 0 = north, column 0 = west
    q = {'bbox': f'{CE-512},{CN-512},{CE+512},{CN+512}', 'bboxSR': 5514, 'imageSR': 5514, 'size': '2048,2048', 'format': 'jpg', 'transparent': 'false', 'f': 'image'}
    near_img = Image.open(io.BytesIO(get(f'{AGS}/arcgis1/rest/services/ORTOFOTO/MapServer/export?' + urllib.parse.urlencode(q)))).convert('RGB')

    print('trees (DMP 1G − DMR 5G, roofs masked by RÚIAN buildings), roads (OSM)')
    cell = lambda e, n: (int((NH - n) / 2), int((e + NH) / 2))
    ndsm = dsm - dtm
    bmask = Image.new('L', (NS, NS), 0); dm = ImageDraw.Draw(bmask)
    so = get_json(RUIAN + '/3/query', geometry=f'{CE-NH},{CN-NH},{CE+NH},{CN+NH}', geometryType='esriGeometryEnvelope', inSR=5514,
                  spatialRel='esriSpatialRelIntersects', outFields='objectid', returnGeometry='true', outSR=5514, f='json')['features']
    for f in so:
        g = f.get('geometry')
        if g and g.get('rings'): dm.polygon([(cell(a - CE, b - CN)[1], cell(a - CE, b - CN)[0]) for a, b in g['rings'][0]], fill=255)
    sw = np.lib.stride_tricks.sliding_window_view
    bm = sw(np.pad(np.array(bmask) > 0, 2), (5, 5)).max((2, 3))
    plot = Image.new('L', (NS, NS), 0); ImageDraw.Draw(plot).polygon([(cell(a, b)[1], cell(a, b)[0]) for a, b in P5], fill=1); pm = np.array(plot, bool)
    win = sw(np.pad(ndsm, 3, constant_values=-99), (7, 7)).max((2, 3))
    trees = []
    for rr, cc in np.argwhere((ndsm >= win - 1e-6) & (ndsm > 3.2) & ~bm & ~pm):
        e = -NH + (cc + .5) * 2; n = NH - (rr + .5) * 2
        if np.hypot(e, n) > 340: continue
        h = float(ndsm[rr, cc]); cover = (ndsm[max(0, rr - 4):rr + 5, max(0, cc - 4):cc + 5] > h * .45).mean()
        trees.append([round(e, 1), round(n, 1), round(float(dtm[rr, cc]), 2), round(h, 1), round(max(1.4, min(7.5, math.sqrt(cover * 81 * 4 / math.pi))), 1)])
    d = .0045
    ql = f'[out:json][timeout:60];way["highway"]({lat0-d},{lon0-d*1.6},{lat0+d},{lon0+d*1.6});out geom;'
    osm = None
    for api in ('https://overpass-api.de/api/interpreter', 'https://overpass.kumi.systems/api/interpreter'):
        try: osm = json.loads(get(api, data=urllib.parse.urlencode({'data': ql}).encode(), timeout=45, tries=2)); break
        except Exception as e: print(f'  {api}: {e}')
    W = {'tertiary': 5.5, 'secondary': 6.5, 'unclassified': 4.5, 'residential': 4.0, 'service': 3.0, 'track': 2.6, 'footway': 1.5}
    roads = []
    if osm is None:                        # Overpass down: keep the roads of the previous run
        prev = os.path.join(OUT, 'okoli.json')
        roads = json.load(open(prev, encoding='utf-8')).get('roads', []) if os.path.exists(prev) else []
        print(f'  Overpass API not answering, keeping {len(roads)} roads from the previous okoli.json')
    for el in (osm or {}).get('elements', []):
        t = el.get('tags', {}); k = t.get('highway')
        if k not in W or 'geometry' not in el: continue
        e, n = ll2en(np.array([p['lon'] for p in el['geometry']]), np.array([p['lat'] for p in el['geometry']]))
        if np.min(np.hypot(e, n)) > 320: continue
        gravel = k == 'track' or t.get('surface', '') in ('gravel', 'unpaved', 'compacted', 'dirt', 'ground', 'fine_gravel', 'grass')
        roads.append({'w': W[k], 'g': gravel, 'p': [[round(float(a), 2), round(float(b), 2)] for a, b in zip(e, n)]})
    print(f'  {len(trees)} trees, {len(roads)} roads')

    print('writing teren/')
    with open(os.path.join(OUT, 'vysky.bin'), 'wb') as f:
        f.write(np.clip((dtm - 300) * 100, 0, 65535).astype('<u2').tobytes())
    im = ImageEnhance.Color(near_img).enhance(1.4)                    # aerial photos are hazy
    im = ImageEnhance.Contrast(im).enhance(1.12)
    ImageEnhance.Brightness(im).enhance(.9).save(os.path.join(OUT, 'ortofoto-blizko.jpg'), quality=86, optimize=True)
    for old in ('ortofoto-daleko.jpg',):                             # from the earlier, larger version
        if os.path.exists(os.path.join(OUT, old)): os.remove(os.path.join(OUT, old))
    meta = {'about': 'Okolí domu pro 3D model (index.html), vytvořené skriptem tools/okoli.py. Souřadnice E, N v metrech od středu stavby SO 01 '
                     f'(S-JTSK {CE}, {CN}), osa stavby v azimutu {AXIS}° (HS fasáda {AXIS + 90:.2f}°), ±0,000 = {FLOOR} m n. m. Bpv.',
            'center_sjtsk': [CE, CN], 'axis_bearing': AXIS, 'floor': FLOOR,
            'near': {'half': NH, 'n': NS, 'base': 300, 'unit': .01, 'what': 'DMR 5G, uint16 cm nad 300 m, řádky od severu'},
            'ortho': {'near_half': 512},
            'parcel': [[round(a, 2), round(b, 2)] for a, b in P5.tolist()], 'trees': trees, 'roads': roads,
            'credits': 'Výškopis DMR 5G a DMP 1G, ortofoto © ČÚZK; silnice © přispěvatelé OpenStreetMap'}
    with open(os.path.join(OUT, 'okoli.json'), 'w', encoding='utf-8') as f:
        json.dump(meta, f, separators=(',', ':'), ensure_ascii=False)
    for name in sorted(os.listdir(OUT)): print(f'  {name}: {os.path.getsize(os.path.join(OUT, name)) / 1e6:.2f} MB')


if __name__ == '__main__':
    sys.exit(main())
