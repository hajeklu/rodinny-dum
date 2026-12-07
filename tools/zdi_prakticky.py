"""Zeď k ručně, jak to dělá statik v praxi u RD (ČSN EN 1996-1-1 + NA ČR):
 * IPE = prostý nosník, reakce uprostřed uložení; nese vše nad sebou po celé své délce (vč. uložení),
 * pilíř / pás nese reakce překladů + zatížení přímo nad sebou + vlastní tíhu (zatěžovací šířky),
 * patka po celé délce pilíře / pásu zatížení rozloží rovnoměrně (bez výstřednosti v rovině zdi),
 * Φ v polovině výšky podle přílohy G, h_ef = 0,75 h (ŽB věnec + strop nahoře, deska dole),
   výstřednost z roviny od stropu (panely 87,5 mm od osy) poměrem k celé normálové síle v řezu, e_init = h/450,
 * tlak pod patkou u konce IPE: roznesení 45° v patce (240 mm) jen na stranu do pilíře, limit 1,5 fd (čl. 6.1.3(5)).
Usage: python3 tools/zdi_prakticky.py tools/krov_sk2.0_v2.json [fb] [fb_pilíř]   (krov JSON z tools/krov_statika.py)"""
import json, math, sys
d = json.load(open(sys.argv[1])); SK = d['inputs']['sk']
FB = float(sys.argv[2]) if len(sys.argv) > 2 else 2.5
FB_PIER = float(sys.argv[3]) if len(sys.argv) > 3 else FB
T, GM = 0.30, 2.0
fd = lambda fb: 0.8 * fb ** 0.85 * 1000 / GM
H = 2.675; ctop = lambda n: 0.255 + (n - 1) * 0.242
G_PANEL, Q_PANEL, X_K, X_T = 6.25, 1.5, 0.237, 8.062; FULL = X_T - X_K
G_KNEE, G_WALL, G_IPE, FRAME_G, L_PASS = 4.5, 2.15, 0.61, 2.6, 4.6
RING = 25 * T * 0.24; EF = 0.0875
POSTS = {'R1': (3.66, 4.64), 'R2': (3.565, 4.825)}
panels = [(0.30, 4.445, FULL), (4.445, 5.635, 6.200 - X_K), (5.635, 7.195, 5.171 - X_K), (7.195, 11.60, FULL)]
frames = [('R1', 3.245, 4.435), ('R2', 9.645, 10.835)]
ULS = {'6.10a': {'G': 1.35, 'Q': 1.05, 'S': 0.75, 'W': 0.9}, '6.10b užitné': {'G': 1.1475, 'Q': 1.5, 'S': 0.75, 'W': 0.9},
       '6.10b sníh': {'G': 1.1475, 'S': 1.5, 'Q': 1.05, 'W': 0.9}, '6.10b vítr': {'G': 1.1475, 'W': 1.5, 'Q': 1.05, 'S': 0.75}}

def roof(v):
    r = d['variants'][v]['react_per_m']; pr = d['variants'][v]['purlin_reac']
    plate = {'G': max(r['G'][s]['plate_v'] for s in 'LR'), 'S': max(r[c][s]['plate_v'] for c in ('S', 'Sii', 'Siii') for s in 'LR'),
             'W': max(r[c][s]['plate_v'] for c in ('W1a', 'W1b') for s in 'LR')}
    cols = {k: {'G': pr[k]['G'], 'S': max(pr[k][c] for c in ('S', 'Sii', 'Siii')), 'W': max(pr[k]['W1a'], pr[k]['W1b'])} for k in ('R1', 'R2')}
    return plate, cols

def loads(v, f):
    """Seznam (s0, s1, w_design kN/m, panel_part kN/m) – zatížení shora na věnec + věnec, design."""
    plate, cols = roof(v); out = []
    for s0, s1, span in panels:
        p = (f['G'] * G_PANEL + f['Q'] * Q_PANEL) * span / 2; out.append((s0, s1, p, p))
    out.append((0, 11.9, f['G'] * (G_KNEE + RING) + f['S'] * plate['S'] + f['W'] * plate['W'] + f['G'] * plate['G'], 0))
    for fid, s0, s1 in frames:
        share = sum((X_T - x) / FULL for x in POSTS[fid]) / 2
        P = sum(f[c] * cols[fid][c] * share for c in 'GSW') + f['G'] * FRAME_G * share
        out.append((s0, s1, P / (s1 - s0), 0))
    s0, s1 = 11.5, 11.9   # konec IPE průjezdu
    P = sum(f[c] * plate[c] for c in 'GSW') * L_PASS / 2 + f['G'] * (G_KNEE + G_IPE) * L_PASS / 2
    out.append((s0, s1, P / (s1 - s0), 0))
    return out

def integ(ld, a, b, x0=None):
    """Síla a (volitelně) moment k x0 ze zatížení na úseku a..b; vrací (N, M, panel)."""
    N = M = Pn = 0.0
    for s0, s1, w, pn in ld:
        lo, hi = max(s0, a), min(s1, b)
        if hi > lo:
            F = w * (hi - lo); N += F; Pn += pn * (hi - lo)
            if x0 is not None: M += F * ((lo + hi) / 2 - x0)
    return N, M, Pn

def wall_strip(fG, a, b, z0, z1):   # vlastní tíha zdiva na úseku a..b mezi výškami z0..z1
    return fG * G_WALL * (b - a) * (z1 - z0)

def lintel(ld, fG, s0, s1):
    """Prostý nosník s0..s1, uložení 250 mm, reakce uprostřed uložení. Vrací (R_levá, R_pravá, panel_levá, panel_pravá)."""
    xa, xb = s0 + 0.125, s1 - 0.125; L = xb - xa
    N, M, Pn = integ(ld, s0, s1, xa)
    # zdivo 9.–11. řada nad IPE, IPE, uložení v 8. řadě je zdivo nad patkou – nese IPE
    g = fG * (G_WALL * (H - ctop(8)) + G_IPE); N += g * (s1 - s0); M += g * (s1 - s0) * ((s0 + s1) / 2 - xa)
    Rb = M / L; Ra = N - Rb
    _, Mp, _ = integ([(a, b, pn, pn) for a, b, _, pn in ld], s0, s1, xa)
    Pb = Mp / L; Pa = Pn - Pb
    return Ra, Rb, Pa, Pb

def phi_m(emk, hef):
    lam = hef / T * math.sqrt(1 / 1000); A1 = 1 - 2 * emk / T; u = (lam - 0.063) / (0.73 - 1.17 * emk / T)
    return A1 * math.exp(-u * u / 2)

res = {}
for v in ('strut', 'strut_free'):
    for cn, f in ULS.items():
        ld = loads(v, f); fG = f['G']
        O2 = lintel(ld, fG, 1.15, 4.65); O3 = lintel(ld, fG, 5.95, 9.45)
        def section(name, a, b, Rs, direct, fb):
            N_top, _, Pn = integ(ld, *direct); N_top += sum(r[0] for r in Rs); Pn += sum(r[1] for r in Rs)
            N_top += fG * (G_WALL * (H - ctop(7)) * (direct[1] - direct[0]))           # zdivo 8.–11. řada mezi překlady
            N_top += fG * 25 * T * 0.242 * (b - a)                                       # patka v 7. řadě
            N_mid = N_top + wall_strip(fG, a, b, H / 2, ctop(6))
            e_top = Pn * EF / N_top; e = max(0.5 * e_top * N_top / N_mid + H / 450, 0.05 * T)
            ph = phi_m(e, 0.75 * H); cap = ph * fd(fb) * T * (b - a)
            return dict(name=name, N=N_mid, cap=cap, u=N_mid / cap, phi=ph, e=e)
        S = [section('pilíř O2–O3', 4.40, 6.20, [(O2[1], O2[3]), (O3[0], O3[2])], (4.65, 5.95), FB_PIER),
             section('pás u rohu vedle O2', 0.0, 1.40, [(O2[0], O2[2])], (0.0, 1.15), FB),
             section('pás mezi O3 a průjezdem', 9.20, 11.90, [(O3[1], O3[3])], (9.45, 11.90), FB)]
        # tlak pod patkou u konců IPE: 45° v patce do pilíře, délka 0,25 + 0,24
        q_dir = lambda a, b: integ(ld, a, b)[0] / (b - a) + fG * G_WALL * (H - ctop(7))
        for nm, R, a, b, fb in (('pod patkou, konec O2 u pilíře', O2[1], 4.65, 5.95, FB_PIER), ('pod patkou, konec O3 u pilíře', O3[0], 4.65, 5.95, FB_PIER),
                                ('pod patkou, konec O2 u rohu', O2[0], 0.0, 1.15, FB), ('pod patkou, konec O3 u průjezdu', O3[1], 9.45, 10.4, FB)):
            Lb = 0.49; F = R + q_dir(a, b) * 0.24 + fG * 25 * T * 0.242 * Lb
            S.append(dict(name=nm, N=F, cap=1.5 * fd(fb) * Lb * T, u=F / (1.5 * fd(fb) * Lb * T), phi=None, e=None))
        for s in S:
            k = s['name']
            if k not in res or s['u'] > res[k]['u']: res[k] = dict(s, combo=f'{cn} · {v}', O2=O2[:2], O3=O3[:2])
print(f'sk {SK}, fb {FB} (pilíř {FB_PIER}) → fd {fd(FB)/1000:.3f} / pilíř {fd(FB_PIER)/1000:.3f} N/mm²')
for k, s in res.items():
    extra = f"Φ {s['phi']:.2f}, e {s['e']*1000:.0f} mm" if s['phi'] else ''
    print(f"  {k:34s} {s['u']*100:4.0f} %  N {s['N']:5.0f} kN / únosnost {s['cap']:5.0f} kN  {extra}  [{s['combo']}]  IPE O2 {s['O2'][0]:.0f}/{s['O2'][1]:.0f}, O3 {s['O3'][0]:.0f}/{s['O3'][1]:.0f}")
