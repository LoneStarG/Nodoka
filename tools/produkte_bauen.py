"""Baut public/produkte.txt aus dem Open-Food-Facts-Datenexport.

Enthält alle Produkte, die in Deutschland oder Österreich verkauft werden und
brauchbare Nährwerte haben. Sortiert nach Beliebtheit (Scans in DE/AT), damit
die Suche in der App die bekannten Produkte zuerst zeigt.

Aufruf (braucht `pip install zstandard`):
    curl -o off.csv.zst https://openfoodfacts-ds.s3.eu-west-3.amazonaws.com/en.openfoodfacts.org.products.csv.zst
    python tools/produkte_bauen.py off.csv.zst public/produkte.txt

Danach in src/produkte.ts PRODUKTE_STAND auf das neue Datum setzen.

Daten: Open Food Facts, https://openfoodfacts.org, Lizenz ODbL 1.0.

Ausgabe: eine Zeile pro Produkt, Felder mit Tab getrennt:
    Strichcode, Name, Marke, kcal, Eiweiß, Fett, Kohlenhydrate (je 100 g/ml),
    Portion in g, Packung in g, "1" wenn flüssig (ml)
"""

import csv
import io
import re
import sys

import zstandard

LAENDER = ('en:germany', 'en:austria')


def zahl(text):
    try:
        v = float(text)
    except (TypeError, ValueError):
        return None
    return v if v == v else None  # NaN aussortieren


def kurz(v):
    v = round(v, 1)
    return str(int(v)) if v == int(v) else str(v)


def beliebtheit(tags):
    """Punkte aus Tags wie top-1000-de-scans-2025: neuer und weiter vorn = mehr."""
    punkte = 0
    for tag in tags.split(','):
        m = re.match(r'top-(\d+)-(de|at)-scans-(\d{4})$', tag)
        if m:
            punkte += (int(m.group(3)) - 2017) * (8 - len(m.group(1)))
    return punkte


def zeilen(pfad):
    csv.field_size_limit(10**9)
    roh = open(pfad, 'rb')
    text = io.TextIOWrapper(zstandard.ZstdDecompressor().stream_reader(roh), encoding='utf-8', errors='replace')
    leser = csv.reader(text, delimiter='\t', quoting=csv.QUOTE_NONE)
    kopf = next(leser)
    for zeile in leser:
        if len(zeile) == len(kopf):
            yield dict(zip(kopf, zeile))


def main(quelle, ziel):
    produkte = {}
    schon = set()
    for r in zeilen(quelle):
        if not any(land in r['countries_tags'] for land in LAENDER):
            continue
        code = r['code'].strip()
        if not code.isdigit() or len(code) < 8 or int(code) < 1_000_000:
            continue
        kcal = zahl(r['energy-kcal_100g'])
        if kcal is None:
            kj = zahl(r['energy-kj_100g'])
            kcal = kj / 4.184 if kj is not None else None
        if kcal is None or not 0 <= kcal <= 900:
            continue
        e, f, kh = zahl(r['proteins_100g']), zahl(r['fat_100g']), zahl(r['carbohydrates_100g'])
        if None in (e, f, kh) or min(e, f, kh) < 0 or e + f + kh > 101:
            continue
        # kcal müssen ungefähr zu den Nährstoffen passen, sonst Tippfehler
        if abs(4 * e + 9 * f + 4 * kh - kcal) > max(15 if kcal <= 20 else 30, 0.3 * kcal):
            continue
        name = re.sub(r'\s+', ' ', r['product_name'].replace('\u200b', '')).strip()[:80]
        if len(name) < 2:
            continue
        marke = re.sub(r'\s+', ' ', r['brands'].split(',')[0]).strip()[:40]
        doppelt = (name.lower(), marke.lower(), round(kcal))
        if doppelt in schon:
            continue
        schon.add(doppelt)
        fluessig = '1' if re.search(r'\d\s*(ml|cl|l)\b', r['quantity'].lower()) else ''
        portion = zahl(r['serving_quantity'])
        packung = zahl(r['product_quantity'])
        portion = kurz(portion) if portion and 0 < portion < 5000 and portion != 100 else ''
        packung = kurz(packung) if packung and 0 < packung < 20000 else ''
        felder = [code, name, marke, str(round(kcal)), kurz(e), kurz(f), kurz(kh), portion, packung, fluessig]
        rang = (beliebtheit(r['popularity_tags']), zahl(r['completeness']) or 0)
        produkte[code] = (rang, '\t'.join(x.replace('\t', ' ').replace('\n', ' ') for x in felder))
    liste = [z for _, z in sorted(produkte.values(), key=lambda x: (-x[0][0], -x[0][1]))]
    with open(ziel, 'w', encoding='utf-8', newline='\n') as aus:
        aus.write('\n'.join(liste))
    print(f'{len(liste)} Produkte geschrieben nach {ziel}')


if __name__ == '__main__':
    main(sys.argv[1], sys.argv[2])
