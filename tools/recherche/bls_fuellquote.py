"""Füllquote je Nährstoff in BLS_4_0_Daten_2025_DE.xlsx (noch nicht ausgeführt: blsdb.de war gesperrt).

Aufruf: python -I bls_fuellquote.py /pfad/BLS_4_0_Daten_2025_DE.xlsx
Annahme laut Doku: Spalten A–C = BLS Code, Lebensmittelbezeichnung, Food name; danach je Komponente
drei Spalten (Wert, Datenherkunft, Referenz). Kopf z. B. "MG Magnesium [mg/100g]".
Braucht openpyxl.
"""
import collections
import sys

import openpyxl

WICHTIG = ['ID', 'VITD', 'VITB12', 'FOL', 'VITA', 'VITAA', 'VITE', 'NIAEQ', 'F18:3CN3', 'F20:5CN3', 'F22:6CN3',
           'FAPUN3', 'FIBT', 'SUGAR', 'NACL', 'NA', 'K', 'CA', 'MG', 'FE', 'ZN', 'VITC', 'THIA', 'RIBF', 'VITB6']

wb = openpyxl.load_workbook(sys.argv[1], read_only=True)
ws = wb.worksheets[0]
zeilen = ws.iter_rows(values_only=True)
kopf = next(zeilen)
spalten = {}
for i in range(3, len(kopf), 3):
    code = str(kopf[i]).split()[0]
    spalten[code] = (i, str(kopf[i]))
n = 0
gef = collections.Counter()
herkunft = collections.defaultdict(collections.Counter)
for z in zeilen:
    n += 1
    for code, (i, _) in spalten.items():
        v = z[i]
        if v not in (None, '', '-'):
            gef[code] += 1
            herkunft[code][z[i + 1]] += 1
print('Lebensmittel:', n, 'Komponenten:', len(spalten))
for code in WICHTIG + [c for c in spalten if c not in WICHTIG]:
    if code in spalten:
        print(f'{spalten[code][1]:60s} {100 * gef[code] / n:5.1f} %  {dict(herkunft[code].most_common(4))}')
