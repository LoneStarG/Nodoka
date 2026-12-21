"""Baut public/bls-mikro.json (Vitamine, Mineralstoffe usw.) aus der BLS-4.0-Excel-Datei.

Bundeslebensmittelschlüssel (BLS) 4.0, Max Rubner-Institut, Lizenz CC BY 4.0,
https://blsdb.de. Die Datei public/bls.json (Name, kcal, Makros) bleibt wie sie ist;
die Mikronährstoffe hängen über den Namen daran.

Aufruf (braucht openpyxl):
    python3 -I tools/bls_bauen.py BLS_4_0_Daten_2025_DE.xlsx

Annahmen zum Aufbau (BLS-4.0-Dokumentation): Spalten A–C = BLS-Code, deutscher und
englischer Name; danach je Komponente drei Spalten (Wert, Datenherkunft, Referenz).
Kopf z. B. "MG Magnesium [mg/100g]". Leere Zellen heißen "kein Wert", nicht 0.

Ausgabe:
    {"quelle": "...", "naehrstoffe": ["FIBT", ...],
     "lm": {"Hafer Flocken": [[10.0, null, ...], "bb-..."]}}
    Werte pro 100 g in der App-Einheit (g, mg oder µg wie in src/naehrstoffe.ts),
    Herkunft je Wert: b = analysiert/berechnet, u = übernommen/geschätzt, - = kein Wert.
"""

import collections
import json
import pathlib
import re
import sys

import openpyxl

# App-Kürzel → (BLS-Kürzel, App-Einheit). Mehrere Kürzel werden addiert.
NAEHRSTOFFE = [
    ('FIBT', ['FIBT'], 'g'),
    ('NACL', ['NACL'], 'g'),
    ('FASAT', ['FASAT'], 'g'),
    ('SUGAR', ['SUGAR'], 'g'),
    ('CA', ['CA'], 'mg'),
    ('MG', ['MG'], 'mg'),
    ('K', ['K'], 'mg'),
    ('FE', ['FE'], 'mg'),
    ('ZN', ['ZN'], 'mg'),
    ('ID', ['ID'], 'µg'),
    ('FOL', ['FOL'], 'µg'),
    ('VITC', ['VITC'], 'mg'),
    ('VITB12', ['VITB12'], 'µg'),
    ('VITAA', ['VITAA'], 'µg'),
    ('VITE', ['VITE'], 'mg'),
    ('THIA', ['THIA'], 'mg'),
    ('RIBF', ['RIBF'], 'mg'),
    ('NIAEQ', ['NIAEQ'], 'mg'),
    ('VITB6', ['VITB6'], 'mg'),
    ('ALA', ['F18:3CN3'], 'g'),
    ('EPADHA', ['F20:5CN3', 'F22:6CN3'], 'mg'),
    ('VITD', ['VITD'], 'µg'),
    ('VITK', ['VITK'], 'µg'),
]

FAKTOR = {'g': 1.0, 'mg': 1e-3, 'µg': 1e-6, 'ug': 1e-6, 'mcg': 1e-6}


def einheit_aus(kopf):
    m = re.search(r'\[\s*([µu]g|mcg|mg|g)\s*/\s*100\s*g\s*\]', kopf)
    return m.group(1) if m else None


def herkunft_kurz(text):
    """b = Analyse, Berechnung, Literatur, Etikett; u = von ähnlichem Lebensmittel oder anderer Datenbank
    übernommen oder umgerechnet (Datenherkunft laut BLS-4.0-Dokumentation, 13 Kategorien)."""
    t = (str(text or '')).lower()
    if any(w in t for w in ('übernommen', 'nährstoffdatenbank', 'reskalierung')) or t.strip() in ('', '-'):
        return 'u'
    return 'b'


def zahl(v):
    if v is None or v == '' or v == '-':
        return None
    try:
        return float(str(v).replace(',', '.'))
    except ValueError:
        return None


def main(pfad):
    wurzel = pathlib.Path(__file__).resolve().parents[1]
    app_namen = {z[0] for z in json.loads((wurzel / 'public/bls.json').read_text(encoding='utf-8'))}

    wb = openpyxl.load_workbook(pfad, read_only=True)
    ws = wb.worksheets[0]
    zeilen = ws.iter_rows(values_only=True)
    kopf = [str(k or '') for k in next(zeilen)]
    spalten = {}
    for i in range(3, len(kopf), 3):
        code = kopf[i].split()[0] if kopf[i].split() else ''
        spalten[code] = (i, einheit_aus(kopf[i]), kopf[i])

    fehlt = [c for _, codes, _ in NAEHRSTOFFE for c in codes if c not in spalten]
    if fehlt:
        print('Diese BLS-Kürzel fehlen in der Datei:', fehlt)
    for app, codes, ziel in NAEHRSTOFFE:
        for c in codes:
            if c in spalten:
                print(f'{app:7s} ← {spalten[c][2]}  (Einheit {spalten[c][1]} → {ziel})')

    herkunft_texte = collections.Counter()
    lm = {}
    nicht_in_app = 0
    for z in zeilen:
        name = z[1]
        if not name:
            continue
        name = str(name).strip()
        werte = []
        herkunft = ''
        for app, codes, ziel in NAEHRSTOFFE:
            summe = None
            h = 'b'
            for c in codes:
                if c not in spalten:
                    continue
                i, einheit, _ = spalten[c]
                v = zahl(z[i])
                if v is None:
                    summe = None
                    break
                f = FAKTOR.get(einheit or ziel, 1.0) / FAKTOR[ziel]
                summe = (summe or 0) + v * f
                herkunft_texte[z[i + 1]] += 1
                if herkunft_kurz(z[i + 1]) == 'u':
                    h = 'u'
            if summe is None:
                werte.append(None)
                herkunft += '-'
            else:
                werte.append(round(summe, 4 if summe < 1 else 2))
                herkunft += h
        if name not in app_namen:
            nicht_in_app += 1
        lm[name] = [werte, herkunft]

    print('\nDatenherkunft (Text → Kürzel):')
    for t, n in herkunft_texte.most_common(20):
        print(f'  {n:7d}  {herkunft_kurz(t)}  {t}')
    print(f'\n{len(lm)} Lebensmittel, davon {nicht_in_app} ohne passenden Namen in public/bls.json')

    ziel = wurzel / 'public/bls-mikro.json'
    ziel.write_text(
        json.dumps(
            {
                'quelle': 'Bundeslebensmittelschlüssel (BLS) 4.0, Max Rubner-Institut, CC BY 4.0, https://blsdb.de',
                'naehrstoffe': [a for a, _, _ in NAEHRSTOFFE],
                'lm': lm,
            },
            ensure_ascii=False,
            separators=(',', ':'),
        ),
        encoding='utf-8',
    )
    print('geschrieben:', ziel, f'{ziel.stat().st_size / 1e6:.2f} MB')


if __name__ == '__main__':
    main(sys.argv[1])
