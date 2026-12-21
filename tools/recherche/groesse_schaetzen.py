"""Schätzt die Größe einer erweiterten bls.json mit synthetischen, realistisch gerundeten Werten."""
import gzip
import json
import math
import random
import sys

random.seed(1)
basis = json.load(open(sys.argv[1], encoding='utf-8'))


def wert(median, fehlt=0.1, null=0.1):
    r = random.random()
    if r < fehlt:
        return None
    if r < fehlt + null:
        return 0
    v = median * math.exp(random.gauss(0, 1.2))
    # auf 2 signifikante Stellen runden (Genauigkeit reicht für Wochenbericht)
    s = float(f'{v:.2g}')
    return int(s) if s == int(s) else s


# 25 Mikronährstoffe mit typischen Medianen je 100 g
mediane = [2.5, 5, 0.3, 1.5, 0.3, 0.3, 300, 250, 50, 30, 150, 1.5, 1.0, 5, 0.5, 80, 1.5, 0.08, 0.12, 3, 0.15, 30, 0.8, 10, 2]


def bauen(mit_herkunft):
    zeilen = []
    for i, z in enumerate(basis):
        code = f'{chr(65 + i % 26)}{random.randint(100000, 999999)}'
        werte = [wert(m) for m in mediane]
        zeile = [code] + z + werte
        if mit_herkunft:
            # ein Zeichen je Wert: a=Analyse, b=Berechnung, u=übernommen ...
            zeile.append(''.join(random.choice('aaabbbuul') for _ in mediane))
        zeilen.append(zeile)
    return json.dumps(zeilen, ensure_ascii=False, separators=(',', ':')).encode('utf-8')


for name, mh in [('ohne Herkunft', False), ('mit Herkunftsstring', True)]:
    roh = bauen(mh)
    print(name, 'roh', len(roh), 'gzip', len(gzip.compress(roh, 9)))
roh = json.dumps(basis, ensure_ascii=False, separators=(',', ':')).encode()
print('heute', len(roh), 'gzip', len(gzip.compress(roh, 9)))
