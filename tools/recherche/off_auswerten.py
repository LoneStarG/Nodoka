"""Liest den OFF-CSV-Export (zstd) von stdin und zählt Füllquoten für DE/AT-Produkte.
Ausgabe: JSON nach argv[1]."""
import collections
import csv
import io
import json
import re
import sys

import zstandard

LAENDER = ('en:germany', 'en:austria')


def zahl(t):
    try:
        v = float(t)
    except (TypeError, ValueError):
        return None
    return v if v == v else None


def main(ziel):
    csv.field_size_limit(10**9)
    text = io.TextIOWrapper(zstandard.ZstdDecompressor().stream_reader(sys.stdin.buffer), encoding='utf-8', errors='replace')
    leser = csv.reader(text, delimiter='\t', quoting=csv.QUOTE_NONE)
    kopf = next(leser)
    idx = {k: i for i, k in enumerate(kopf)}
    naehr = [k for k in kopf if k.endswith('_100g')]
    gruppen = ['alle', 'app', 'beliebt', 'wasser']
    n = collections.Counter()
    gef = {g: collections.Counter() for g in gruppen}
    pos = {g: collections.Counter() for g in gruppen}
    kat_tags = collections.Counter()
    kat_tags_beliebt = collections.Counter()
    main_kat = collections.Counter()
    main_kat_beliebt = collections.Counter()
    kat_gefuellt = collections.Counter()
    wasser_proben = []
    zeilen_gesamt = 0
    for z in leser:
        zeilen_gesamt += 1
        if len(z) != len(kopf):
            continue
        land = z[idx['countries_tags']]
        if not any(l in land for l in LAENDER):
            continue
        kcal = zahl(z[idx['energy-kcal_100g']])
        if kcal is None:
            kj = zahl(z[idx['energy-kj_100g']])
            kcal = kj / 4.184 if kj is not None else None
        e, f, kh = (zahl(z[idx[k]]) for k in ('proteins_100g', 'fat_100g', 'carbohydrates_100g'))
        app = (kcal is not None and 0 <= kcal <= 900 and None not in (e, f, kh)
               and min(e, f, kh) >= 0 and e + f + kh <= 101
               and abs(4 * e + 9 * f + 4 * kh - kcal) <= max(15 if kcal <= 20 else 30, 0.3 * kcal))
        beliebt = bool(re.search(r'top-\d+-(de|at)-scans', z[idx['popularity_tags']]))
        kats = z[idx['categories_tags']]
        wasser = 'en:mineral-waters' in kats.split(',')
        dabei = ['alle'] + (['app'] if app else []) + (['beliebt'] if beliebt and app else []) + (['wasser'] if wasser else [])
        for g in dabei:
            n[g] += 1
            for k in naehr:
                v = z[idx[k]]
                if v != '':
                    gef[g][k] += 1
                    vv = zahl(v)
                    if vv is not None and vv > 0:
                        pos[g][k] += 1
        if app:
            if kats:
                kat_gefuellt['app'] += 1
                for t in kats.split(','):
                    kat_tags[t] += 1
            mk = z[idx['main_category']]
            if mk:
                main_kat[mk] += 1
            if beliebt:
                if kats:
                    kat_gefuellt['beliebt'] += 1
                    for t in kats.split(','):
                        kat_tags_beliebt[t] += 1
                if mk:
                    main_kat_beliebt[mk] += 1
        if wasser and len(wasser_proben) < 40 and z[idx['magnesium_100g']]:
            wasser_proben.append([z[idx['product_name']][:40], z[idx['magnesium_100g']], z[idx['calcium_100g']], z[idx['sodium_100g']]])
        if kats:
            kat_gefuellt['alle'] += 1
    out = {
        'zeilen_gesamt': zeilen_gesamt, 'n': n, 'naehrfelder': naehr,
        'gefuellt': gef, 'positiv': pos, 'kat_gefuellt': kat_gefuellt,
        'kat_tags': kat_tags.most_common(200), 'kat_tags_beliebt': kat_tags_beliebt.most_common(100),
        'main_kat': main_kat.most_common(200), 'main_kat_beliebt': main_kat_beliebt.most_common(100),
        'wasser_proben': wasser_proben,
    }
    with open(ziel, 'w', encoding='utf-8') as a:
        json.dump(out, a, ensure_ascii=False, indent=0)


if __name__ == '__main__':
    main(sys.argv[1])
