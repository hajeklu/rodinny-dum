# 3D tisk domu

`dum-cely.stl` je hrubá stavba z 3D modelu (`index.html`) v měřítku 1 : 100 v milimetrech, celá v jednom kusu na rovné terénní desce.

- **Dům:** deska, obvodové zdi s otvory, příčky, schodiště s krbem, strop, nadezdívky, štíty, příčky v podkroví a střecha s uzavřenými přesahy a komínem. Rozměry odpovídají skutečné desce 8,3 × 11,9 m (`asBuilt()`).
- **Terén:** trávník jako deska tlustá 3 mm se zaoblenými rohy, příjezdová cesta s obrubníkem, dlažba v průjezdu s rampou a schody do zahrady a terasa. Všechno je převzaté z okolí domu v modelu.
- **Co v modelu není:** okna, nábytek, květináče, stromy, světla, tašky a okapy.

Rozměr je 200 × 235 × 95 mm. Na podložku 256 × 256 mm se vejde tak, jak je. Na Prusu MK4 (250 × 210 mm) ho stačí ve sliceru otočit o 90°. Na podložku 220 × 220 mm ho zmenši na 93 %, to odpovídá zhruba měřítku 1 : 107.

Tiskne se deskou dolů. Podpěry potřebuje pod podhledy přesahů střechy, které vedou 10 mm vodorovně, a pod stropem průjezdu, který má rozpon 37 mm. Stačí podpěry jen od podložky. `nahled.png` je náhled modelu ze dvou stran.

Po změně modelu se STL vygeneruje znovu. Potřebuješ Node a Python s `manifold3d`, `numpy` a `pillow`:

```bash
node 3d-tisk/extract.mjs index.html /tmp/dum-parts.json
python3 3d-tisk/make_stl.py /tmp/dum-parts.json 3d-tisk
python3 3d-tisk/render.py 3d-tisk/dum-cely.stl 3d-tisk/nahled.png
```

Velikost a tloušťka terénní desky se mění v `PLATE` v `make_stl.py`. Jiné měřítko se dá zadat jako třetí parametr, třeba `120` pro 1 : 120.
