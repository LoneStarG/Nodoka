"""Zweiter Durchlauf: woher kommen die vielen Mikronährstoffwerte? Stichproben und Plausibilität."""
import collections
import csv
import io
import json
import statistics
import sys

import zstandard


def zahl(t):
    try:
        v = float(t)
    except (TypeError, ValueError):
        return None
    return v if v == v else None


MIKRO = ['magnesium_100g', 'calcium_100g', 'iron_100g', 'iodine_100g', 'vitamin-d_100g', 'vitamin-b12_100g',
         'selenium_100g', 'zinc_100g', 'potassium_100g', 'vitamin-b9_100g', 'fiber_100g']


def main(ziel):
    csv.field_size_limit(10**9)
    text = io.TextIOWrapper(zstandard.ZstdDecompressor().stream_reader(sys.stdin.buffer), encoding='utf-8', errors='replace')
    leser = csv.reader(text, delimiter='\t', quoting=csv.QUOTE_NONE)
    kopf = next(leser)
    i = {k: n for n, k in enumerate(kopf)}
    creator = collections.Counter()
    modby = collections.Counter()
    owner = collections.Counter()
    states = collections.Counter()
    jahr = collections.Counter()
    proben = []
    werte = collections.defaultdict(list)
    wasser = collections.defaultdict(list)
    zu_gross = collections.Counter()
    muster = collections.Counter()
    gesamt = 0
    beliebt_proben = []
    for z in leser:
        if len(z) != len(kopf):
            continue
        if 'en:germany' not in z[i['countries_tags']] and 'en:austria' not in z[i['countries_tags']]:
            continue
        kats = z[i['categories_tags']].split(',')
        if 'en:mineral-waters' in kats:
            for k in ('magnesium_100g', 'calcium_100g', 'sodium_100g', 'bicarbonate_100g'):
                v = zahl(z[i[k]])
                if v is not None:
                    wasser[k].append(v)
        if z[i['iodine_100g']] == '':
            continue
        gesamt += 1
        creator[z[i['creator']]] += 1
        modby[z[i['last_modified_by']]] += 1
        owner[z[i['owner']]] += 1
        jahr[z[i['created_datetime']][:4]] += 1
        for s in z[i['states_tags']].split(','):
            states[s] += 1
        muster[tuple(z[i[k]] for k in ('iodine_100g', 'vitamin-d_100g', 'selenium_100g'))] += 1
        for k in MIKRO:
            v = zahl(z[i[k]])
            if v is not None:
                werte[k].append(v)
        mg = zahl(z[i['magnesium_100g']])
        if mg is not None and mg > 1:
            zu_gross['magnesium>1g'] += 1
        ca = zahl(z[i['calcium_100g']])
        if ca is not None and ca > 3:
            zu_gross['calcium>3g'] += 1
        if len(proben) < 40 and gesamt % 997 == 1:
            proben.append({k: z[i[k]][:50] for k in ['code', 'product_name', 'brands', 'creator', 'last_modified_by', 'main_category'] + MIKRO})
        if len(beliebt_proben) < 15 and 'top-100-de-scans' in z[i['popularity_tags']]:
            beliebt_proben.append({k: z[i[k]][:50] for k in ['product_name', 'brands', 'creator', 'main_category'] + MIKRO})

    def q(l):
        if not l:
            return None
        l = sorted(l)
        return {'n': len(l), 'p10': l[len(l) // 10], 'median': statistics.median(l), 'p90': l[9 * len(l) // 10], 'max': l[-1]}

    out = {
        'gesamt_mit_jod': gesamt, 'creator': creator.most_common(15), 'last_modified_by': modby.most_common(15),
        'owner': owner.most_common(10), 'states': states.most_common(40), 'jahr': sorted(jahr.items()),
        'muster': [[list(k), v] for k, v in muster.most_common(10)],
        'verteilung': {k: q(v) for k, v in werte.items()}, 'zu_gross': zu_gross,
        'wasser': {k: q(v) for k, v in wasser.items()}, 'proben': proben, 'beliebt_proben': beliebt_proben,
    }
    with open(ziel, 'w', encoding='utf-8') as a:
        json.dump(out, a, ensure_ascii=False, indent=1)


if __name__ == '__main__':
    main(sys.argv[1])
