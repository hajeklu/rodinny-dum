#!/usr/bin/env python3
"""Orientační statický přepočet krovu z krov.html: prutový model v PyNite + posudky EC5 (dřevo) a EC3 (ocel).

Spuštění:  pip install PyNiteFEA  (node musí být v PATH)
           python3 tools/krov_statika.py [--sk 1.0] [--json out.json]

Není to statický výpočet pro stavbu. Je to podklad pro statika (Ing. Khol), který ho musí ověřit.
Jednotky: m, kN, kN/m, kN/m², MPa jen u pevností.
"""
import argparse, json, math, subprocess
from pathlib import Path
from Pynite import FEModel3D

HERE = Path(__file__).resolve().parent
C45 = 1 / math.sqrt(2)

ap = argparse.ArgumentParser()
ap.add_argument('--sk', type=float, default=1.0, help='charakteristické zatížení sněhem na zemi, kN/m²')
ap.add_argument('--mu', type=float, default=0.8, help='tvarový součinitel; se sněhovými háky min. 0,8 (ČSN EN 1991-1-3, 5.3.2)')
ap.add_argument('--vb0', type=float, default=25.0, help='výchozí základní rychlost větru, m/s')
ap.add_argument('--terrain', default='II', help='kategorie terénu 0, I, II, III, IV')
ap.add_argument('--sc', type=int, default=2, help='třída provozu (2 = větraná půda, 3 = mokré dřevo v první zimě)')
ap.add_argument('--green', type=int, default=1, help='1 = zabudované syrové dřevo, kdef + 1,0 (ČSN EN 1995-1-1, 3.2)')
ap.add_argument('--json', help='uložit výsledky do JSON')
ap.add_argument('--quiet', action='store_true')
args = ap.parse_args()

geo = json.loads(subprocess.check_output(['node', str(HERE / 'krov_geo.js')]))
P, D = geo['P'], geo['D']
mm = lambda v: v / 1000

# ---------------- Geometrie (m), x napříč od líce zdiva strany C, z svisle od horního líce desky, s podél ----------------
W = mm(P['W']); A0 = mm(D['A0']); RT = mm(D['RT'])
B_RAF, H_RAF = mm(P['rafB']), mm(P['rafH'])
X_EAVE = mm(P['eaveX'])                                   # konec krokve u okapu
X_EDGE = mm(P['eaveEdge'])                                # hrana střechy u okapu (pro zóny větru)
X_PLATE = mm(P['plateX'] + P['seatX']) / 2                # střed sedla na pozednici
X_RIDGE = mm(P['W'] / 2 - P['ridgeSeat'] / 2)             # střed uložení na vaznici
X_APEX = W / 2
Z_KL = mm(D['klBot'] + D['klTop']) / 2
X_KL = Z_KL - A0 - RT / 2                                 # osa kleštin protne osu krokve
X_CEIL = 1.60                                             # kraj rovného podhledu (podhled ~5,1 m, krov.html píše asi 4,8)
NOTCH_PERP = mm(P['seatX'] - P['plateX']) * C45           # hloubka zářezu kolmo na krokev (80 mm svisle = 57 mm kolmo)
H_NOTCH = H_RAF - NOTCH_PERP
ROOF_LEN = mm(P['roof1'] - P['roof0'])
H_BLD = mm(D['roofTop']) + 0.2                            # výška hřebene nad terénem (terén ~0,2 m pod deskou)
E10 = min(ROOF_LEN, 2 * H_BLD) / 10                       # šířka okrajových zón F, G, J
L_SPAN = (X_APEX - X_PLATE) / C45                         # rozpětí krokve po sklonu (pozednice – vrchol na vaznici)
H_NOTCH_R = H_RAF - mm(P['ridgeSeat']) * C45                # zářez nad vaznicí (75 mm svisle)
L_CANT = (X_PLATE - X_EAVE) / C45                         # vyložení u okapu po sklonu
L_KL = W - 2 * X_KL
zr = lambda x: A0 + x + RT / 2                            # osa levé krokve

pairs = geo['pairs']
for i, p in enumerate(pairs):
    s = mm(p['s']); p['sm'] = s
    if p['kind'] == 'verge':
        nb = mm(pairs[i + 1]['s']) if i == 0 else mm(pairs[i - 1]['s'])
        edge = mm(P['roof0']) if i == 0 else mm(P['roof1'])
        p['trib'] = abs((s + nb) / 2 - edge)
    else:
        p['trib'] = (mm(pairs[i + 1]['s']) - mm(pairs[i - 1]['s'])) / 2
A_MAX = max(p['trib'] for p in pairs if p['kind'] == 'main')

# ---------------- Zatížení ----------------
G_ROOF = 0.65      # kN/m² šikmé plochy: pálené tašky (Bergamo ~0,55) + latě, kontralatě, fólie, háky
G_LIN = 0.30       # kN/m² šikmé plochy v pokojích: MV mezi krokvemi a pod nimi, rošt, parozábrana, SDK (x 0,06–1,6)
G_CEIL = 0.50      # kN/m² rovného podhledu na kleštinách: SDK, rošt, parozábrana, foukaná MV 300–600, rozvody
GAMMA = 6.0        # kN/m³ dřevo
Q_H = 1.0          # kN bodově uprostřed kleštiny (údržba na studené půdě, kategorie H, psi0 = 0)
S_ROOF = args.mu * args.sk                                # kN/m² půdorysu, Ce = Ct = 1

def qp(vb0, terrain, z):
    z0, zmin = {'0': (0.003, 1), 'I': (0.01, 1), 'II': (0.05, 2), 'III': (0.3, 5), 'IV': (1.0, 10)}[terrain]
    kr = 0.19 * (z0 / 0.05) ** 0.07
    z = max(z, zmin); cr = kr * math.log(z / z0); iv = 1 / math.log(z / z0)
    return (1 + 7 * iv) * 0.5 * 1.25 * (cr * vb0) ** 2 / 1000
QP = qp(args.vb0, args.terrain, H_BLD)
# Sedlová střecha 45°, ČSN EN 1991-1-4 tab. 7.4a/b (cpe,10). Vítr kolmo na hřeben: návětrná F/G +0,7, H +0,6;
# závětrná J −0,3, I −0,2. Vítr podél hřebene, zóna H −0,9 (krajní vazby u štítu v zóně G −1,4).
CPI_MINUS, CPI_PLUS = -0.3, 0.2

# ---------------- Materiály ----------------
CLS = {  # ČSN EN 338:2016, MPa
    'C16': dict(fm=16, ft0=8.5, fc0=17, fc90=2.2, fv=3.2, E=8000, E05=5400, G=500),
    'C18': dict(fm=18, ft0=10, fc0=18, fc90=2.2, fv=3.4, E=9000, E05=6000, G=560),
    'C24': dict(fm=24, ft0=14.5, fc0=21, fc90=2.5, fv=4.0, E=11000, E05=7400, G=690),
}
KMOD = {1: dict(perm=.6, long=.7, med=.8, short=.9), 2: dict(perm=.6, long=.7, med=.8, short=.9),
        3: dict(perm=.5, long=.55, med=.65, short=.7)}[args.sc]
KDEF = {1: .6, 2: .8, 3: 2.0}[args.sc] + (1.0 if args.green else 0.0)
GM_T, KCR = 1.3, 0.67

# ---------------- Kombinace ČSN EN 1990 (6.10a/b, NA ČR), třída trvání podle nejkratšího zatížení ----------------
GA, GB = 1.35, 0.85 * 1.35
def uls_combos():
    c = {'G': ({'G': GA}, 'perm'), 'W': ({'G': GB, 'W1a': 1.5}, 'short'), 'Wcpi+': ({'G': GB, 'W1b': 1.5}, 'short'),
         'QH': ({'G': GB, 'QH': 1.5}, 'short'), 'sání': ({'G': 1.0, 'W2': 1.5}, 'short')}
    for s in ('S', 'Sii', 'Siii'):
        c[s] = ({'G': GB, s: 1.5}, 'med'); c[s + ' a'] = ({'G': GA, s: 0.75}, 'med')
        c[s + '+W'] = ({'G': GB, s: 1.5, 'W1a': 0.9}, 'short'); c[s + '+W a'] = ({'G': GA, s: 0.75, 'W1a': 0.9}, 'short')
        c['W+' + s] = ({'G': GB, 'W1a': 1.5, s: 0.75}, 'short'); c['Wcpi++' + s] = ({'G': GB, 'W1b': 1.5, s: 0.75}, 'short')
    return c
ULS = uls_combos()
CASES = ['G', 'S', 'Sii', 'Siii', 'W1a', 'W1b', 'W2', 'QH']

# ---------------- Model dvojice krokví ----------------
def pair_model(cl, strut, a=1.0, verge=False, free=False, ceil=True, raf_scale=1.0):
    """strut=True: kleštiny jako rozpěra (kloubově na krokve); False: kleštiny jen nesou podhled (zatížení do krokví).
    free=True: pozednice vodorovně volné (věnec na nadezdívce vodorovný tah neudrží, sedlo krokve tah ven nepřenese),
    vodorovnou výslednici převezme vrchol. ceil=False: bez kleštin i bez podhledu (pár u komína).
    raf_scale: násobek zatížení, která patří jedné krokvi (vlastní tíha, čelní prkno); pro reakce na 1 m = 1 / zatěžovací šířka.
    verge=True: štítová krokev za štítem – bez podhledu a izolace, s čelním prknem, vítr bez vnitřního tlaku,
    při větru podél hřebene sání nahoře (zóna G −1,4) i zespodu přesahu (stěna D +0,8)."""
    m = FEModel3D(); c = CLS[cl]
    m.add_material('wood', E=c['E'] * 1e3, G=c['G'] * 1e3, nu=0.3, rho=GAMMA)
    m.add_section('raf', A=B_RAF * H_RAF, Iy=H_RAF * B_RAF ** 3 / 12, Iz=B_RAF * H_RAF ** 3 / 12, J=1e-4)
    m.add_section('kl', A=2 * .06 * .18, Iy=2 * .18 * .06 ** 3 / 12, Iz=2 * .06 * .18 ** 3 / 12, J=1e-5)
    xs = sorted({X_EAVE, X_PLATE, X_EDGE + E10, X_KL, X_CEIL, X_APEX - E10, X_RIDGE})
    side = {}
    for sd, mir in (('L', lambda x: x), ('R', lambda x: W - x)):
        names = []
        for i, x in enumerate(xs):
            n = f'{sd}{i}'; m.add_node(n, mir(x), zr(x), 0); names.append((n, x))
        side[sd] = names
    m.add_node('A', X_APEX, zr(X_APEX), 0)
    mem = {'L': [], 'R': []}
    for sd in 'LR':
        nodes = side[sd] + [('A', X_APEX)]
        for i in range(len(nodes) - 1):
            nm = f'r{sd}{i}'; m.add_member(nm, nodes[i][0], nodes[i + 1][0], 'wood', 'raf')
            mem[sd].append((nm, nodes[i][1], nodes[i + 1][1]))
    m.def_releases(mem['L'][-1][0], Rzj=True)                                   # kloub ve vrcholu
    node_of = {sd: {round(x, 6): n for n, x in side[sd]} for sd in 'LR'}
    kL, kR = node_of['L'][round(X_KL, 6)], node_of['R'][round(X_KL, 6)]
    kl_mem = []
    if strut:
        for n, x in (('K1', X_CEIL), ('Km', X_APEX), ('K2', W - X_CEIL)): m.add_node(n, x, Z_KL, 0)
        seq = [kL, 'K1', 'Km', 'K2', kR]
        for i in range(4):
            nm = f'k{i}'; m.add_member(nm, seq[i], seq[i + 1], 'wood', 'kl'); kl_mem.append(nm)
        m.def_releases('k0', Rzi=True); m.def_releases('k3', Rzj=True)
    for n in m.nodes: m.def_support(n, support_DZ=True, support_RX=True, support_RY=True)
    for sd in 'LR':
        m.def_support(node_of[sd][round(X_PLATE, 6)], not free, True, True, True, True, False)
    # Obě krokve leží na vaznici těsně u vrcholu (sedla 4 075–4 225); podpora je jedna, svislá, ve vrcholovém kloubu.
    # Dvě podpory 75 mm od sebe by vrchol nepravdivě vetkly (vaznice by brala moment jako kroucení).
    m.def_support('A', free, True, True, True, True, False)

    def press(nm, sd, w, case):   # tlak kolmo na plochu (+ dovnitř), kN/m délky prutu
        fx = w * C45 if sd == 'L' else -w * C45
        if abs(w) > 1e-12:
            m.add_member_dist_load(nm, 'FX', fx, fx, case=case); m.add_member_dist_load(nm, 'FY', -w * C45, -w * C45, case=case)
    for sd in 'LR':
        for nm, x0, x1 in mem[sd]:
            xm = (x0 + x1) / 2
            g_r = G_ROOF * a + GAMMA * B_RAF * H_RAF * raf_scale
            m.add_member_dist_load(nm, 'FY', -g_r, -g_r, case='G')
            if X_PLATE <= xm <= X_CEIL and not verge: m.add_member_dist_load(nm, 'FY', -G_LIN * a, -G_LIN * a, case='G')
            if verge: m.add_member_dist_load(nm, 'FY', -0.15 * raf_scale, -0.15 * raf_scale, case='G')   # čelní prkno a oplechování štítu
            sn = S_ROOF * a * C45
            m.add_member_dist_load(nm, 'FY', -sn, -sn, case='S')
            m.add_member_dist_load(nm, 'FY', -sn * (0.5 if sd == 'L' else 1), -sn * (0.5 if sd == 'L' else 1), case='Sii')
            m.add_member_dist_load(nm, 'FY', -sn * (1 if sd == 'L' else 0.5), -sn * (1 if sd == 'L' else 0.5), case='Siii')
            inside = xm > X_PLATE and not verge
            if sd == 'L': cpe = 0.7 if xm < X_EDGE + E10 else 0.6                # návětrná
            else: cpe = -0.3 if xm > X_APEX - E10 else -0.2                     # závětrná (x zrcadlově)
            for case, cpi in (('W1a', CPI_MINUS), ('W1b', CPI_PLUS)):
                press(nm, sd, (cpe - (cpi if inside else 0)) * QP * a, case)
            press(nm, sd, (-2.4 if verge else -0.95 - (CPI_PLUS if inside else 0)) * QP * a, 'W2')   # cpe pro plochu krokve < 10 m²
    p_ceil = G_CEIL * a * (W - 2 * X_CEIL) + GAMMA * 2 * .06 * .18 * L_KL
    if strut:
        for nm in kl_mem:
            m.add_member_dist_load(nm, 'FY', -GAMMA * 2 * .06 * .18, -GAMMA * 2 * .06 * .18, case='G')
            x0, x1 = m.nodes[m.members[nm].i_node.name].X, m.nodes[m.members[nm].j_node.name].X
            if X_CEIL - 1e-6 <= (x0 + x1) / 2 <= W - X_CEIL + 1e-6:
                m.add_member_dist_load(nm, 'FY', -G_CEIL * a, -G_CEIL * a, case='G')
        m.add_node_load('Km', 'FY', -Q_H, case='QH')
    elif not verge and ceil:
        for n in (kL, kR):
            m.add_node_load(n, 'FY', -p_ceil / 2, case='G'); m.add_node_load(n, 'FY', -Q_H / 2, case='QH')
    for c in CASES: m.add_load_combo(c, {c: 1.0})
    for name, (f, _) in ULS.items(): m.add_load_combo('U:' + name, f)
    m.analyze_linear(check_stability=True)
    return m, mem, side, node_of, kl_mem

def sample(member, n=13):
    L = member.L(); return [L * i / (n - 1) for i in range(n)]

# ---------------- Posudky krokve ----------------
def kc(lam_rel, beta=0.2):
    k = 0.5 * (1 + beta * (lam_rel - 0.3) + lam_rel ** 2)
    return min(1.0, 1 / (k + math.sqrt(k * k - lam_rel ** 2)))

def rafter_checks(cl, strut, free=False, ceil=True):
    m, mem, side, node_of, kl_mem = pair_model(cl, strut, A_MAX, free=free, ceil=ceil)
    c = CLS[cl]; A = B_RAF * H_RAF
    lam = L_SPAN / (H_RAF / math.sqrt(12)); lam_rel = lam / math.pi * math.sqrt(c['fc0'] / c['E05'])
    kcy = kc(lam_rel)
    alpha = H_NOTCH / H_RAF; xn = (X_PLATE - mm(P['plateX'])) / C45; h_mm = H_RAF * 1000
    kv = min(1.0, 5 * (1 + 0) / (math.sqrt(h_mm) * (math.sqrt(alpha * (1 - alpha)) + 0.8 * xn / H_RAF * math.sqrt(1 / alpha - alpha ** 2))))
    res = {'kcy': kcy, 'kv': kv}
    worst = {}
    for cname, (f, dur) in ULS.items():
        km = KMOD[dur]; fm = km * c['fm'] / GM_T; fc0 = km * c['fc0'] / GM_T; ft0 = km * c['ft0'] / GM_T; fv = km * c['fv'] / GM_T
        for sd in 'LR':
            for nm, x0, x1 in mem[sd]:
                mb = m.members[nm]
                for t in sample(mb):
                    xg = x0 + (x1 - x0) * t / mb.L()
                    notch = abs(xg - X_PLATE) < 0.045 or xg > X_APEX - 0.08   # zářezy v sedle na pozednici a nad vaznicí
                    h = (H_NOTCH if xg < 1 else H_NOTCH_R) if notch else H_RAF
                    N = mb.axial(t, 'U:' + cname); M = mb.moment('Mz', t, 'U:' + cname); V = mb.shear('Fy', t, 'U:' + cname)
                    sm = abs(M) / (B_RAF * h * h / 6) / 1000; sc = max(N, 0) / (B_RAF * h) / 1000; st = max(-N, 0) / (B_RAF * h) / 1000
                    if sc > 0: u_mn = max(sc / (kcy * fc0) + sm / fm, (sc / fc0) ** 2 + sm / fm)
                    else: u_mn = st / ft0 + sm / fm
                    tau = 1.5 * abs(V) / (KCR * B_RAF * h) / 1000
                    u_v = tau / ((kv if notch else 1.0) * fv)
                    for key, u, info in (('ohyb+tlak', u_mn, dict(M=M, N=N, x=xg)), ('smyk', u_v, dict(V=V, x=xg, notch=notch))):
                        if u > worst.get(key, (0,))[0]: worst[key] = (u, cname, sd, info)
        # tlak v sedle na pozednici (krokev pod 45° k vláknům, pozednice kolmo k vláknům)
        for sd in 'LR':
            R = m.nodes[node_of[sd][round(X_PLATE, 6)]].RxnFY['U:' + cname]
            sig = R / (0.08 * B_RAF) / 1000
            f45 = c['fc0'] / (c['fc0'] / c['fc90'] * 0.5 + 0.5) * km / GM_T
            sig_p = R / (0.08 * (B_RAF + 0.06)) / 1000
            for key, u in (('sedlo krokev', sig / f45), ('sedlo pozednice', sig_p / (1.25 * c['fc90'] * km / GM_T))):
                if u > worst.get(key, (0,))[0]: worst[key] = (u, cname, sd, dict(R=R))
    res['uls'] = worst
    # SLS: průhyb kolmo na krokev, relativně ke spojnici pozednice–vaznice; vyložení na konci
    def defl(case):
        out = {}
        for sd in 'LR':
            pts = []
            for nm, x0, x1 in mem[sd]:
                mb = m.members[nm]
                for t in sample(mb, 9):
                    xg = x0 + (x1 - x0) * t / mb.L(); pts.append((xg, -mb.deflection('dy', t, case)))
            pts.sort(); d = dict(pts)
            wp = [w for x, w in pts if abs(x - X_PLATE) < 1e-6][0]; wr = [w for x, w in pts if abs(x - X_APEX) < 1e-6][0]
            span = [(x, w - (wp + (wr - wp) * (x - X_PLATE) / (X_APEX - X_PLATE))) for x, w in pts if X_PLATE <= x <= X_APEX]
            tip = [w for x, w in pts if abs(x - X_EAVE) < 1e-6][0] - wp
            out[sd] = dict(span=span, tip=tip)
        return out
    dG, dS, dW = defl('G'), defl('S'), defl('W1a')
    sls = {}
    for sd in 'LR':
        xs = [x for x, _ in dG[sd]['span']]
        g = [w for _, w in dG[sd]['span']]; s = [w for _, w in dS[sd]['span']]; w_ = [w for _, w in dW[sd]['span']]
        q1 = [max(a + 0.6 * b, b + 0.5 * a) for a, b in zip(s, w_)]
        inst = max(a + b for a, b in zip(g, q1)); fin = max(a * (1 + KDEF) + b for a, b in zip(g, q1))
        fin_g = max(a * (1 + KDEF) for a in g); inst_q = max(q1)
        tq = max(dS[sd]['tip'] + 0.6 * dW[sd]['tip'], dW[sd]['tip'] + 0.5 * dS[sd]['tip'])
        sls[sd] = dict(inst=inst, inst_q=inst_q, fin=fin, fin_g=fin_g, tip_inst=dG[sd]['tip'] + tq,
                       tip_fin=dG[sd]['tip'] * (1 + KDEF) + tq)
    res['sls'] = sls
    # kleštiny
    if strut:
        c_ = CLS[cl]; Ak = 2 * .06 * .18; Wk = 2 * .06 * .18 ** 2 / 6
        lam_k = L_KL / (.18 / math.sqrt(12)); kck = kc(lam_k / math.pi * math.sqrt(c_['fc0'] / c_['E05']))
        wk = (0,); Nmax = (0, '')
        for cname, (f, dur) in ULS.items():
            km = KMOD[dur]; fm = km * c_['fm'] / GM_T; fc0 = km * c_['fc0'] / GM_T; ft0 = km * c_['ft0'] / GM_T
            for nm in kl_mem:
                mb = m.members[nm]
                for t in sample(mb, 9):
                    N = mb.axial(t, 'U:' + cname); M = mb.moment('Mz', t, 'U:' + cname)
                    sm = abs(M) / Wk / 1000; sc = max(N, 0) / Ak / 1000; st = max(-N, 0) / Ak / 1000
                    u = sc / (kck * fc0) + sm / fm if N > 0 else st / ft0 + sm / fm
                    if u > wk[0]: wk = (u, cname, dict(N=N, M=M))
                    if abs(N) > abs(Nmax[0]): Nmax = (N, cname)
        mid = m.members['k1']
        w_mid = lambda case: -(mid.deflection('dy', mid.L(), case)) - (-(m.members['k0'].deflection('dy', 0, case)))
        wg = w_mid('G'); wq = w_mid('QH')
        # vybočení z roviny krovu: každá ze dvou fošen 60 × 180 nese polovinu N; bez bočního držení vzpěrná délka = celá kleština
        lat = {}
        for key, Lb in (('bez držení', L_KL), ('latě po 0,6 m', 0.6)):
            lr = Lb / (.06 / math.sqrt(12)) / math.pi * math.sqrt(c_['fc0'] / c_['E05']); kz = kc(lr); best = (0,)
            for cname, (f, dur) in ULS.items():
                fc0 = KMOD[dur] * c_['fc0'] / GM_T
                Nc = max(max(m.members[nm].axial(t, 'U:' + cname) for t in sample(m.members[nm], 5)) for nm in kl_mem)
                u = (max(Nc, 0) / 2) / (kz * fc0 * .06 * .18 * 1000)
                if u > best[0]: best = (u, cname, Nc, kz)
            lat[key] = best
        res['kl_lat'] = lat
        res['kl'] = dict(u=wk, Nmax=Nmax, kc=kck, w_inst=wg + wq, w_fin=wg * (1 + KDEF) + wq, L=L_KL)
    return res

def reactions(cl, strut, verge, free=False, trib=1.0):
    m1, _, _, nd1, _ = pair_model(cl, strut, 1.0, verge, free=free, raf_scale=1 / trib)
    out = {}
    for case in CASES + ['U:' + n for n in ULS]:
        out[case] = {sd: dict(plate_v=m1.nodes[nd1[sd][round(X_PLATE, 6)]].RxnFY[case],
                              plate_h=m1.nodes[nd1[sd][round(X_PLATE, 6)]].RxnFX[case] * (1 if sd == 'L' else -1),   # + = tlačí pozednici ven
                              ridge=m1.nodes['A'].RxnFY[case] / 2) for sd in 'LR'}
    return out

# ---------------- Vaznice 2U200 (truhlík), spojitý nosník na štítech a rámech R1–R3 ----------------
def purlin(react, react_v):
    E, fy = 210e6, 235e3
    U = dict(A=2 * 32.2e-4, I=2 * 1910e-8, Wel=2 * 191e-6, Wpl=2 * 228e-6, g=2 * 25.3 * 9.81 / 1000)
    sup = [mm(s['s']) for s in geo['supports']]
    pts = sorted({round(v, 4) for v in [mm(P['verge0']), mm(P['verge1'])] + sup + [p['sm'] for p in pairs]})
    m = FEModel3D()
    m.add_material('S235', E=E, G=81e6, nu=0.3, rho=78.5)
    m.add_section('2U200', A=U['A'], Iy=2237e-8, Iz=U['I'], J=1e-5)
    for i, z in enumerate(pts): m.add_node(f'n{i}', 0, 0, z)
    for i in range(len(pts) - 1): m.add_member(f'm{i}', f'n{i}', f'n{i + 1}', 'S235', '2U200')
    for i, z in enumerate(pts):
        m.def_support(f'n{i}', support_DX=True, support_RY=True, support_RZ=True, support_DZ=(i == 0),
                      support_DY=any(abs(z - s) < 1e-4 for s in sup))
    for i in range(len(pts) - 1): m.add_member_dist_load(f'm{i}', 'FY', -U['g'], -U['g'], case='G')
    for p in pairs:
        i = pts.index(round(p['sm'], 4))
        for case in CASES:
            # reakce na vaznici z obou krokví, kladná dolů
            rr = react_v if p['kind'] == 'verge' else react
            r = (rr[case]['L']['ridge'] + rr[case]['R']['ridge']) * p['trib']
            if abs(r) > 1e-9: m.add_node_load(f'n{i}', 'FY', -r, case=case)
    for c in CASES: m.add_load_combo(c, {c: 1.0})
    for name, (f, _) in ULS.items(): m.add_load_combo('U:' + name, f)
    m.add_load_combo('K', {'G': 1, 'S': 1, 'W1a': 0.6}); m.add_load_combo('K2', {'G': 1, 'W1a': 1, 'S': 0.5})
    m.analyze_linear()
    Mmax = (0, ''); Vmax = 0
    for name in ULS:
        for i in range(len(pts) - 1):
            mb = m.members[f'm{i}']
            for t in sample(mb, 5):
                M = mb.moment('Mz', t, 'U:' + name)
                if abs(M) > abs(Mmax[0]): Mmax = (M, name, pts[i] + t)
                Vmax = max(Vmax, abs(mb.shear('Fy', t, 'U:' + name)))
    # průhyb v polích (char. kombinace)
    spans = []
    for a, b in zip(sup[:-1], sup[1:]):
        w = 0
        for i in range(len(pts) - 1):
            if pts[i] >= a - 1e-6 and pts[i + 1] <= b + 1e-6:
                mb = m.members[f'm{i}']
                for t in sample(mb, 5):
                    for k in ('K', 'K2'): w = max(w, -mb.deflection('dy', t, k))
        spans.append(dict(a=a, b=b, L=b - a, w=w))
    reac = {s['id']: {c: m.nodes[f'n{pts.index(round(mm(s["s"]), 4))}'].RxnFY[c] for c in CASES + ['U:' + n for n in ULS]}
            for s in geo['supports']}
    return dict(M=Mmax, V=Vmax, M_Rd_el=U['Wel'] * fy, M_Rd_pl=U['Wpl'] * fy, V_Rd=2 * (0.2 - 2 * .0115) * .0085 * fy / math.sqrt(3),
                spans=spans, reac=reac)

# ---------------- Rámy R1–R3 (staticky určité, ručně) ----------------
def frames(reac):
    fy, E = 235e3, 210e6
    U140 = dict(A=20.4e-4, Iy=605e-8, Iz=62.7e-8, ez=0.0175, b=0.06, W=86.4e-6)
    A = 2 * U140['A']; Wel = 2 * U140['W']; I_min = 2 * (U140['Iz'] + U140['A'] * (U140['b'] - U140['ez']) ** 2)
    i_min = math.sqrt(I_min / A)
    out = {}
    r2 = geo['r2']
    for c in geo['cols']:
        if c['door']:
            xa, xb = mm(3590 + 3730) / 2, mm(4570 + 4710) / 2; z_bar = mm(D['doorHead'] + 10 + 70)
        else:
            xa, xb = mm(sum(r2['posts'][0])) / 2, mm(sum(r2['posts'][1])) / 2; z_bar = mm(D['ceil'] + 10 + 70)
        L = xb - xa; a = X_APEX - xa; b = xb - X_APEX
        Lc = mm(D['ridgeBot']) - (z_bar + 0.07)
        Pd = max(reac[c['id']]['U:' + n] for n in ULS)
        Pk = {k: reac[c['id']][k] for k in ('G', 'S', 'W1a')}
        Md = Pd * a * b / L
        lam_rel = Lc / i_min / (93.9)
        phi = 0.5 * (1 + 0.49 * (lam_rel - 0.2) + lam_rel ** 2); chi = min(1, 1 / (phi + math.sqrt(phi ** 2 - lam_rel ** 2)))
        Nb = chi * A * fy
        g_frame = 2 * 16.0 * 9.81 / 1000 * (2 * (z_bar - mm(P['panelTop'])) + L + Lc)   # 2U140 ~16 kg/m
        Pchar = Pk['G'] + max(Pk['S'] + 0.6 * Pk['W1a'], Pk['W1a'] + 0.5 * Pk['S'])       # charakteristická kombinace
        out[c['id']] = dict(L=L, a=a, b=b, Lc=Lc, Pd=Pd, Pk=Pk, Md=Md, M_Rd=Wel * fy, chi=chi, Nb=Nb,
                            u_bar=Md / (Wel * fy), u_col=Pd / Nb,
                            posts_d=[Pd * b / L + 1.35 * g_frame / 2, Pd * a / L + 1.35 * g_frame / 2],
                            posts_k=[Pchar * b / L + g_frame / 2, Pchar * a / L + g_frame / 2],
                            w_bar=Pchar * L ** 3 / (48 * E * 2 * U140['Iy']))
    return out

# ---------------- Pozednice: vyložení pod štítovou krokví ----------------
def plate_cantilever(cl, react):   # react = reakce štítové krokve na 1 m
    c = CLS[cl]; vp = pairs[0]; arm = -vp['sm']           # od líce štítu (s = 0) ke štítové krokvi
    trib = vp['trib']; Wp = .16 * .14 ** 2 / 6; Ip = .16 * .14 ** 3 / 12; g_pl = GAMMA * .16 * .14
    Pk = {k: max(react[k]['L']['plate_v'], react[k]['R']['plate_v']) * trib for k in CASES}
    Wz = .14 * .16 ** 2 / 6; KM = 0.7
    worst = (0,)
    for name, (f, dur) in ULS.items():
        fmd = KMOD[dur] * c['fm'] / GM_T
        for sd in 'LR':
            # svisle (+ dolů) i vodorovně (+ ven); při sání větru krokev pozednici zvedá a zároveň tlačí ven → šikmý ohyb
            Pv = sum(f.get(k, 0) * react[k][sd]['plate_v'] for k in CASES) * trib
            Ph = sum(f.get(k, 0) * react[k][sd]['plate_h'] for k in CASES) * trib
            My = Pv * arm + f.get('G', 0) * g_pl * (arm + .06) ** 2 / 2; Mz = Ph * arm
            sy, sz = abs(My) / Wp / 1000, abs(Mz) / Wz / 1000
            u = max(sy / fmd + KM * sz / fmd, KM * sy / fmd + sz / fmd)
            if u > worst[0]: worst = (u, name, My, Mz, Pv, Ph)
    Pq = max(Pk['S'] + 0.6 * Pk['W1a'], Pk['W1a'] + 0.5 * Pk['S'])
    w = lambda P_: P_ * arm ** 3 / (3 * c['E'] * 1e3 * Ip)
    return dict(arm=arm, trib=trib, u=worst, Pk=Pk, w_inst=w(Pk['G'] + Pq), w_fin=w(Pk['G']) * (1 + KDEF) + w(Pq))

# ---------------- Běh ----------------
out = dict(inputs=dict(sk=args.sk, mu=args.mu, s=S_ROOF, vb0=args.vb0, terrain=args.terrain, qp=QP, sc=args.sc, kdef=KDEF,
                       a_max=A_MAX, L_span=L_SPAN, L_cant=L_CANT, L_kl=L_KL, x_kl=X_KL, e10=E10, h_notch=H_NOTCH,
                       g_roof=G_ROOF, g_lin=G_LIN, g_ceil=G_CEIL, q_h=Q_H),
           cls={})
# varianty krovu: (kleštiny jako rozpěra, pozednice volné, podhled na kleštinách)
VARIANTS = {'strut': (True, False, True), 'strut_free': (True, True, True), 'nostrut': (False, False, True), 'chimney': (False, False, False)}
VLABEL = {'strut': 'kleštiny jako rozpěra, pozednice drží vodorovně', 'strut_free': 'kleštiny jako rozpěra, pozednice vodorovně volné',
          'nostrut': 'kleštiny jen závěs podhledu', 'chimney': 'pár u komína: bez kleštin a bez podhledu'}
R_main = {v: reactions('C24', VARIANTS[v][0], False, VARIANTS[v][1], A_MAX) for v in ('strut', 'strut_free', 'nostrut')}
R_verge = reactions('C24', False, True, trib=pairs[0]['trib'])
# na vaznici a pozednici bereme ze všech variant větší hodnotu (volné pozednice = nejvíc na vaznici, závěs = nejvíc na pozednici)
react_cons = {k: {sd: {q: max((R_main[v][k][sd][q] for v in R_main), key=abs)
                       for q in ('plate_v', 'plate_h', 'ridge')} for sd in 'LR'} for k in R_main['strut']}
for cl in CLS:
    out['cls'][cl] = dict(rafter={v: rafter_checks(cl, st, fr, ce) for v, (st, fr, ce) in VARIANTS.items()},
                          plate=plate_cantilever(cl, R_verge))
pu = purlin(react_cons, R_verge); out['purlin'] = pu
out['frames'] = frames(pu['reac'])
out['react_per_m'] = react_cons
# konzistentní varianty pro zdi: reakce na pozednici a vaznici ze stejného modelu (obálka by zatížení střechy počítala ~1,3×)
out['variants'] = {v: dict(react_per_m=R_main[v], purlin_reac=purlin(R_main[v], R_verge)['reac']) for v in R_main}
uls_keys = ['U:' + n for n in ULS]
tv = pairs[0]['trib']
out['anchors'] = dict(
    h_out_d=max(react_cons[k][sd]['plate_h'] for k in uls_keys for sd in 'LR') * A_MAX,
    h_in_d=min(react_cons[k][sd]['plate_h'] for k in uls_keys for sd in 'LR') * A_MAX,
    v_min_d=min(react_cons[k][sd]['plate_v'] for k in uls_keys for sd in 'LR') * A_MAX,
    v_max_d=max(react_cons[k][sd]['plate_v'] for k in uls_keys for sd in 'LR') * A_MAX,
    verge_v_min_d=min(R_verge[k][sd]['plate_v'] for k in uls_keys for sd in 'LR') * tv,
    verge_ridge_min_d=min(R_verge[k][sd]['ridge'] * 2 for k in uls_keys for sd in 'L') * tv,
    line_v_k={k: react_cons[k]['L']['plate_v'] for k in CASES}, line_h_k={k: react_cons[k]['L']['plate_h'] for k in CASES})

if not args.quiet:
    I = out['inputs']
    print(f"sníh sk {I['sk']} × μ {I['mu']} = {I['s']:.2f} kN/m² půdorysu · vítr vb0 {I['vb0']} m/s, terén {I['terrain']}, qp {I['qp']:.2f} kN/m²"
          f" · třída provozu {I['sc']}, kdef {I['kdef']:.1f}")
    print(f"krokev: rozteč (zatěžovací šířka) {A_MAX:.3f} m, rozpětí po sklonu {L_SPAN:.3f} m, vyložení {L_CANT:.3f} m, zářez → h {H_NOTCH*1000:.0f} mm;"
          f" kleštiny v x {X_KL:.3f}, délka {L_KL:.2f} m")
    for cl, d in out['cls'].items():
        for v, r in d['rafter'].items():
            u = r['uls']; s = r['sls']
            lim = lambda k: max(s['L'][k], s['R'][k])
            print(f"\n{cl} {VLABEL[v]}  (kc,y {r['kcy']:.2f}, kv {r['kv']:.2f})")
            for k, (val, cn, sd, info) in u.items():
                print(f"  {k:16s} {val*100:5.0f} %  [{cn}, {sd}] " + ', '.join(f'{a}={b:.2f}' if isinstance(b, float) else f'{a}={b}' for a, b in info.items()))
            bad = ' ← NEVYHOVUJE' if lim('inst') > L_SPAN / 300 or lim('fin') > L_SPAN / 200 else ''
            print(f"  průhyb pole: w_inst {lim('inst')*1000:.1f} mm (L/300 = {L_SPAN/300*1000:.1f}), w_inst,Q {lim('inst_q')*1000:.1f},"
                  f" w_fin {lim('fin')*1000:.1f} mm (L/200 = {L_SPAN/200*1000:.1f}, L/250 = {L_SPAN/250*1000:.1f}), z toho stálé dotvarované {lim('fin_g')*1000:.1f}{bad}")
            print(f"  vyložení: w_inst {lim('tip_inst')*1000:.1f} mm, w_fin {lim('tip_fin')*1000:.1f} mm (2L/200 = {2*L_CANT/200*1000:.1f})")
            if 'kl' in r:
                k = r['kl']; print(f"  kleštiny: {k['u'][0]*100:.0f} % [{k['u'][1]}] N {k['u'][2]['N']:.1f} kN, M {k['u'][2]['M']:.2f} kNm;"
                                  f" max |N| {k['Nmax'][0]:.1f} kN [{k['Nmax'][1]}], kc {k['kc']:.2f}; průhyb podhledu w_inst {k['w_inst']*1000:.1f}, w_fin {k['w_fin']*1000:.1f} mm (L/300 = {k['L']/300*1000:.1f})")
                print('  kleštiny z roviny (fošna 60 mm, N/2): ' + '; '.join(f"{key} {b[0]*100:.0f} % (kc {b[3]:.3f}, N {b[2]:.1f} kN)" for key, b in r['kl_lat'].items()))
        p = d['plate']
        print(f"  pozednice vyložení {p['arm']:.2f} m pod štítovou krokví: {p['u'][0]*100:.0f} % [{p['u'][1]}], M svisle {p['u'][2]:.2f} / vodorovně {p['u'][3]:.2f} kNm (P {p['u'][4]:.2f} / {p['u'][5]:.2f} kN),"
              f" průhyb w_inst {p['w_inst']*1000:.1f}, w_fin {p['w_fin']*1000:.1f} mm")
    print(f"\nvaznice 2U200: M_Ed {pu['M'][0]:.1f} kNm [{pu['M'][1]}, s {pu['M'][2]:.2f}] / M_el,Rd {pu['M_Rd_el']:.1f} = {abs(pu['M'][0])/pu['M_Rd_el']*100:.0f} %,"
          f" V_Ed {pu['V']:.1f} / {pu['V_Rd']:.0f} kN")
    for sp in pu['spans']: print(f"  pole {sp['a']:.2f}–{sp['b']:.2f} (L {sp['L']:.2f}): w {sp['w']*1000:.1f} mm = L/{sp['L']/max(sp['w'],1e-9):.0f}")
    for k, f in out['frames'].items():
        print(f"rám {k}: příčel L {f['L']:.2f} (sloup {f['a']:.2f} | {f['b']:.2f}), P_d {f['Pd']:.1f} kN, M_d {f['Md']:.1f} / {f['M_Rd']:.1f} kNm = {f['u_bar']*100:.0f} %,"
              f" sloupek L {f['Lc']:.2f} m χ {f['chi']:.2f} → {f['u_col']*100:.0f} %, stojky na panel d {f['posts_d'][0]:.1f} / {f['posts_d'][1]:.1f} kN,"
              f" char {f['posts_k'][0]:.1f} / {f['posts_k'][1]:.1f} kN, průhyb příčle {f['w_bar']*1000:.1f} mm")
    rk = out['react_per_m']
    print('\nreakce na 1 m šířky (char.), levá | pravá: pozednice svisle (+ dolů) / vodorovně (+ tlačí ven) · vaznice (polovina)')
    for k in CASES:
        print(f"  {k:5s} " + ' | '.join(f"{rk[k][sd]['plate_v']:6.2f} / {rk[k][sd]['plate_h']:6.2f} · {rk[k][sd]['ridge']:6.2f}" for sd in 'LR'))
    an = out['anchors']
    print(f"kotvení na 1 krokev (návrh): vodorovně ven max {an['h_out_d']:.2f} kN, dovnitř {an['h_in_d']:.2f} kN, svisle min {an['v_min_d']:.2f} / max {an['v_max_d']:.2f} kN;"
          f" štítová krokev na pozednici min {an['verge_v_min_d']:.2f} kN, na vaznici min {an['verge_ridge_min_d']:.2f} kN")
    print('vaznice – reakce podpor (char. G / S / W1a, návrh max): ' + '; '.join(
        f"{sid}: {v['G']:.1f} / {v['S']:.1f} / {v['W1a']:.1f}, {max(v['U:'+n] for n in ULS):.1f}" for sid, v in pu['reac'].items()))

if args.json:
    def clean(o):
        if isinstance(o, dict): return {str(k): clean(v) for k, v in o.items()}
        if isinstance(o, (list, tuple)): return [clean(v) for v in o]
        if hasattr(o, 'item'): return o.item()
        return o
    Path(args.json).write_text(json.dumps(clean(out), ensure_ascii=False, indent=1))
