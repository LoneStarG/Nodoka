"""Dritter Durchlauf: Anteil "rechnerisch aussehender" Werte (viele signifikante Stellen) je Nährstoff
für DE/AT-Produkte, die die App-Plausibilitätsprüfung bestehen. Außerdem Spezifität der Kategorie."""
import collections
import csv
import io
import json
import sys

import zstandard

FELDER = ['fiber_100g', 'sodium_100g', 'sugars_100g', 'magnesium_100g', 'calcium_100g', 'iron_100g', 'zinc_100g',
          'potassium_100g', 'iodine_100g', 'selenium_100g', 'vitamin-d_100g', 'vitamin-b12_100g', 'vitamin-b9_100g',
          'vitamin-c_100g', 'vitamin-a_100g', 'vitamin-e_100g', 'alpha-linolenic-acid_100g',
          'docosahexaenoic-acid_100g', 'eicosapentaenoic-acid_100g', 'omega-3-fat_100g', 'folates_100g']
GROB = {'en:groceries', 'en:beverages', 'en:plant-based-foods-and-beverages', 'en:plant-based-foods', 'en:snacks',
        'en:sweet-snacks', 'en:salty-snacks', 'en:dairies', 'en:meals', 'en:condiments', 'en:desserts',
        'en:fermented-foods', 'en:beverages-and-beverages-preparations', 'en:cereals-and-potatoes',
        'en:food-additives', 'en:frozen-foods', 'en:canned-foods', 'en:breakfasts', 'en:spreads', 'en:sauces'}


def zahl(t):
    try:
        v = float(t)
    except (TypeError, ValueError):
        return None
    return v if v == v else None


def stellen(v):
    s = f'{abs(v):.10g}'
    m = s.split('e')[0].replace('.', '').lstrip('0').rstrip('0')
    return len(m)


def main(ziel):
    csv.field_size_limit(10**9)
    text = io.TextIOWrapper(zstandard.ZstdDecompressor().stream_reader(sys.stdin.buffer), encoding='utf-8', errors='replace')
    leser = csv.reader(text, delimiter='\t', quoting=csv.QUOTE_NONE)
    kopf = next(leser)
    i = {k: n for n, k in enumerate(kopf)}
    n = 0
    gef = collections.Counter()
    lang = collections.Counter()
    bot = collections.Counter()
    kat = collections.Counter()
    mikro_irgendein = 0
    mikro_kurz_alle = 0
    for z in leser:
        if len(z) != len(kopf):
            continue
        if 'en:germany' not in z[i['countries_tags']] and 'en:austria' not in z[i['countries_tags']]:
            continue
        kcal = zahl(z[i['energy-kcal_100g']])
        if kcal is None:
            kj = zahl(z[i['energy-kj_100g']])
            kcal = kj / 4.184 if kj is not None else None
        e, f, kh = (zahl(z[i[k]]) for k in ('proteins_100g', 'fat_100g', 'carbohydrates_100g'))
        if not (kcal is not None and 0 <= kcal <= 900 and None not in (e, f, kh) and min(e, f, kh) >= 0
                and e + f + kh <= 101 and abs(4 * e + 9 * f + 4 * kh - kcal) <= max(15 if kcal <= 20 else 30, 0.3 * kcal)):
            continue
        n += 1
        istbot = z[i['last_modified_by']] == 'new-nutrition-bot'
        for k in FELDER:
            v = zahl(z[i[k]])
            if v is None:
                continue
            gef[k] += 1
            if v > 0 and stellen(v) >= 6:
                lang[k] += 1
            if istbot:
                bot[k] += 1
        mk = z[i['main_category']]
        kats = [t for t in z[i['categories_tags']].split(',') if t]
        if not kats:
            kat['keine'] += 1
        elif mk in GROB or mk.lower() in GROB:
            kat['nur_grob'] += 1
        else:
            kat['spezifisch'] += 1
        mg = zahl(z[i['magnesium_100g']])
        if mg is not None:
            mikro_irgendein += 1
            if all((zahl(z[i[k]]) is None or zahl(z[i[k]]) == 0 or stellen(zahl(z[i[k]])) < 6)
                   for k in ('magnesium_100g', 'calcium_100g', 'iron_100g', 'zinc_100g', 'potassium_100g', 'iodine_100g')):
                mikro_kurz_alle += 1
    with open(ziel, 'w', encoding='utf-8') as a:
        json.dump({'n': n, 'gefuellt': gef, 'langstellig': lang, 'bot_zuletzt': bot, 'kategorie': kat,
                   'mit_mg': mikro_irgendein, 'mit_mg_alle_kurz': mikro_kurz_alle}, a, indent=1)


if __name__ == '__main__':
    main(sys.argv[1])
