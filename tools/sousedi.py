#!/usr/bin/env python3
"""Adds the neighbouring buildings and the distant hills to teren/ and bundles everything into teren/okoli.js.

  * Buildings: RÚIAN footprints (ČÚZK), heights from DMP 1G − DMR 5G (1 m grid), roof colour from the ČÚZK orthophoto.
    Each footprint gets a gable roof along the long side of its smallest enclosing rectangle; the eave and ridge heights come
    from the surface model across that rectangle, a roof that does not rise across it is flat.
  * Vegetation: DMP OK − DMR 5G on the 1 m grid, the highest point of every 4 × 4 m cell from 1.5 m up (so canopies, hedges and
    bushes come out continuous), away from the buildings and the plot. DMP OK is the newer surface model from aerial photos
    (0.5 m) and matches the 2025 orthophoto; the laser DMP 1G (2009–2013) still had trees cut down since, such as the row along
    the lane north-west of the plot, and lacked younger ones.
  * Hills: a polar grid around the house up to 16 km, DMR 5G up to 390 m and Terrain Tiles beyond (AWS open data, Mapzen
    terrarium, built from SRTM, EU-DEM and others; one source on both sides of the Polish border), shifted per direction to meet
    DMR 5G at 390 m.

  * Detail orthophoto: ČÚZK ORTOFOTO at its full 12.5 cm per pixel (flight of 15 June 2025, the latest here) for ±128 m around the
    house, toned like teren/ortofoto-blizko.jpg; the model blends it into the coarser one.

Street View (Google, July 2026) was only looked at to check the scene; nothing from it is stored.

Coordinates as in teren/okoli.json: E, N in metres from the centre of SO 01 (S-JTSK), heights in m a.s.l. Bpv.
Run after tools/okoli.py:  python3 tools/sousedi.py   (numpy, pillow; downloads about 4 MB)
"""
import base64, io, json, math, os, sys, time, urllib.error, urllib.parse, urllib.request
import numpy as np
from PIL import Image, ImageDraw, ImageEnhance

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
TER = os.path.join(ROOT, 'teren')
UA = {'User-Agent': 'rodinny-dum-okoli/1.0'}
AGS = 'https://ags.cuzk.gov.cz'
RUIAN = AGS + '/arcgis/rest/services/RUIAN/Prohlizeci_sluzba_nad_daty_RUIAN/MapServer'
BH, BS = 360.0, 720          # buildings: ±360 m, 1 m cells
R0, R1, NR, NA = 250.0, 16000.0, 72, 240   # hills: rings from R0 to R1 (geometric), NA directions
DH, DN = 128.0, 2048            # detail orthophoto: ±128 m, 12.5 cm
TZ = 11                      # terrain tile zoom (about 48 m per pixel here)


def get(url, data=None, timeout=180, tries=4):
    for i in range(tries):
        try:
            return urllib.request.urlopen(urllib.request.Request(url, data=data, headers=UA), timeout=timeout).read()
        except (urllib.error.HTTPError, urllib.error.URLError, TimeoutError) as e:
            if i == tries - 1: raise
            print(f'  {e}, retrying'); time.sleep(5 * (i + 1))


def get_json(url, **params):
    return json.loads(get(url + '?' + urllib.parse.urlencode(params)))


def export(svc, CE, CN, half, n, kind='elev'):
    q = {'bbox': f'{CE-half},{CN-half},{CE+half},{CN+half}', 'bboxSR': 5514, 'imageSR': 5514, 'size': f'{n},{n}', 'f': 'image'}
    if kind == 'elev':
        q.update(format='tiff', pixelType='F32', compression='None', interpolation='RSP_BilinearInterpolation', noData=-9999)
        return np.array(Image.open(io.BytesIO(get(f'{AGS}/arcgis2/rest/services/{svc}/ImageServer/exportImage?' + urllib.parse.urlencode(q)))), dtype=np.float32)
    q.update(format='png24', transparent='false')
    return np.array(Image.open(io.BytesIO(get(f'{AGS}/arcgis1/rest/services/ORTOFOTO/MapServer/export?' + urllib.parse.urlencode(q)))).convert('RGB'))


def hull(pts):
    pts = sorted(set(map(tuple, pts)))
    if len(pts) < 3: return pts
    cr = lambda o, a, b: (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0])
    lo, up = [], []
    for p in pts:
        while len(lo) >= 2 and cr(lo[-2], lo[-1], p) <= 0: lo.pop()
        lo.append(p)
    for p in reversed(pts):
        while len(up) >= 2 and cr(up[-2], up[-1], p) <= 0: up.pop()
        up.append(p)
    return lo[:-1] + up[:-1]


def min_rect(poly):
    """Smallest enclosing rectangle: centre, unit vector of the long side, half length, half width."""
    h = np.array(hull(poly)); best = None
    for i in range(len(h)):
        d = h[(i + 1) % len(h)] - h[i]; L = np.hypot(*d)
        if L < 1e-6: continue
        u = d / L; v = np.array([-u[1], u[0]]); a, b = h @ u, h @ v
        area = (a.max() - a.min()) * (b.max() - b.min())
        if best is None or area < best[0]: best = (area, u, v, a, b)
    _, u, v, a, b = best
    c = u * (a.max() + a.min()) / 2 + v * (b.max() + b.min()) / 2
    hu, hv = (a.max() - a.min()) / 2, (b.max() - b.min()) / 2
    if hv > hu: u, v, hu, hv = v, -u, hv, hu
    return c, u, hu, hv


def main():
    meta = json.load(open(os.path.join(TER, 'okoli.json'), encoding='utf-8'))
    CE, CN = meta['center_sjtsk']; FL = meta['floor']

    print('buildings: RÚIAN footprints, DMR 5G, DMP 1G and orthophoto (1 m)')
    dtm, dsm = export('dmr5g', CE, CN, BH, BS), export('dmp1g', CE, CN, BH, BS)
    orto = export(None, CE, CN, BH, BS * 2, 'orto')                 # 0.5 m
    ndsm = np.where((dsm > 0) & (dtm > 0), dsm - dtm, 0)
    px = lambda e, n, k=1: ((e + BH) * k, (BH - n) * k)                # column, row (cell corners)
    at = lambda e, n: ndsm[min(BS - 1, max(0, int(BH - n))), min(BS - 1, max(0, int(e + BH)))]
    so = get_json(RUIAN + '/3/query', geometry=f'{CE-BH},{CN-BH},{CE+BH},{CN+BH}', geometryType='esriGeometryEnvelope', inSR=5514,
                  spatialRel='esriSpatialRelIntersects', outFields='objectid', returnGeometry='true', outSR=5514, f='json')['features']
    blds = []
    for f in so:
        g = f.get('geometry')
        if not g or not g.get('rings'): continue
        ring = [(a - CE, b - CN) for a, b in g['rings'][0]][:-1]
        P = np.array(ring)
        if np.abs(P).max() > BH - 5: continue
        area = .5 * abs(np.dot(P[:, 0], np.roll(P[:, 1], 1)) - np.dot(P[:, 1], np.roll(P[:, 0], 1)))
        if area < 8: continue
        m = Image.new('L', (BS, BS), 0); ImageDraw.Draw(m).polygon([px(e, n) for e, n in ring], fill=1); m = np.array(m, bool)
        mo = Image.new('L', (BS * 2, BS * 2), 0); ImageDraw.Draw(mo).polygon([px(e, n, 2) for e, n in ring], fill=1); mo = np.array(mo, bool)
        if m.sum() < 4: continue
        ground = float(np.median(dtm[m]))
        H = float(np.percentile(ndsm[m], 92))
        c, u, hu, hv = min_rect(ring); v = np.array([-u[1], u[0]])
        # height across the rectangle (v) along the middle 70 % of its length (u)
        us = np.linspace(-hu * .7, hu * .7, 9)
        prof = lambda w: float(np.median([at(*(c + u * s + v * w)) for s in us]))
        across = lambda w: float(np.median([at(*(c + u * w + v * s)) for s in np.linspace(-hv * .6, hv * .6, 7)]))
        mid, side = prof(0), .5 * (prof(hv - .9) + prof(-(hv - .9))) if hv > 1.6 else prof(0)
        mid2, side2 = across(0), .5 * (across(hu - .9) + across(-(hu - .9))) if hu > 1.6 else across(0)
        if mid2 - side2 > mid - side + 2.5:                           # ridge across the short side (only when clear, most run lengthwise)
            u, v, hu, hv, mid, side = v, -u, hv, hu, mid2, side2
        new = H < 2.2                                                 # not in the surface model yet (newer than DMP 1G)
        if new: H, E = 6.5 if area > 60 else 3.0, 3.2 if area > 60 else 2.6
        else:
            E = max(2.2, min(H, side))
            if mid - side < .9 or hv > 14: E = H                       # flat (or a hall roof the 1 m grid does not resolve)
        rgb = np.median(orto[mo], 0) if mo.sum() > 8 else np.array([150, 90, 70])
        blds.append({'p': [[round(e, 2), round(n, 2)] for e, n in ring], 'g': round(ground, 2), 'e': round(E, 2), 'h': round(max(H, E), 2),
                     'c': [round(float(c[0]), 2), round(float(c[1]), 2)], 'u': [round(float(u[0]), 4), round(float(u[1]), 4)],
                     'hu': round(float(hu), 2), 'hv': round(float(hv), 2), 'r': [int(x) for x in rgb], 'a': round(float(area), 1), **({'new': 1} if new else {})})
    print(f'  {len(blds)} buildings')

    print('vegetation (DMP OK − DMR 5G, 1 m)')
    dok = export('dmp', CE, CN, BH, BS)
    nveg = np.where((dok > 0) & (dtm > 0), dok - dtm, 0)
    bm = Image.new('L', (BS, BS), 0); dm = ImageDraw.Draw(bm)
    for f in so:
        g = f.get('geometry')
        if g and g.get('rings'): dm.polygon([px(a - CE, b - CN) for a, b in g['rings'][0]], fill=1)
    pm = Image.new('L', (BS, BS), 0); ImageDraw.Draw(pm).polygon([px(e, n) for e, n in meta['parcel']], fill=1)
    sw = np.lib.stride_tricks.sliding_window_view
    nb = sw(np.pad(np.array(bm, bool), 2), (5, 5)).max((2, 3)) | np.array(pm, bool)
    sm = sw(np.pad(nveg, 1, mode='edge'), (3, 3)).mean((2, 3))
    veg = []                                   # the highest point of every 4 × 4 m cell with vegetation: continuous canopies and hedges
    for r0 in range(0, BS, 4):
        for c0 in range(0, BS, 4):
            blk = np.where(nb[r0:r0 + 4, c0:c0 + 4], 0, sm[r0:r0 + 4, c0:c0 + 4]); k = int(blk.argmax()); r, c = r0 + k // 4, c0 + k % 4
            h = float(sm[r, c]); e, n = c + .5 - BH, BH - r - .5
            if h < 1.5 or math.hypot(e, n) > 330: continue
            veg.append([round(e, 1), round(n, 1), round(float(dtm[r, c]), 2), round(h, 1), round(max(1.3, min(4.2, 1 + .22 * h)), 1)])
    veg.sort(key=lambda v: math.hypot(v[0], v[1]))
    veg = veg[:4000]
    print(f'  {len(veg)} trees and bushes')

    print('detail orthophoto (12.5 cm)')
    q = {'bbox': f'{CE-DH},{CN-DH},{CE+DH},{CN+DH}', 'bboxSR': 5514, 'imageSR': 5514, 'size': f'{DN},{DN}', 'format': 'png24', 'transparent': 'false', 'f': 'image'}
    det = Image.open(io.BytesIO(get(f'{AGS}/arcgis1/rest/services/ORTOFOTO/MapServer/export?' + urllib.parse.urlencode(q)))).convert('RGB')
    det = ImageEnhance.Brightness(ImageEnhance.Contrast(ImageEnhance.Color(det).enhance(1.4)).enhance(1.12)).enhance(.9)   # as okoli.py
    det.save(os.path.join(TER, 'ortofoto-detail.jpg'), quality=82, optimize=True)
    dates = get_json(AGS + '/arcgis/rest/services/Metadata/MapServer/12/query', geometry=f'{CE},{CN}', geometryType='esriGeometryPoint', inSR=5514,
                     spatialRel='esriSpatialRelIntersects', outFields='DATUM_AKTUALIZACE,VELIKOST_PIXELU_M', returnGeometry='false', f='json')['features']
    flown = time.strftime('%Y-%m-%d', time.gmtime(dates[0]['attributes']['DATUM_AKTUALIZACE'] / 1000)) if dates else None
    print(f'  flown {flown}')

    print('hills: terrain tiles and DMR 5G')
    pts = [[CE + dx, CN + dy] for dx in (-20000, 0, 20000) for dy in (-20000, 0, 20000)] + [[CE + dx, CN + dy] for dx in (-5000, 5000) for dy in (-5000, 5000)]
    geo = get_json(AGS + '/arcgis/rest/services/Utilities/Geometry/GeometryServer/project', inSR=5514, outSR=4326, f='json',
                   geometries=json.dumps({'geometryType': 'esriGeometryPoint', 'geometries': [{'x': x, 'y': y} for x, y in pts]}))['geometries']
    S = (np.array(pts) - [CE, CN]) / 1000; G = np.array([[p['x'], p['y']] for p in geo])
    T = lambda a, b: np.stack([np.ones_like(a), a, b, a * a, a * b, b * b], -1)
    cx = np.linalg.lstsq(T(S[:, 0], S[:, 1]), G[:, 0], rcond=None)[0]; cy = np.linalg.lstsq(T(S[:, 0], S[:, 1]), G[:, 1], rcond=None)[0]
    en2ll = lambda e, n: (T(e / 1000, n / 1000) @ cx, T(e / 1000, n / 1000) @ cy)
    rr = R0 * (R1 / R0) ** (np.arange(NR) / (NR - 1)); az = np.arange(NA) * 2 * math.pi / NA
    E_, N_ = rr[None, :] * np.sin(az)[:, None], rr[None, :] * np.cos(az)[:, None]    # azimuth from north, clockwise
    lon, lat = en2ll(E_, N_)
    tx = (lon + 180) / 360 * 2 ** TZ; ty = (1 - np.log(np.tan(np.radians(lat)) + 1 / np.cos(np.radians(lat))) / math.pi) / 2 * 2 ** TZ
    tiles = {}
    for x in range(int(tx.min()), int(tx.max()) + 1):
        for y in range(int(ty.min()), int(ty.max()) + 1):
            a = np.array(Image.open(io.BytesIO(get(f'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{TZ}/{x}/{y}.png'))).convert('RGB'), dtype=np.float64)
            tiles[(x, y)] = a[..., 0] * 256 + a[..., 1] + a[..., 2] / 256 - 32768
    print(f'  {len(tiles)} tiles')
    def tile_h(fx, fy):
        X, Y = fx * 256 - .5, fy * 256 - .5; x0, y0 = math.floor(X), math.floor(Y); s = 0
        for dx, dy, w in ((0, 0, (1 - (X - x0)) * (1 - (Y - y0))), (1, 0, (X - x0) * (1 - (Y - y0))), (0, 1, (1 - (X - x0)) * (Y - y0)), (1, 1, (X - x0) * (Y - y0))):
            gx, gy = x0 + dx, y0 + dy; s += w * tiles[(gx // 256, gy // 256)][gy % 256, gx % 256]
        return s
    far = np.vectorize(tile_h)(tx, ty)
    near = meta['near']; H = np.frombuffer(open(os.path.join(TER, 'vysky.bin'), 'rb').read(), '<u2').reshape(near['n'], near['n']) * near['unit'] + near['base']
    st = 2 * near['half'] / near['n']
    def dmr(e, n):
        c = min(near['n'] - 1.001, max(0, (e + near['half']) / st - .5)); r = min(near['n'] - 1.001, max(0, (near['half'] - n) / st - .5))
        c0, r0 = int(c), int(r); fc, fr = c - c0, r - r0
        return H[r0, c0] * (1 - fc) * (1 - fr) + H[r0, c0 + 1] * fc * (1 - fr) + H[r0 + 1, c0] * (1 - fc) * fr + H[r0 + 1, c0 + 1] * fc * fr
    RJ = 390.0
    lonj, latj = en2ll(RJ * np.sin(az), RJ * np.cos(az))
    txj = (lonj + 180) / 360 * 2 ** TZ; tyj = (1 - np.log(np.tan(np.radians(latj)) + 1 / np.cos(np.radians(latj))) / math.pi) / 2 * 2 ** TZ
    off = np.array([dmr(RJ * math.sin(a), RJ * math.cos(a)) for a in az]) - np.vectorize(tile_h)(txj, tyj)
    hh = np.empty_like(far)
    for i, a in enumerate(az):
        for k, r in enumerate(rr):
            if r <= RJ: hh[i, k] = dmr(r * math.sin(a), r * math.cos(a))
            else: hh[i, k] = far[i, k] + off[i] * max(0, 1 - (r - RJ) / 1600)
    print(f'  offset terrain tiles → DMR 5G at {RJ:.0f} m: {off.mean():+.1f} m (±{off.std():.1f})')
    dal = np.clip(np.round(hh * 10), 0, 65535).astype('<u2')
    open(os.path.join(TER, 'daleko.bin'), 'wb').write(dal.tobytes())
    sou = {'about': 'Sousední budovy a vzdálený terén pro index.html, vytvořené skriptem tools/sousedi.py. Souřadnice jako v okoli.json.',
           'buildings': blds, 'veg': veg, 'detail': {'half': DH, 'n': DN, 'flown': flown},
           'far': {'r0': R0, 'r1': R1, 'nr': NR, 'na': NA, 'unit': .1, 'what': 'uint16 decimetry n. m., řádky = směry od severu po směru hodinových ručiček, sloupce = kruhy od r0 po r1 geometricky'},
           'credits': 'Budovy RÚIAN, výškopis DMR 5G, DMP 1G a DMP OK, ortofoto © ČÚZK; vzdálený terén Terrain Tiles (AWS Open Data, Mapzen; SRTM, EU-DEM)'}
    with open(os.path.join(TER, 'sousedi.json'), 'w', encoding='utf-8') as f:
        json.dump(sou, f, separators=(',', ':'), ensure_ascii=False)

    print('bundling teren/okoli.js')
    b64 = lambda p: base64.b64encode(open(os.path.join(TER, p), 'rb').read()).decode()
    js = ('// Okolí domu pro index.html jako skript: otevření ze souboru (file://, bez serveru a internetu) nepustí fetch ani texturu z disku,\n'
          '// skript ano. Obsahuje teren/okoli.json, sousedi.json, vysky.bin a daleko.bin (base64), ortofoto-blizko.jpg a ortofoto-detail.jpg (data URL).\n'
          '// Generuje ho tools/sousedi.py (po tools/okoli.py); ručně neupravovat.\n'
          'window.OKOLI={meta:' + json.dumps(meta, separators=(',', ':'), ensure_ascii=False) +
          ',sousedi:' + json.dumps(sou, separators=(',', ':'), ensure_ascii=False) +
          ',vysky:"' + b64('vysky.bin') + '",daleko:"' + b64('daleko.bin') + '",ortho:"data:image/jpeg;base64,' + b64('ortofoto-blizko.jpg') +
          '",detail:"data:image/jpeg;base64,' + b64('ortofoto-detail.jpg') + '"};\n')
    open(os.path.join(TER, 'okoli.js'), 'w', encoding='utf-8').write(js)
    for name in ('sousedi.json', 'daleko.bin', 'ortofoto-detail.jpg', 'okoli.js'): print(f'  {name}: {os.path.getsize(os.path.join(TER, name)) / 1e6:.2f} MB')


if __name__ == '__main__':
    sys.exit(main())
