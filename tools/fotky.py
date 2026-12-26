#!/usr/bin/env python3
"""Fotky pro fotorealisticky.html v Chromu bez okna: dům zvenku spočítá path tracer na stránce exterier.html, obývák jsou snímky
rychlého náhledu z obyvak.html (v uzavřené místnosti by čistá fotka z path traceru trvala asi hodinu).

  python3 tools/fotky.py                          dům zvenku ze všech stran a tři fotky obýváku
  python3 tools/fotky.py terasa obyvak-krb        jen vybrané pohledy (obyvak-<pohled> je z obyvak.html)
  python3 tools/fotky.py --vzorku 100             rychlejší a zrnitější
  python3 tools/fotky.py terasa --stit 0.8 --vystup /tmp/x   jiný přesah střechy ve štítu (m), jen dům zvenku

Uloží foto/<pohled>.webp (1920 × 1200) a zmenšeninu foto/<pohled>-m.webp. Jedna fotka zvenku trvá na Macu dvě až tři minuty; nespouštět dvakrát najednou, Chromu pak spadne grafika. Potřebuje Google Chrome, internet (three.js
z CDN) a balíčky websockets, numpy a opencv-python.
"""
import argparse, asyncio, base64, functools, http.server, json, os, pathlib, shutil, socket, subprocess, sys, tempfile, threading, time, urllib.request
import cv2, numpy as np, websockets

ROOT = pathlib.Path(__file__).resolve().parent.parent
OUTSIDE = ['terasa', 'vecer', 'zahrada', 'roh', 'prijezd', 'prujezd', 'drevo', 'ulice', 'dron', 'umyvadlo']
INSIDE = {'obyvak-krb': (80, 900), 'obyvak-jidelna': (264, 1020), 'obyvak-kuchyn': (172, 1080)}      # day of the year, minutes
MORE = {'vecer': 2.5}                                 # lamps need more samples than the sun
# The round slats by the hanging chair are switched off in the house (24. 12. 2026); obyvak.html takes the parts by message, so they
# are dropped from it on the way.
NO_SLATS = r"""addEventListener('message',e=>{const d=e.data;if(d&&Array.isArray(d.parts))
 d.parts=d.parts.filter(p=>!/^(Pod_slat|Pod_floor_rail|Amber_pod_rail|Pod_ceiling_led)$/.test(p.name));},true);"""
CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'


class Stalled(Exception):
    """No new sample for a while (macOS stops the frames of a running Chrome when the display goes to sleep) or a lost WebGL context."""


def free_port():
    with socket.socket() as s:
        s.bind(('127.0.0.1', 0))
        return s.getsockname()[1]


class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a):
        pass


class Tab:
    """Just enough of the Chrome DevTools protocol."""
    def __init__(self, port):
        self.port, self.n, self.wait, self.log = port, 0, {}, []

    async def open(self, url, w, h):
        # the tab Chrome started with: opening another one never answers while the display is asleep
        try:
            tabs = json.load(urllib.request.urlopen(f'http://127.0.0.1:{self.port}/json/list', timeout=10))
        except OSError:
            raise Stalled('Chrome') from None
        self.ws = await websockets.connect(next(t for t in tabs if t['type'] == 'page')['webSocketDebuggerUrl'], max_size=None, ping_interval=None)
        self.task = asyncio.create_task(self._read())
        await self.call('Runtime.enable')
        await self.call('Emulation.setDeviceMetricsOverride', width=w, height=h, deviceScaleFactor=1, mobile=False)
        await self.call('Page.enable')
        await self.call('Page.addScriptToEvaluateOnNewDocument', source=NO_SLATS)
        await self.call('Page.navigate', url=url)

    async def _read(self):
        try:
            async for m in self.ws:
                d = json.loads(m)
                if 'id' in d:
                    f = self.wait.pop(d['id'])
                    if not f.done():
                        f.set_result(d)
                elif d['method'] == 'Runtime.exceptionThrown':
                    self.log.append(json.dumps(d['params']['exceptionDetails'])[:600])
        except websockets.ConnectionClosed:           # Chrome closed at the end
            pass

    async def call(self, method, **params):
        self.n += 1
        f = self.wait[self.n] = asyncio.get_running_loop().create_future()
        try:
            await self.ws.send(json.dumps({'id': self.n, 'method': method, 'params': params}))
            d = await asyncio.wait_for(f, 60)
        except (asyncio.TimeoutError, websockets.ConnectionClosed):   # the display goes to sleep during a screenshot, or Chrome is gone
            raise Stalled(method) from None
        if 'error' in d:
            raise RuntimeError(f"{method}: {d['error']}")
        return d['result']

    async def js(self, code):
        r = await self.call('Runtime.evaluate', expression=code, awaitPromise=True, returnByValue=True)
        if 'exceptionDetails' in r:
            raise RuntimeError(json.dumps(r['exceptionDetails'])[:900])
        return r['result'].get('value')

    async def image(self):
        r = await self.call('Page.captureScreenshot', format='png')
        return cv2.imdecode(np.frombuffer(base64.b64decode(r['data']), np.uint8), cv2.IMREAD_COLOR)


def denoise(half, full, quick, joints):
    """Guided filter: every small window of the photo is fitted as a linear mix of clean pictures of the same shot: the quick view
    (textures, edges, blades of grass), a drawing of the joints between the roof tiles and a non-local-means pass of the photo itself
    (reflections, soft shadows). Noise averages out,
    the detail of the guides stays. The picture after half of the samples tells how noisy each place is; clean places are kept as they are."""
    f, q = full.astype(np.float32), quick.astype(np.float32)
    sigma = np.sqrt(cv2.GaussianBlur(((f - half.astype(np.float32)) ** 2).mean(axis=2), (0, 0), 5))
    # lone bright or dark dots (light that found a lamp or the sun through two panes): out, unless the quick view has the detail too
    med, qdev = cv2.medianBlur(full, 5).astype(np.float32), np.abs(q - cv2.medianBlur(quick, 5).astype(np.float32)).max(axis=2)
    dot = (np.abs(f - med).max(axis=2) > 1.1 * sigma + 3) & (cv2.dilate(qdev, np.ones((3, 3))) < 14) & (sigma > 2)
    # sparks on the edges of the tiles, where the quick view has detail of its own: only single bright dots it does not have as bright
    over = (f - med).min(axis=2)
    up = (over > np.maximum(1.1 * sigma + 3, 14)) & (cv2.dilate((q - cv2.medianBlur(quick, 5)).max(axis=2), np.ones((3, 3))) < .5 * over)
    dot |= up & (cv2.boxFilter(up.astype(np.float32), -1, (7, 7), normalize=False) < 5)
    f = np.where(dot[..., None], med, f)
    full = f.astype(np.uint8)
    nlm = np.where(sigma[..., None] < 5, cv2.fastNlMeansDenoisingColored(full, None, 4, 6, 5, 17), cv2.fastNlMeansDenoisingColored(full, None, 10, 14, 7, 19))
    box = lambda x: cv2.blur(x, (11, 11), borderType=cv2.BORDER_REFLECT)
    guide = np.dstack([q, joints.astype(np.float32).mean(axis=2) / 3, nlm.astype(np.float32).mean(axis=2)])
    n = guide.shape[2]
    mean, cov = np.dstack([box(guide[..., i]) for i in range(n)]), np.empty(full.shape[:2] + (n, n), np.float32)
    for i in range(n):
        for j in range(i, n):
            cov[..., i, j] = cov[..., j, i] = box(guide[..., i] * guide[..., j]) - mean[..., i] * mean[..., j]
    cov += np.eye(n, dtype=np.float32) * 6.0
    out = np.empty_like(f)
    for c in range(3):
        m = box(f[..., c])
        k = np.dstack([box(guide[..., i] * f[..., c]) - mean[..., i] * m for i in range(n)])
        a = np.linalg.solve(cov, k[..., None])[..., 0].astype(np.float32)
        b = m - (a * mean).sum(axis=2)
        out[..., c] = sum(box(a[..., i]) * guide[..., i] for i in range(n)) + box(b)
    keep = np.clip((2.2 - sigma) / 1.4, 0, 1)[..., None]
    return np.clip(f * keep + out * (1 - keep) + .5, 0, 255).astype(np.uint8), float(np.median(sigma)), float(np.percentile(sigma, 95))


def save(out, name, img):
    cv2.imwrite(str(out / f'{name}.webp'), img, [cv2.IMWRITE_WEBP_QUALITY, 86])
    cv2.imwrite(str(out / f'{name}-m.webp'), cv2.resize(img, (960, 600), interpolation=cv2.INTER_AREA), [cv2.IMWRITE_WEBP_QUALITY, 82])


async def shoot(dev, url, api, names, w, h, count, out):
    t = Tab(dev)
    await t.open(url, w, h)
    for _ in range(120):
        await asyncio.sleep(1)
        if await t.js(f'!!(window.{api}&&window.{api}.ready)'):
            break
    else:
        sys.exit('Stránka se nenačetla: ' + ' '.join(t.log))
    await t.js("document.head.insertAdjacentHTML('beforeend','<style>.card,.hs{display:none!important}</style>')")
    views = await t.js("[...document.querySelectorAll('#views button')].map(b=>b.dataset.v)")
    for name in list(names):
        v = name.removeprefix('obyvak-')
        if v not in views:
            sys.exit(f'Pohled {name} neexistuje, stránka má: {", ".join(views)}')
        t0, half, need = time.time(), None, count * MORE.get(name, 1)
        await t.js(f"{api}.setView('{v}',true)")
        if v != name:
            day, minute = INSIDE.get(name, (80, 900))
            await t.js(f"""document.querySelector('#days [data-d="{day}"]').click();for(const [i,x] of [['time',{minute}],['exp',1.4]]){{const e=document.getElementById(i);e.value=x;e.dispatchEvent(new Event('input'));}}""")
        else:
            await t.js(f'{api}.updateSun()')
        await asyncio.sleep(2)
        quick = await t.image()
        if v != name:
            save(out, name, quick)
            print(f'{name}: snímek náhledu', flush=True)
            names.remove(name)
            continue
        await t.js(f'{api}.joints(true)')
        await asyncio.sleep(1)
        joints = await t.image()
        await t.js(f'{api}.joints(false)')
        await asyncio.sleep(.5)
        await t.js(f'{api}.setPT(true)')
        last, since = -1, time.time()
        while True:
            await asyncio.sleep(.25)
            # the page writes the count of finished samples into the panel
            n = await t.js("+((/Fotka: (\\d+) vzorků/.exec(document.getElementById('ptInfo').textContent)||[0,0])[1])")
            if n != last:
                last, since = n, time.time()
            elif time.time() - since > 40:
                raise Stalled(name)
            # two computations at once (or another heavy page) can take the graphics away from Chrome: the page goes white and counts on
            if await t.js(f'{api}.renderer.getContext().isContextLost()'):
                raise Stalled(name)
            if half is None and n >= need / 2:
                half = await t.image()
            if n >= need:
                break
        img, med, p95 = denoise(half, await t.image(), quick, joints)
        save(out, name, img)
        await t.js(f'{api}.setPT(false)')
        print(f'{name}: {int(n)} vzorků za {time.time() - t0:.0f} s, šum {med:.1f} / {p95:.1f}', flush=True)
        names.remove(name)


async def with_chrome(url, api, names, w, h, count, out):
    dev = free_port()
    with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as prof:
        chrome = subprocess.Popen([CHROME, '--headless=new', '--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--no-first-run',
                                   f'--remote-debugging-port={dev}', f'--user-data-dir={prof}', 'about:blank'], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        try:
            for _ in range(60):
                try:
                    urllib.request.urlopen(f'http://127.0.0.1:{dev}/json/version', timeout=2)
                    break
                except OSError:
                    await asyncio.sleep(.5)
            await shoot(dev, url, api, names, w, h, count, out)
        finally:
            chrome.terminate()
            try:
                chrome.wait(10)
            except subprocess.TimeoutExpired:         # asleep display again: Chrome does not close by itself
                chrome.kill()
                chrome.wait()


async def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('pohledy', nargs='*')
    ap.add_argument('--vzorku', type=int, default=160)
    ap.add_argument('--sirka', type=int, default=1920)
    ap.add_argument('--vystup', default=str(ROOT / 'foto'))
    ap.add_argument('--stit', type=float)
    a = ap.parse_args()
    out = pathlib.Path(a.vystup)
    out.mkdir(parents=True, exist_ok=True)
    w, h = a.sirka, round(a.sirka / 1.6)
    web = free_port()
    srv = http.server.ThreadingHTTPServer(('127.0.0.1', web), functools.partial(Quiet, directory=str(ROOT)))
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    awake = subprocess.Popen(['caffeinate', '-i', '-w', str(os.getpid())]) if shutil.which('caffeinate') else None      # no sleep while it runs
    jobs = a.pohledy or OUTSIDE + list(INSIDE)
    try:
        for page, api, names in (('exterier.html?cisty&obloha=8192' + (f'&stit={a.stit}' if a.stit else ''), '__exterier', [j for j in jobs if not j.startswith('obyvak-')]),
                                 ('obyvak.html?znacky=ne', '__obyvak', [j for j in jobs if j.startswith('obyvak-')])):
            tries = 0
            while names:                              # shoot() takes finished pictures off the list
                left = len(names)
                try:
                    await with_chrome(f'http://127.0.0.1:{web}/{page}', api, names, w, h, a.vzorku, out)
                except Stalled as e:
                    tries = tries + 1 if len(names) == left else 1
                    if tries > 4:
                        sys.exit(f'{e}: výpočet se opakovaně zastavil')
                    print(f'{e}: výpočet se zastavil, spouštím Chrome znovu', flush=True)
    finally:
        srv.shutdown()
        if awake:
            awake.terminate()


if __name__ == '__main__':
    asyncio.run(main())
