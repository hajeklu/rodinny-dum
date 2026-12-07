#!/usr/bin/env python3
"""Orientační přepočet nosných zdí přízemí (SOLBET 500) v PyNite.

Zeď je stěna z plošných prvků (rovinná napjatost) s otvory, betonovými patkami, věncem a ocelovými IPE jako pruty
na kloubových spojkách, které přenášejí jen tlak. Program spočítá, jak se svislý tlak ve zdi skutečně roznese kolem
oken a pod konci IPE. Z toho dělá posudky podle ČSN EN 1996-1-1 (+ NA ČR):
  * pilíř nebo pás zdi v polovině výšky: N_Ed ≤ Φm · fd · t · (l − 2 e), e = výstřednost výslednice v rovině zdi
    (obdélníkový blok napětí, stejně jako u pilíře s výstředným zatížením),
  * zdivo pod betonovou patkou (roznášecí prvek, čl. 6.1.3(5)): tlak ≤ 1,5 fd, průměr na délce uložení IPE 250 mm,
  * souvislá zeď (pod okny, pata, pod věncem): průměr na 1 m ≤ Φ · fd · t.
Zatížení krovu bere z tools/krov_statika.py (--krov JSON), a to ze dvou variant zvlášť: kleštiny jako rozpěra
s pozednicemi drženými vodorovně (víc na pozednici) a s volnými pozednicemi (víc na vaznici a rámy R1, R2).

Spuštění:  python3 tools/zdi_statika.py --wall k|t [--krov krov.json] [--json out.json]
Není to statický výpočet pro stavbu. Je to podklad pro statika, který ho musí ověřit.
Jednotky: m, kN, kN/m, kPa (= kN/m²).
"""
import argparse, json, math, time
from Pynite import FEModel3D, Analysis

# PyNite počítá reakce pro každý podepřený uzel přes všechny prvky (O(n²)) a tady má každý uzel podporu z roviny,
# takže by to trvalo desítky minut. Reakce v patě si spočítáme sami z prvků spodní řady.
Analysis._calc_reactions = lambda *a, **k: None

ap = argparse.ArgumentParser()
ap.add_argument('--wall', default='k', choices=['k', 't'])
ap.add_argument('--krov', default=None, help='JSON z krov_statika.py (s klíčem variants); bez něj vestavěné hodnoty pro sk 1,0')
ap.add_argument('--fb', type=float, default=2.5, help='normalizovaná pevnost tvárnice, N/mm² (SOLBET 500 = 2,5)')
ap.add_argument('--emk', type=float, default=0.015, help='výstřednost z roviny v polovině výšky e_mk, m')
ap.add_argument('--ef', type=float, default=0.0875, help='rameno reakce stropu od osy zdi, m (panel leží 125 mm na vnitřním okraji '
                'zdi 300 → 87,5 mm); 0 = jen nejmenší výstřednost 0,05 t')
ap.add_argument('--linear', action='store_true', help='spojky IPE–zdivo přenášejí i tah (rychlejší, pro kontrolu)')
ap.add_argument('--ds', type=float, default=0.1, help='největší velikost prvku podél zdi, m')
ap.add_argument('--no_arch', action='store_true', help='zdivo nad IPE bez klenbového působení: nad světlostí otvoru svislá spára až po věnec, '
                'IPE nese vše nad sebou jako prostý nosník (předpoklad ručního výpočtu, pro zdivo pod konci IPE nepříznivější)')
ap.add_argument('--variant', default='', choices=['', 'hs_pad18', 'hs_pad2', 'hs_col', 'k_pad2', 'k_col', 'k_col3'],
                help='úprava proti návrhu: hs_pad18 = patka za HS 1,8 m, hs_pad2 = patka za HS na dvě řady (10. a 11.), '
                     'hs_col = ŽB sloupek 250 v ostění HS od desky po IPE, k_pad2 = patky O2 a O3 na dvě řady (6. a 7.), '
                     'k_col = ŽB sloupky 250 × 300 pod všemi čtyřmi konci IPE O2 a O3 od desky po patku, k_col3 = jen tři (bez sloupku u O3 k průjezdu)')
ap.add_argument('--bear', default='all', choices=['all', 'third', 'center'],
                help='kde leží reakce konce IPE: all = tuhé lože po celé délce uložení (nosník se natočí a reakce se přesune '
                     'k hraně otvoru), third = v třetině uložení od hrany otvoru (trojúhelníkový tlak, běžný ruční předpoklad), '
                     'center = uprostřed uložení (centrovací destička)')
ap.add_argument('--json')
args = ap.parse_args()

# ---------------- Materiál a EC6 ----------------
def fk_of(fb): return 0.8 * fb ** 0.85            # pórobeton, tenkovrstvá malta, ČSN EN 1996-1-1 (3.2)
GM = 2.0                                          # γM, NA ČR, kategorie I, tenkovrstvá malta
T = 0.30
FK = fk_of(args.fb); FD = FK * 1000 / GM          # kPa
E_M = 1000 * FK * 1000                            # kN/m², E = 1000 fk
E_C = 30e6                                        # beton C20/25–C25/30 (patky, věnec, ŽB roh)
H_WALL = 2.675                                    # deska → věnec
def phi_m(emk, hef=H_WALL, t=T, E_over_fk=1000):   # ČSN EN 1996-1-1, příloha G
    lam = hef / t * math.sqrt(1 / E_over_fk)
    A1 = 1 - 2 * emk / t; u = (lam - 0.063) / (0.73 - 1.17 * emk / t)
    return A1 * math.exp(-u * u / 2)
EMK = max(args.emk, 0.05 * T)
E_INIT = H_WALL / 450                             # počáteční výstřednost
def phi_at(z, e_top):
    """Φ v řezu ve výšce z. Strop tlačí na věnec mimo osu zdi (e_top), moment od něj klesá lineárně k patě (pata kloubově).
    Ve střední části výšky se bere i vzpěr (příloha G), u hlavy a paty Φi = 1 − 2 e / t; vždy e ≥ 0,05 t."""
    e = max(e_top * z / H_WALL + E_INIT, EMK)
    return phi_m(e) if 0.2 * H_WALL < z < 0.8 * H_WALL else 1 - 2 * e / T

# ---------------- Výšky řad ----------------
def ctop(n): return 0.255 + (n - 1) * 0.242       # horní líc n-té řady
Z = [0.0]
for n in range(1, 12):
    z0, z1 = (0 if n == 1 else ctop(n - 1)), ctop(n); Z += [round((z0 + z1) / 2, 4), round(z1, 4)]
Z += [round(2.675 + 0.12, 4), 2.915]              # dolní věnec 2 675–2 915 ve dvou řadách prvků

# ---------------- Zatížení (charakteristická) ----------------
G_PANEL, Q_PANEL = 6.25, 1.5                      # kN/m² stropu: Spiroll 250 3,5 + podlaha 1,35 + podhled 0,2 + příčky 1,2 | užitné
X_K, X_T = 0.237, 8.062                           # středy uložení panelů na zdech k a t
FULL = X_T - X_K
G_KNEE = 4.5                                      # nadezdívka, horní věnec, fasáda, pozednice, kN/m
G_WALL = 2.15                                     # zeď 300 + omítky, kN/m²
G_IPE = 0.61                                      # dvojice IPE 240, kN/m
G_STAIR = 12 / 1.35                               # rezerva pro schodiště na zdi t podél otvoru (12 kN/m návrhově)
FRAME_G = 2.6                                     # vlastní tíha rámu 2U140, kN
L_PASS = 4.6                                      # průjezd: osy uložení IPE 11 700 → 16 300
POSTS = {'R1': (3.66, 4.64), 'R2': (3.565, 4.825)}   # stojky rámů napříč domem (x), krov.html

def roof_from(d):
    """Reakce krovu na 1 m pozednice (víc zatížená strana) a reakce vaznice na rámech, pro varianty krovu."""
    out = {}
    for v in ('strut', 'strut_free'):
        r = d['variants'][v]['react_per_m']; pr = d['variants'][v]['purlin_reac']
        plate = {'G': max(r['G'][s]['plate_v'] for s in 'LR'),
                 'S': max(r[c][s]['plate_v'] for c in ('S', 'Sii', 'Siii') for s in 'LR'),
                 'W': max(r[c][s]['plate_v'] for c in ('W1a', 'W1b') for s in 'LR')}
        cols = {k: {'G': pr[k]['G'], 'S': max(pr[k][c] for c in ('S', 'Sii', 'Siii')), 'W': max(pr[k]['W1a'], pr[k]['W1b'])}
                for k in ('R1', 'R2')}
        out[v] = dict(plate=plate, cols=cols)
    return out
if args.krov:
    KROV = json.load(open(args.krov)); ROOF = roof_from(KROV); SK = KROV['inputs']['sk']
else:   # krov_statika.py, sk 1,0, μ 0,8, vb0 25 m/s, terén II (7. 12. 2026)
    SK = 1.0
    ROOF = {'strut': dict(plate={'G': 5.43, 'S': 2.71, 'W': 1.87},
                          cols={'R1': {'G': 33.2, 'S': 16.6, 'W': 8.9}, 'R2': {'G': 31.7, 'S': 15.8, 'W': 8.1}}),
            'strut_free': dict(plate={'G': 2.66, 'S': 1.67, 'W': 3.80},
                               cols={'R1': {'G': 63.9, 'S': 27.9, 'W': 10.6}, 'R2': {'G': 59.0, 'S': 25.9, 'W': 9.6}})}
VNAME = {'strut': 'krov víc na pozednici', 'strut_free': 'krov víc na vaznici a rámech'}

# ---------------- Zdi ----------------
# openings: hrubé otvory (s0, s1, z0, z1); conc: betonové patky, ŽB roh (s0, s1, z0, z1);
# ipe: dvojice IPE (osa uprostřed z0–z1, uložení bear); sections: (popis, s0, s1, druh, z)
WALLS = {
  'k': dict(
    name='Zeď k (kuchyň, příjezd): okna O2 a O3, pilíř 1,8 m',
    L=11.9,
    openings=[(1.40, 4.40, ctop(4), ctop(7)), (6.20, 9.20, ctop(4), ctop(7))],        # pruh XPS a okno nic nenesou
    ipe=[dict(id='O2', s0=1.15, s1=4.65, z0=ctop(7), z1=ctop(8), bear=[(1.15, 1.40), (4.40, 4.65)]),
         dict(id='O3', s0=5.95, s1=9.45, z0=ctop(7), z1=ctop(8), bear=[(5.95, 6.20), (9.20, 9.45)])],
    conc=[(0.0, 1.40, ctop(6), ctop(7)), (4.40, 6.20, ctop(6), ctop(7)), (9.20, 10.40, ctop(6), ctop(7)),
          (11.50, 11.90, ctop(10), ctop(11))],                                              # + patka pod IPE průjezdu
    # panely: (s0, s1, rozpětí) – 05 končí na VM1 (x ≈ 6 200), 06–07 na VM2 (x ≈ 5 171), zbytek nesou příčky P9 a P7
    panels=[(0.30, 4.445, FULL), (4.445, 5.635, 6.200 - X_K), (5.635, 7.195, 5.171 - X_K), (7.195, 11.60, FULL)],
    stair=None, side='k', frames=[('R1', 3.245, 4.435), ('R2', 9.645, 10.835)], passage=(11.50, 11.90),
    sections=[('pilíř O2–O3', 4.40, 6.20, 'mid', H_WALL / 2),
              ('pás u rohu vlevo od O2', 0.0, 1.40, 'mid', H_WALL / 2),
              ('pás vpravo od O3 až ke konci zdi', 9.20, 11.90, 'mid', H_WALL / 2),
              ('pod patkou přes pilíř O2–O3', 4.40, 6.20, 'pad', ctop(6)),
              ('pod patkou O2 vlevo', 0.0, 1.40, 'pad', ctop(6)),
              ('pod patkou O3 vpravo', 9.20, 10.40, 'pad', ctop(6)),
              ('pod patkou IPE průjezdu', 11.50, 11.90, 'pad', ctop(10)),
              ('zeď pod okny (4. řada)', 0.0, 11.90, 'run', ctop(4) - 0.06),
              ('pata zdi (1. řada)', 0.0, 11.90, 'run', 0.06),
              ('pod věncem (11. řada)', 0.0, 11.90, 'run', ctop(11) - 0.06)]),
  't': dict(
    name='Zeď t (terasa): HS 3,17 m, pilíř za HS, okno O1',
    L=11.9,
    openings=[(0.30, 3.47, 0.0, ctop(11)), (7.98, 9.02, 1.693, ctop(10))],
    ipe=[dict(id='HS', s0=0.135, s1=3.635, z0=ctop(11), z1=2.915, bear=[(0.135, 0.30), (3.47, 3.635)])],
    conc=[(0.0, 0.30, 0.0, ctop(11)), (3.47, 4.67, ctop(10), ctop(11)), (11.50, 11.90, ctop(10), ctop(11))],
    # panely nad otvorem schodiště (s 4 445–7 195) na zeď t nedosahují, místo nich rezerva pro schodiště
    panels=[(0.30, 4.445, FULL), (7.195, 11.60, FULL)],
    stair=(4.445, 7.195), side='t', frames=[('R1', 3.245, 4.435), ('R2', 9.645, 10.835)], passage=(11.50, 11.90),
    sections=[('pilíř za HS', 3.47, 7.98, 'mid', H_WALL / 2),
              ('pás za O1 až ke konci zdi', 9.02, 11.90, 'mid', H_WALL / 2),
              ('pod patkou HS (11. řada)', 3.47, 4.67, 'pad', ctop(10)),
              ('pod patkou IPE průjezdu', 11.50, 11.90, 'pad', ctop(10)),
              ('pod uložením NS 140 u O1', 7.80, 9.20, 'bear', ctop(10)),
              ('pod oknem O1 a pilíř (5. řada)', 3.47, 11.90, 'run', ctop(5) - 0.06),
              ('pata zdi (1. řada)', 3.47, 11.90, 'run', 0.06),
              ('pod věncem (11. řada)', 3.47, 11.90, 'run', ctop(11) - 0.06)]),
}

def bear_target(p, b0, b1):
    """Bod, kde leží reakce konce IPE při --bear third/center (hrana uložení u otvoru → 1/3 nebo 1/2 délky uložení)."""
    pm = (p['s0'] + p['s1']) / 2; inner, out = (b1, b0) if b1 < pm else (b0, b1)
    return round(inner + (out - inner) * (1 / 3 if args.bear == 'third' else 1 / 2), 4)

def grid(spec):
    """Souřadnice uzlů podél zdi: hrany otvorů, patek, uložení, panelů a rámů + dělení na prvky ≤ ds."""
    br = {0.0, spec['L']}
    for o in spec['openings'] + spec['conc']: br |= {o[0], o[1]}
    for p in spec['ipe']:
        br |= {p['s0'], p['s1']} | {b for bb in p['bear'] for b in bb}
        if args.bear != 'all': br |= {bear_target(p, *bb) for bb in p['bear']}
    for s0, s1, _ in spec['panels']: br |= {s0, s1}
    for _, s0, s1 in spec['frames']: br |= {s0, s1}
    for sec in spec['sections']: br |= {sec[1], sec[2]}
    if spec['stair']: br |= set(spec['stair'])
    br = sorted({round(b, 4) for b in br}); S = [br[0]]
    for a, b in zip(br, br[1:]):
        n = max(1, math.ceil((b - a) / args.ds - 1e-9)); S += [round(a + (b - a) * k / n, 4) for k in range(1, n + 1)]
    return S

# kombinace ČSN EN 1990 6.10a/b (NA ČR): ψ0 užitné 0,7, sníh 0,5, vítr 0,6
GA, GB = 1.35, 0.85 * 1.35
ULS = {'6.10a': {'G': GA, 'Q': 1.05, 'S': 0.75, 'W': 0.9},
       '6.10b užitné': {'G': GB, 'Q': 1.5, 'S': 0.75, 'W': 0.9},
       '6.10b sníh': {'G': GB, 'S': 1.5, 'Q': 1.05, 'W': 0.9},
       '6.10b vítr': {'G': GB, 'W': 1.5, 'Q': 1.05, 'S': 0.75}}

def e_top_of(f, rf):
    """Výstřednost zatížení pod věncem: reakce panelů na rameni --ef proti všemu, co na zeď shora působí (na 1 m běžné zdi)."""
    pan = (f['G'] * G_PANEL + f['Q'] * Q_PANEL) * FULL / 2
    oth = f['G'] * (G_KNEE + 25 * T * 0.24 + rf['plate']['G']) + f['S'] * rf['plate']['S'] + f['W'] * rf['plate']['W']
    return pan * args.ef / (pan + oth)
ETOP = {f'{name} · {v}': e_top_of(f, rf) for v, rf in ROOF.items() for name, f in ULS.items()}

def build(spec):
    m = FEModel3D()
    m.add_material('aac', E=E_M, G=E_M / 2.4, nu=0.2, rho=5.5)
    m.add_material('conc', E=E_C, G=E_C / 2.4, nu=0.2, rho=25)
    m.add_material('steel', E=210e6, G=81e6, nu=0.3, rho=78.5)
    m.add_section('ipe2', A=2 * 39.1e-4, Iy=2 * 284e-8, Iz=2 * 3892e-8, J=2 * 12.9e-8)
    m.add_section('link', A=0.01, Iy=1e-4, Iz=1e-4, J=1e-4)
    L = spec['L']; S = grid(spec); ns = len(S) - 1; SI = {s: i for i, s in enumerate(S)}
    inside = lambda s, z, box: box[0] - 1e-6 <= s <= box[1] + 1e-6 and box[2] - 1e-6 <= z <= box[3] + 1e-6
    # bez klenby: zdivo a věnec nad celou délkou IPE vynechané, jejich tíha i zatížení shora jdou přímo na nosník,
    # takže IPE je prostý nosník a nemůže se opřít konci do zdiva nad sebou (to by v lineárním modelu dělalo falešné vetknutí)
    slots = {p['id']: (p['s0'], p['s1'], p['z1'], 2.915) for p in spec['ipe'] if p['z1'] < H_WALL} if args.no_arch else {}
    used = set(); quads = {}
    for i in range(ns):
        for j in range(len(Z) - 1):
            sc, zc = (S[i] + S[i + 1]) / 2, (Z[j] + Z[j + 1]) / 2
            if any(inside(sc, zc, o) for o in spec['openings'] + list(slots.values())): continue
            if any(inside(sc, zc, (p['s0'], p['s1'], p['z0'], p['z1'])) for p in spec['ipe']): continue
            mat = 'conc' if zc > H_WALL or any(inside(sc, zc, c) for c in spec['conc']) else 'aac'
            nodes = [(i, j), (i + 1, j), (i + 1, j + 1), (i, j + 1)]
            for a, b in nodes:
                if (a, b) not in used: m.add_node(f'n{a}_{b}', S[a], Z[b], 0); used.add((a, b))
            qn = f'q{i}_{j}'; m.add_quad(qn, *[f'n{a}_{b}' for a, b in nodes], T, mat); quads[qn] = (i, j, mat)
    jz = {round(z, 4): j for j, z in enumerate(Z)}
    links = []; beam_top = {}
    for p in spec['ipe']:
        zc = (p['z0'] + p['z1']) / 2; i0, i1 = SI[round(p['s0'], 4)], SI[round(p['s1'], 4)]; prev = None
        ju, jd = jz[round(p['z1'], 4)], jz[round(p['z0'], 4)]
        bear_nodes = set()
        for b0, b1 in p['bear']:
            inb = [i for i in range(i0, i1 + 1) if b0 - 1e-6 <= S[i] <= b1 + 1e-6]
            if args.bear == 'all': bear_nodes |= set(inb); continue
            bear_nodes.add(SI[bear_target(p, b0, b1)])
        for i in range(i0, i1 + 1):
            nn = f"b{p['id']}_{i}"; m.add_node(nn, S[i], zc, 0)
            if prev: m.add_member(f"e{p['id']}_{i}", prev, nn, 'steel', 'ipe2')
            prev = nn
            if (i, ju) in used and p['id'] not in slots and p['z1'] < H_WALL:      # zdivo nad nosníkem na něm leží
                ln = f"lu{p['id']}_{i}"; m.add_member(ln, nn, f'n{i}_{ju}', 'steel', 'link', comp_only=not args.linear)
                m.def_releases(ln, Rzi=True, Rzj=True); links.append((ln, p['id'], 'up', S[i]))
            else:
                beam_top[i] = nn       # nosník ve věnci: zatížení shora jde přímo na něj
            if i in bear_nodes:
                ln = f"ld{p['id']}_{i}"; m.add_member(ln, f'n{i}_{jd}', nn, 'steel', 'link', comp_only=not args.linear)
                m.def_releases(ln, Rzi=True, Rzj=True); links.append((ln, p['id'], 'dn', S[i]))
        m.def_support(f"b{p['id']}_{i0}", support_DX=True)   # jedna vodorovná vazba (tření v loži)
    for n in m.nodes:
        mesh = n.startswith('n'); base = mesh and m.nodes[n].Y < 1e-6
        m.def_support(n, support_DX=base or (not mesh and m.nodes[n].support_DX), support_DY=base, support_DZ=True,
                      support_RX=True, support_RY=True, support_RZ=mesh)

    def nl(node, P, case):
        if abs(P) > 1e-12: m.add_node_load(node, 'FY', -P, case=case)
    # vlastní tíha
    for qn, (i, j, mat) in quads.items():
        w = (S[i + 1] - S[i]) * (Z[j + 1] - Z[j]) * (25 * T if mat == 'conc' else G_WALL)
        for a, b in ((i, j), (i + 1, j), (i + 1, j + 1), (i, j + 1)): nl(f'n{a}_{b}', w / 4, 'G')
    for p in spec['ipe']:
        i0, i1 = SI[round(p['s0'], 4)], SI[round(p['s1'], 4)]
        for i in range(i0, i1 + 1): nl(f"b{p['id']}_{i}", G_IPE * (S[min(i + 1, i1)] - S[max(i - 1, i0)]) / 2, 'G')
    for pid, (a, b, z1, _) in slots.items():   # vynechané zdivo a věnec nad IPE: jejich tíha jde rovnou na nosník
        g = G_WALL * (H_WALL - z1) + 25 * T * (2.915 - H_WALL); ia, ib = SI[round(a, 4)], SI[round(b, 4)]
        for i in range(ia, ib + 1):
            nl(f"b{pid}_{i}", g * (S[min(i + 1, ib)] - S[max(i - 1, ia)]) / 2, 'G')
    # liniová zatížení na horní líc věnce (nebo na nosník ve věnci)
    jt = len(Z) - 1
    def top(i):
        return f'n{i}_{jt}' if (i, jt) in used else beam_top[i]
    def line(s0, s1, w, case):
        for i in range(ns + 1):
            a = max((S[i - 1] + S[i]) / 2 if i else 0, s0); b = min((S[i] + S[i + 1]) / 2 if i < ns else L, s1)
            if b > a: nl(top(i), w * (b - a), case)
    for s0, s1, span in spec['panels']:
        line(s0, s1, G_PANEL * span / 2, 'G'); line(s0, s1, Q_PANEL * span / 2, 'Q')
    if spec['stair']: line(*spec['stair'], G_STAIR, 'G')
    line(0, L, G_KNEE, 'G')
    for v, rf in ROOF.items():
        line(0, L, rf['plate']['G'], 'G_' + v); line(0, L, rf['plate']['S'], 'S_' + v); line(0, L, rf['plate']['W'], 'W_' + v)
        for fid, s0, s1 in spec['frames']:
            share = sum((X_T - x if spec['side'] == 'k' else x - X_K) / FULL for x in POSTS[fid]) / 2   # podíl rámu na tuto zeď
            for c in 'GSW':
                P = rf['cols'][fid][c] * share + (FRAME_G * share if c == 'G' else 0)
                line(s0, s1, P / (s1 - s0), c + '_' + v)
        if spec['passage']:      # konec IPE průjezdu: nadezdívka, IPE a krov na polovině rozpětí
            s0, s1 = spec['passage']
            for c in 'GSW':
                P = (rf['plate'][c] + (G_KNEE + G_IPE if c == 'G' else 0)) * L_PASS / 2
                line(s0, s1, P / (s1 - s0), c + '_' + v)
    combos = {}
    for v in ROOF:
        for name, f in ULS.items():
            cn = f'{name} · {v}'
            m.add_load_combo(cn, {'G': f['G'], 'Q': f['Q'], 'G_' + v: f['G'], 'S_' + v: f['S'], 'W_' + v: f['W']}); combos[cn] = v
        m.add_load_combo(f'SLS · {v}', {'G': 1, 'Q': 1, 'G_' + v: 1, 'S_' + v: 1, 'W_' + v: 0.6})
    return m, S, SI, quads, links, combos

spec = WALLS[args.wall]
if args.variant.startswith('hs_'):
    assert args.wall == 't'
    c = spec['conc']
    if args.variant == 'hs_pad18': c[1] = (3.47, 5.27, ctop(10), ctop(11)); spec['sections'][2] = ('pod patkou HS (11. řada)', 3.47, 5.27, 'pad', ctop(10))
    if args.variant == 'hs_pad2': c[1] = (3.47, 4.67, ctop(9), ctop(11)); spec['sections'][2] = ('pod patkou HS (10. a 11. řada)', 3.47, 4.67, 'pad', ctop(9))
    if args.variant == 'hs_col':
        c.append((3.47, 3.72, 0.0, ctop(10))); spec['sections'][2] = ('pod patkou HS vedle sloupku', 3.72, 4.67, 'pad', ctop(10))
        spec['sections'][0] = ('pilíř za HS bez sloupku', 3.72, 7.98, 'mid', H_WALL / 2)
    spec['name'] += f' · úprava {args.variant}'
if args.variant in ('k_col', 'k_col3'):
    assert args.wall == 'k'
    four = args.variant == 'k_col'
    spec['conc'] += [(1.15, 1.40, 0.0, ctop(6)), (4.40, 4.65, 0.0, ctop(6)), (5.95, 6.20, 0.0, ctop(6))] + ([(9.20, 9.45, 0.0, ctop(6))] if four else [])
    spec['sections'] = [('pilíř O2–O3 mezi sloupky', 4.65, 5.95, 'mid', H_WALL / 2), ('pás u rohu vlevo od sloupku O2', 0.0, 1.15, 'mid', H_WALL / 2),
                        ('pás za sloupkem O3 až ke konci zdi', 9.45, 11.90, 'mid', H_WALL / 2) if four else ('pás vpravo od O3 až ke konci zdi', 9.20, 11.90, 'mid', H_WALL / 2),
                        ('pod patkou přes pilíř, mezi sloupky', 4.65, 5.95, 'pad', ctop(6)), ('pod patkou O2 vlevo od sloupku', 0.0, 1.15, 'pad', ctop(6)),
                        ('pod patkou O3 za sloupkem', 9.45, 10.40, 'pad', ctop(6)) if four else ('pod patkou O3 vpravo', 9.20, 10.40, 'pad', ctop(6))] + spec['sections'][6:]
    spec['name'] += ' · ŽB sloupky pod ' + ('všemi čtyřmi konci IPE' if four else 'třemi konci IPE (O2 u rohu a pilíř)')
if args.variant == 'k_pad2':
    assert args.wall == 'k'
    spec['conc'] = [(a, b, ctop(5) if z0 == ctop(6) else z0, z1) for a, b, z0, z1 in spec['conc']]
    # polovina výšky (1,34 m) je teď v betonu, pilíře se posuzují v 5. řadě těsně pod patkou (pořád ve střední části výšky, Φm)
    spec['sections'] = [(l, a, b, k, ctop(5) if k == 'pad' and z == ctop(6) else (ctop(5) - 0.06 if k == 'mid' else z))
                        for l, a, b, k, z in spec['sections']]
    spec['name'] += ' · patky O2 a O3 na dvě řady'
# osa IPE nesmí ležet na uzlech sítě (PyNite by konec nosníku spojil se zdivem), řada s IPE má proto jen jeden prvek na výšku
Z[:] = [z for z in Z if not any(abs(z - (p['z0'] + p['z1']) / 2) < 1e-4 for p in spec['ipe'])]
t0 = time.time()
m, S, SI, quads, links, COMBOS = build(spec)
if args.linear: m.analyze_linear(log=False, check_stability=False)
else: m.analyze(log=False, check_stability=False, max_iter=30)
print(f'{spec["name"]}: {len(quads)} prvků, {len(m.nodes)} uzlů, výpočet {time.time() - t0:.0f} s; sníh sk {SK}')
ET = max(ETOP.values()); PH = [phi_at(z, ET) for z in (H_WALL - 0.06, H_WALL / 2, 0.06)]
print(f'SOLBET fb {args.fb} → fk {FK:.3f} N/mm², fd {FD/1000:.3f} N/mm²; strop tlačí {args.ef*1000:.0f} mm od osy zdi → výstřednost pod věncem'
      f' {min(ETOP.values())*1000:.0f}–{ET*1000:.0f} mm; Φ pod věncem {PH[0]:.2f}, v polovině výšky {PH[1]:.2f}, u paty {PH[2]:.2f};'
      f' N_Rd {PH[0]*T*FD:.0f} / {PH[1]*T*FD:.0f} / {PH[2]*T*FD:.0f} kN/m, pod patkou 1,5 fd = {1.5*FD/1000:.2f} N/mm²')

# ---------------- Kontrola rovnováhy ----------------
def applied_fy(c, base_only=False):
    f = m.load_combos[c].factors; tot = 0.0
    for n, nd in m.nodes.items():
        if base_only and not (n.startswith('n') and nd.Y < 1e-6): continue
        tot += sum(P * f.get(case, 0) for d, P, case in nd.NodeLoads if d == 'FY')
    return tot
eq = {}
for c in COMBOS:
    ry = sum(float(m.quads[qn].F(c)[k, 0]) for qn, (i, j, mat) in quads.items() if j == 0 for k in (1, 7)) - applied_fy(c, True)
    eq[c] = (-applied_fy(c), ry)
worst_eq = max(eq.items(), key=lambda kv: kv[1][0])
print(f'  rovnováha: největší zatížení {worst_eq[1][0]:.1f} kN [{worst_eq[0]}] = reakce v patě {worst_eq[1][1]:.1f} kN;'
      f' největší rozdíl ze všech kombinací {max(abs(a - b) for a, b in eq.values()):.2f} kN')
tens = [(m.members[ln].axial(0.01, c), ln) for ln, *_ in links for c in COMBOS]
print(f'  spojky IPE–zdivo: nejmenší síla {min(tens)[0]:.2f} kN (záporná = tah; {"lineárně" if args.linear else "spojky jen v tlaku"})')

# ---------------- Řezy ----------------
rows = {}
for qn, (i, j, mat) in quads.items(): rows.setdefault(j, {})[i] = qn
def row_below(z):        # řada prvků, jejíž horní hrana je z (styk s patkou)
    return min(range(len(Z) - 1), key=lambda j: abs(Z[j + 1] - z))
def row_at(z):
    return min(range(len(Z) - 1), key=lambda j: abs((Z[j] + Z[j + 1]) / 2 - z))
def sig_y(qn, c, eta=0.0):
    return -float(m.quads[qn].membrane(0, eta, True, c)[1][0])     # svislý tlak kladně, kPa
def window_max(vals, s0, s1, W):
    """Největší průměr σ na úseku délky W uvnitř s0–s1 (vals = [(sa, sb, σ)] po prvcích)."""
    best = (-1e9, None)
    pts = sorted({v[0] for v in vals} | {v[1] - W for v in vals})
    for a in pts:
        a = min(max(a, s0), s1 - W); b = a + W
        tot = sum(sg * max(0, min(sb, b) - max(sa, a)) for sa, sb, sg in vals)
        if tot / W > best[0]: best = (tot / W, (a + b) / 2)
    return best
res = []
for label, s0, s1, kind, z in spec['sections']:
    j = row_below(z) if kind in ('pad', 'bear') else row_at(z); eta = 1.0 if kind in ('pad', 'bear') else 0.0
    best = None
    for c in COMBOS:
        vals = [(S[i], S[i + 1], sig_y(qn, c, eta)) for i, qn in rows[j].items()
                if s0 - 1e-6 <= (S[i] + S[i + 1]) / 2 <= s1 + 1e-6 and quads[qn][2] != 'conc']
        if not vals: continue
        Ltot = sum(b - a for a, b, _ in vals)
        N = sum(sg * (b - a) for a, b, sg in vals) * T
        pk = max(vals, key=lambda v: v[2])
        r = dict(label=label, kind=kind, combo=c, z=(Z[j] + Z[j + 1]) / 2 if eta == 0 else Z[j + 1], s0=s0, s1=s1,
                 N=N, n_avg=N / Ltot, peak=pk[2], s_peak=(pk[0] + pk[1]) / 2)
        if kind == 'mid':
            sbar = sum(sg * (b - a) * (a + b) / 2 for a, b, sg in vals) * T / N
            e = abs(sbar - (s0 + s1) / 2); Lef = (s1 - s0) - 2 * e
            phi = phi_at(r['z'], ETOP[c])
            r.update(e=e, Lef=Lef, sbar=sbar, phi=phi, u=N / (phi * FD * T * Lef))
        elif kind == 'pad':
            w, sw = window_max(vals, s0, s1, 0.25)
            r.update(sig_w=w, s_w=sw, u=w / (1.5 * FD), u_avg=N / T / Ltot / FD)
        elif kind == 'bear':
            parts = [(a, b) for a, b in ((s0, s0 + 0.18), (s1 - 0.18, s1))]
            w = max(sum(sg * max(0, min(sb, b) - max(sa, a)) for sa, sb, sg in vals) / 0.18 for a, b in parts)
            r.update(sig_w=w, u=w / FD)
        else:
            phi = phi_at(r['z'], ETOP[c])
            w, sw = window_max(vals, s0, s1, 1.0)
            r.update(sig_w=w, s_w=sw, phi=phi, u=w * T / (phi * FD * T))
        if best is None or r['u'] > best['u']: best = r
    if best: res.append(best)

print('\nposudky (návrh, nejhorší kombinace a varianta krovu):')
for r in res:
    head = f"  {r['label']:34s} {r['u']*100:4.0f} %  [{r['combo']}]"
    if r['kind'] == 'mid':
        print(head + f"  N {r['N']:.0f} kN na {r['s1']-r['s0']:.2f} m ({r['n_avg']:.0f} kN/m), výstřednost v rovině {r['e']*1000:.0f} mm"
              f" → účinná délka {r['Lef']:.2f} m, Φ {r['phi']:.2f}; špička u kraje {r['peak']*T:.0f} kN/m (s {r['s_peak']:.2f})")
    elif r['kind'] == 'pad':
        print(head + f"  tlak na styku {r['sig_w']/1000:.2f} N/mm² (průměr na 250 mm u s {r['s_w']:.2f}), průměr pod celou patkou"
              f" {r['n_avg']/T/1000:.2f} N/mm² = {r['u_avg']*100:.0f} % fd; špička prvku {r['peak']/1000:.2f}")
    elif r['kind'] == 'bear':
        print(head + f"  tlak pod uložením 180 mm {r['sig_w']/1000:.2f} N/mm² proti fd (β = 1)")
    else:
        print(head + f"  nejvíc {r['sig_w']*T:.0f} kN/m na 1 m kolem s {r['s_w']:.2f} (Φ {r['phi']:.2f}), průměr {r['n_avg']:.0f} kN/m")

# tah ve zdivu (lineární model zdivo v tahu nevylučuje)
tmax = (0,)
for qn, (i, j, mat) in quads.items():
    if mat != 'aac': continue
    for c in COMBOS:
        sx, sy, txy = [float(v[0]) for v in m.quads[qn].membrane(0, 0, True, c)]
        s1p = (sx + sy) / 2 + math.hypot((sx - sy) / 2, txy)
        if s1p > tmax[0]: tmax = (s1p, (S[i] + S[i + 1]) / 2, (Z[j] + Z[j + 1]) / 2, c)
if tmax[0] > 0:
    print(f'  největší tah ve zdivu (hlavní napětí) {tmax[0]/1000:.2f} N/mm² u s {tmax[1]:.2f}, z {tmax[2]:.2f} [{tmax[3]}]')

# ---------------- IPE ----------------
print('\nIPE: reakce konců (návrh), moment, průhyb')
ipe_out = {}
for p in spec['ipe']:
    i0, i1 = SI[round(p['s0'], 4)], SI[round(p['s1'], 4)]; mid = (p['s0'] + p['s1']) / 2
    best = None
    for c in COMBOS:
        lf = [(s, m.members[ln].axial(0.01, c)) for ln, pid, d, s in links if pid == p['id'] and d == 'dn']
        left = sum(f for s, f in lf if s < mid); right = sum(f for s, f in lf if s > mid)
        cl = sum(f * s for s, f in lf if s < mid) / max(left, 1e-9); cr = sum(f * s for s, f in lf if s > mid) / max(right, 1e-9)
        M = max(max(abs(m.members[e].max_moment('Mz', c)), abs(m.members[e].min_moment('Mz', c)))
                for e in m.members if e.startswith(f"e{p['id']}_"))
        if best is None or left + right > best[0] + best[1]: best = (left, right, M, c, cl, cr)
    Mmax = max(max(max(abs(m.members[e].max_moment('Mz', c)), abs(m.members[e].min_moment('Mz', c)))
                   for e in m.members if e.startswith(f"e{p['id']}_")) for c in COMBOS)
    w = max(-m.nodes[f"b{p['id']}_{i}"].DY[c] for i in range(i0, i1 + 1) for c in m.load_combos if c.startswith('SLS'))
    w_rel = w - max(-m.nodes[f"b{p['id']}_{i}"].DY[c] for i in (i0, i1) for c in m.load_combos if c.startswith('SLS'))
    MRd = 2 * 366.6e-6 * 235e3   # 2× IPE 240, Wpl,y 366,6 cm³
    print(f"  {p['id']}: levý {best[0]:.0f} kN, pravý {best[1]:.0f} kN [{best[3]}]; M_Ed {Mmax:.1f} kNm / M_pl,Rd {MRd:.0f} kNm"
          f"{'' if args.no_arch else ' (zdivo nad ním spolupůsobí jako klenba)'}; průhyb proti koncům {w_rel*1000:.1f} mm = L/{(p['s1']-p['s0'])/max(w_rel,1e-9):.0f}")
    print(f"      těžiště reakce: levý konec s {best[4]:.3f} (uložení {p['bear'][0][0]:.3f}–{p['bear'][0][1]:.3f}), pravý s {best[5]:.3f}"
          f" (uložení {p['bear'][1][0]:.3f}–{p['bear'][1][1]:.3f})")
    ipe_out[p['id']] = dict(left=best[0], right=best[1], combo=best[3], M=Mmax, w=w_rel, s_left=best[4], s_right=best[5])

# ---------------- Jiné zdivo (posudky se mění zhruba s 1 / fk, roznesení tlaku skoro ne) ----------------
mats = [('SOLBET 500 (fb 2,5)', fk_of(2.5)), ('SOLBET 600 (fb 3,0)', fk_of(3.0)), ('Ytong fk 2,6 z výkresů DSP', 2.6), ('Ytong Standard fk 1,5', 1.5)]
print('\njiné zdivo, nejhorší řezy: ' + '; '.join(f"{n}: " + ', '.join(f"{r['u']*FK/fk*100:.0f} %" for r in sorted(res, key=lambda r: -r['u'])[:3]) for n, fk in mats))

if args.json:
    json.dump(dict(wall=args.wall, name=spec['name'], sk=SK, fb=args.fb, fk=FK, fd=FD, ef=args.ef, etop=ETOP, emk=EMK, bear=args.bear, no_arch=args.no_arch, variant=args.variant, sections=res, ipe=ipe_out,
                   tension=dict(sig=tmax[0], s=tmax[1], z=tmax[2]) if tmax[0] > 0 else None,
                   mats=[dict(name=n, fk=fk, u=[r['u'] * FK / fk for r in res]) for n, fk in mats],
                   roof=ROOF, nodes=len(m.nodes), quads=len(quads)),
              open(args.json, 'w'), ensure_ascii=False, indent=1)
