"""Baut src/kategorien.ts aus tools/kategorien/zuordnung.txt.

Prüft jede Zeile gegen die Namen in public/bls.json: Suchwörter müssen alle im
BLS-Namen vorkommen (der kürzeste passende Name gewinnt), "=Name" muss genau
passen. Nicht gefundene Zeilen werden gemeldet und weggelassen.

Aufruf: python3 -I tools/kategorien/bauen.py
"""
import json
import pathlib

wurzel = pathlib.Path(__file__).resolve().parents[2]
bls = [z[0] for z in json.loads((wurzel / 'public/bls.json').read_text(encoding='utf-8'))]
klein = [(n, n.lower()) for n in bls]
namen = set(bls)

eintraege = []
fehler = 0
for zeile in (wurzel / 'tools/kategorien/zuordnung.txt').read_text(encoding='utf-8').splitlines():
    zeile = zeile.strip()
    if not zeile or zeile.startswith('#'):
        continue
    tag, such, guete = (t.strip() for t in zeile.split('|'))
    if such.startswith('='):
        name = such[1:]
        if name not in namen:
            name = None
    else:
        woerter = such.lower().split()
        treffer = sorted((n for n, k in klein if all(w in k for w in woerter)), key=len)
        name = treffer[0] if treffer else None
    if not name:
        print('nicht gefunden:', tag, such)
        fehler += 1
        continue
    eintraege.append((tag, name, int(guete)))

zeilen = ',\n'.join(f'  [{json.dumps(t, ensure_ascii=False)}, {json.dumps(n, ensure_ascii=False)}, {g}]' for t, n, g in eintraege)
(wurzel / 'src/kategorien.ts').write_text(
    '// Erzeugt mit tools/kategorien/bauen.py aus tools/kategorien/zuordnung.txt – nicht von Hand ändern.\n'
    '// Kategorie bei Open Food Facts → passendes Lebensmittel im BLS 4.0 und Güte der Zuordnung\n'
    '// (1 = passt gut, 2 = mittel, 3 = grob).\n'
    f'export const KATEGORIEN: [kategorie: string, bls: string, guete: 1 | 2 | 3][] = [\n{zeilen},\n]\n',
    encoding='utf-8',
)
print(len(eintraege), 'Zuordnungen geschrieben,', fehler, 'nicht gefunden')
