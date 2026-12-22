"""Doplňkové řezy 3D mapy, v09 / D1.3. Spuštění: python3 tools/zatizeni_sten.py (numpy, scipy).
Rovinná napjatost, jednotky m / kN / kPa. Oddělené stěny, bez posouzení únosnosti.
Výstup načítá index.html?zatizeni spolu s původními výsledky pro stěny k, t.
"""
import json
from pathlib import Path
import numpy as np
from scipy.sparse import coo_matrix
from scipy.sparse.linalg import splu

ROOT = Path(__file__).resolve().parents[1]
# Stejné pořadí jako v zatizeni-data.js: 2 × (4 návrhové kombinace), pak 2 × G.
F = np.array([[1.35,1.05,.75,.9],[1.1475,1.5,.75,.9],[1.1475,1.05,1.5,.9],
              [1.1475,1.05,.75,1.5]]*2 + [[1,0,0,0]]*2)
G, Q, S, W = np.tile(F,(2,1)).T
FLOOR = 6.25*G + 1.5*Q
PLATE, RIDGE = [], []
for sk in (1,2):
    roof = json.loads((ROOT/'tools'/f'krov_sk{sk}.0_v2.json').read_text())['variants']
    for i,(g,q,s,w) in enumerate(F):
        v = roof['strut_free' if i in (4,5,6,7,9) else 'strut']
        r = v['react_per_m']
        def plate(cases):
            return max(r[c][side]['plate_v'] for c in cases for side in 'LR')
        PLATE.append(g*plate(['G'])+s*plate(['S','Sii','Siii'])+w*plate(['W1a','W1b']))
        RIDGE.append([g*p['G']+s*max(p['S'],p['Sii'],p['Siii'])+w*max(p['W1a'],p['W1b'])
                      for p in (v['purlin_reac'][j] for j in ('štít A','R3','zadní štít'))])
PLATE = np.array(PLATE)
FRONT, R3, BACK = np.array(RIDGE).T
models = {}
STEP = .105

def grid(knots):
    a=sorted(set(round(v,6) for v in knots))
    return np.array([x for l,r in zip(a,a[1:]) for x in np.linspace(l,r,int(np.ceil((r-l)/STEP-1e-8)),endpoint=False)]+[a[-1]])

def plane(code,label,axis,offset,t,start,end,h,*,level=0,holes=(),bands=(),lines=(),slope=None,
          weight=2.15/.30,partition=False):
    """axis x = délka napříč, s = podél. Zatížení shora (od, do, kN/m).
    Čtyřuzlové obdélníky s integrací 2 × 2, dva posuvy na uzel. Sklony po stupních.
    """
    ux=grid([start,end]+([4.15] if slope is not None and start<4.15<end else [])+[a for b in (*holes,*bands,*lines) for a in b[:2] if start<a<end])
    uy=grid([0,h]+[z for b in (*holes,*bands) for z in b[2:4] if 0<z<h])
    i,j=np.indices((len(ux)-1,len(uy)-1)).reshape(2,-1)
    u=(ux[i]+ux[i+1])/2
    z=(uy[j]+uy[j+1])/2
    def inside(a,b,c,d):
        return (u>a)&(u<b)&(z>c)&(z<d)
    keep=np.ones(len(i),bool)
    for hole in holes:
        keep &= ~inside(*hole)
    if slope is not None:
        keep &= z<np.minimum(slope+u,slope+8.3-u)
    material=np.zeros(len(i),int)
    for a,b,c,d,k in bands:
        material[inside(a,b,c,d)] = k
    i,j,material=i[keep],j[keep],material[keep]
    dx,dy=ux[i+1]-ux[i],uy[j+1]-uy[j]
    idx=np.stack([i,i+1,i+1,i],1)*len(uy)+np.stack([j,j,j+1,j+1],1)
    nodes,inv=np.unique(idx,return_inverse=True)
    nd=inv.reshape(-1,4)
    dofs=(nd[:,:,None]*2+np.arange(2)).reshape(-1,8)
    n=2*len(nodes)
    # Pórobeton, ŽB, ekvivalentní dvojice IPE ve výšce 240 mm, průběžný překlad NS.
    E=np.array([1.743e6,30e6,210e6*(2*3892e-8)/(.3*.24**3/12),1.743e6])[material]
    density=np.array([weight,25,.61/(.24*.3),weight])[material]
    nu=.2
    C=E[:,None,None]/(1-nu**2)*np.array([[1,nu,0],[nu,1,0],[0,0,(1-nu)/2]])
    def B(x,y):
        a,b=np.array([-1,1,1,-1]),np.array([-1,-1,1,1])
        m=np.zeros((len(i),3,8))
        m[:,0,::2]=m[:,2,1::2]=a*(1+y*b)/(2*dx[:,None])
        m[:,1,1::2]=m[:,2,::2]=b*(1+x*a)/(2*dy[:,None])
        return m
    Ke=np.zeros((len(i),8,8))
    gp=np.array([-1,1])/np.sqrt(3)
    for x in gp:
        for y in gp:
            b=B(x,y)
            Ke += (b.transpose(0,2,1)@C@b)*(dx*dy*t/4)[:,None,None]
    K=coo_matrix((Ke.ravel(),(dofs.repeat(8,axis=1).ravel(),np.tile(dofs,(1,8)).ravel())),shape=(n,n)).tocsc()
    load=np.zeros((n,len(G)))
    for col in nd.T:
        np.add.at(load,2*col+1,-(density*dx*dy*t/4)[:,None]*G)
    # Hřeben se do štítu vnáší v horní hraně sloupců po šířce lože.
    top=np.full(len(ux)-1,-1)
    np.maximum.at(top,i,j)
    for a,b,q,*height in lines:
        edge=np.isclose(uy[j+1],height[0]) if height else j==top[i]
        sel=edge&(ux[i]<b-1e-7)&(ux[i+1]>a+1e-7)
        assert abs(sum(dx[sel])-(b-a))<1e-6,(code,a,b)
        for col in (2,3):
            np.add.at(load,2*nd[sel,col]+1,-dx[sel,None]*q/2)
    bottom=np.where(nodes%len(uy)==0)[0]
    free=np.setdiff1d(np.arange(n),np.r_[2*bottom,2*bottom+1])
    U=np.zeros_like(load)
    U[free]=splu(K[free][:,free]).solve(load[free])
    reactions=(K@U-load)[2*bottom+1]
    total=-load[1::2].sum(0)
    err=np.max(abs(reactions.sum(0)-total))
    x=ux[nodes//len(uy)]
    moment=np.max(abs(x[bottom]@reactions+x@load[1::2]))
    assert err<1e-5 and moment<1e-4 and np.isfinite(U).all(),(code,err,moment)
    sigma=-(C@B(0,0)@U[dofs])[:,1,:]
    # Pole samostatných stěn z příček se opakuje jen se součinitelem G.
    only_g=np.allclose(sigma,sigma[:,-1,None]*G)
    sv=sigma[:,[-1]] if only_g else sigma
    spans=[]
    for a,b in zip(ux,ux[1:]):
        if any(c<(a+b)/2<d and z0==0 for c,d,z0,z1 in holes):continue
        if spans and abs(spans[-1][1]-a)<1e-6:spans[-1][1]=b
        else:spans.append([a,b])
    bars=[]
    for a,b in spans:
        count=int(np.ceil((b-a)/.5-1e-8))
        pts=np.linspace(a,b,count+1)
        mask=(x[bottom]>=a-1e-7)&(x[bottom]<=b+1e-7)
        xx=x[bottom][mask]
        mids=np.r_[a,(xx[1:]+xx[:-1])/2,b]
        for lo,hi in zip(pts,pts[1:]):
            weights=np.maximum(0,np.minimum(mids[1:],hi)-np.maximum(mids[:-1],lo))/np.diff(mids)
            bars.append([lo,hi,*(weights@reactions[mask]/(hi-lo))])
    assert np.max(abs(sum((r[1]-r[0])*np.array(r[2:]) for r in bars)-total))<1e-5
    models[code]=dict(label=label,axis=axis,offset=offset,t=t,level=level,partition=partition,
        x=ux.round(6).tolist(),z=uy.round(6).tolist(),slope=slope,g=bool(only_g),
        cells=[[int(a),int(b),int(k),*v] for a,b,k,v in zip(i,j,material,np.round(sv,2).tolist())],
        bars=np.array(bars).round(5).tolist(),total=total.round(4).tolist(),error=float(err))
    print('%-5s %4d prvků  max %8.2f kPa  max Σ %7.2f kN  Δ %.2g kN'%(code,len(i),sigma.max(),total.max(),err))

# Příčné stěny D a E. Pole B je prostě uložené v osách 11.85 a 16.15,
# pole C v 16.35 a 18.25. Zatížení včetně přesahů panelů, bez dvojího přičtení vlastní tíhy.
R3frac=(16.15-14.205)/4.3
def passage(left):
    frac=R3frac if left else 1-R3frac
    out=[]
    for a,b in ((.205,1.395),(1.405,2.595),(2.605,3.795),(3.805,4.995),(5.005,6.195),(6.205,7.395),(7.405,8.095)):
        leg=(R3+2.6*G)*.5*frac if a in (2.605,3.805) else 0
        out.append((a,b,2.2*FLOOR+leg/(b-a)))
    return out
# V poli IP místo dutinového panelu 250 mm plného betonu.
plant=[(a,b,FLOOR) for a,b in ((.205,1.395),(1.405,2.595),(2.605,3.295),(5.005,5.695),(5.705,6.895),(6.905,8.095))]
plant.append((3.305,4.995,FLOOR+2.75*G))
def cross(code,label,pos,openings,lines,attic=False):
    bands=[(0,8.3,2.675,2.915,1)]
    for a,b,c,d in openings:
        if d==2.433:bands.append((a-.18,b+.18,d,2.675,3))
    if attic:
        # Podélné věnce nesou pozednice. Ztužující pás ve štítu + dveře podkroví.
        openings += [(a,a+1.04,3.165,5.585) for a in (2.38,4.88)]
        bands += [(0,8.3,2.915,3.165,1),(0,2.38,4.133,4.433,1),(5.92,8.3,4.133,4.433,1)]
        bands += [(a-.18,a+1.22,5.585,5.827,3) for a in (2.38,4.88)]
        if code=='A':
            bands += [(7.8,8.3,0,2.675,1),(5.33,5.63,2.433,2.675,1),(5.33,8.10,2.675,2.915,2)]
    plane(code,label,'x',pos,.30,0,8.3,8.583 if attic else 2.915,holes=openings,
          bands=bands,lines=lines,slope=4.433 if attic else None)
win=lambda a:(a,a+1.04,1.693,2.433)
cross('A','Přední štít · FIX',0,[(5.63,7.80,0,2.675)],[(4,4.3,FRONT/.3)],True)
cross('D','Vstup z průjezdu',11.6,[win(1.13),win(6.13),(3.33,5.17,0,2.433)],passage(True))
cross('E','Technická · vstup',16.1,[(5.93,6.97,0,2.433)],passage(False)+plant)
cross('F','Zadní štít · technická',18.2,[win(a) for a in (1.13,3.63,6.13)],[(4,4.3,BACK/.3)]+[(*p,2.915) for p in plant],True)
# U F se síly C vnášejí v úrovni stropu, nikoli do horní hrany štítu.
for ident,off,side in [('K',0,'příjezd'),('T',8,'terasa')]:
    plane('TM'+ident,'Technická · '+side,'s',off,.30,16.1,18.5,2.915,
        bands=[(16.1,18.5,2.675,2.915,1),(16.1,16.5,2.433,2.675,1)],
        lines=[(16.1,18.5,PLATE+4.5*G),(16.1,16.5,(PLATE+(4.5+.61)*G)*2.3/.4)])
    # Stejné celkové stálé zatížení jako v zdi_statika.py: 4,5 kN/m včetně fasády a pozednice.
    remainder=4.5-2.15*.968-25*.3*.30
    plane('N'+ident,'Nadezdívka · '+side,'s',off,.30,0,18.5,1.268,level=3.15,
          bands=[(0,18.5,.968,1.268,1)],lines=[(0,18.5,PLATE+remainder*G)])
# Reakce panelů u otvoru (S-01 A). 05 rozdělen na pruhy u výřezu. VM2 s převisem.
def endload(a,b,x1,support,x0=.175):
    return FLOOR*(b-a)*(x1-x0)*((x0+x1)/2-.2375)/(support-.2375)
def trimmer(pieces,bearing,other):
    return sum(P*(s-other)/(bearing-other) for P,s in pieces)
vm1=trimmer([(endload(4.445,5.15,6.245,6.2),4.7975),(FLOOR*.485*.545,5.3925)],5.45,4.365)
# Výřez S2 v panelu 06 ubírá z reakce.
vm2=trimmer([(endload(5.15,5.635,5.22,5.171),5.3925),
              (endload(5.645,6.835,5.215,5.171),6.24),(endload(6.845,7.195,5.215,5.171),7.02),
              (-endload(5.645,5.945,.62,5.171,.38),5.795)],6.075,7.2825)
assert np.all(vm1>0) and np.all(vm2>0)
# P-01, poloha stěny, tloušťka, délkové souřadnice, dveře.
ground=[
('P1','Kuchyň / komora','x',9.87,.15,.3,2.59,[(1.75,2.45)]),
('P2','Komora / předsíň','s',2.59,.15,9.67,11.6,[]),
('P3','Předsíň / chodba','x',9.67,.15,2.74,5.17,[(3.45,4.45)]),
('P4','Chodba / koupelna','s',5.17,.15,7.39,11.6,[(8.3,9),(10.85,11.55)]),
('P5','Koupelna / WC','x',10.33,.15,5.32,8,[]),
('P6','Schodiště / koupelna','x',7.39,.15,5.32,8,[]),
('P7','Pod VM2','x',5.95,.25,5.10,6.75,[]),
('P8','Střed schodiště','s',6.75,.10,5.57,6.20,[]),
('P9','Pod VM1','s',6.05,.20,5.20,5.95,[]),
('P10a','Nika u krbu I','s',6.25,.10,4.30,4.45,[]),
('P10b','Nika u krbu II','s',7.90,.10,4.30,4.45,[])]
for key,label,axis,pos,t,a,b,doors in ground:
    carrier=key in ('P7','P9')
    lines={'P7':[(5.115,5.227,vm2/.112)],'P9':[(5.325,5.575,vm1/.25)]}.get(key,[])
    plane(key,label,axis,pos,t,a,b,2.90 if carrier else 2.88,holes=[(l,r,0,2.36) for l,r in doors],
        bands=[(a,b,2.754,2.9,1)] if carrier else [],lines=lines,partition=not carrier,
        weight=5.5+.50/t)
# P-02 D1.3, příčky končí 20 mm pod podhledem. Od horního líce panelů 3,15 m.
attic=[
('Ložnice / chodba','x',4.29,.15,.3,8,[(1.70,2.50),(3.75,4.55)]),
('Ložnice / šatna','s',4.07,.15,1.15,3.35,[]),
('Koupelna / pokoj','x',6.40,.15,.30,3.49,[]),
('Pokoje / chodba','s',3.49,.15,4.44,14.14,[(6.8,7.6)]),
('Pokoj / šatna','x',11.48,.15,.30,3.49,[]),
('Chodba / zázemí','s',4.75,.15,7.38,14.14,[(8.50,9.20),(10.25,10.95),(13.30,14)]),
('Schodiště / prádelna','x',7.23,.15,4.75,8,[]),
('Prádelna / WC','x',9.85,.15,4.90,8,[]),
('WC / koupelna','x',11.20,.15,4.90,8,[]),
('Zadní pokoj','x',14.14,.13,.30,8,[(1.75,2.55),(3.75,4.55)])]
for i,(label,axis,pos,t,a,b,doors) in enumerate(attic,1):
    plane('PP'+str(i),label,axis,pos,t,a,b,2.73,level=3.15,partition=True,
          holes=[(l,r,0,2.27) for l,r in doors],slope=.948 if axis=='x' else None,weight=5.5+.50/t)
assert len(models)==29
(ROOT/'zatizeni-steny.js').write_text('// tools/zatizeni_sten.py · kPa, m, kN\nwindow.ZatizeniSteny='+
       json.dumps(models,separators=(',',':'),ensure_ascii=False,allow_nan=False)+';\n')
