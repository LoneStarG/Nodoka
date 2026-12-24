# Nährstoffe für den Gesundheits-Tab – Wissensstand

Stand: 21.12.2026. Dieses Dokument ist die Grundlage für den geplanten Gesundheits-Tab (Wochenbericht zu Vitaminen, Mineralstoffen, Ballaststoffen und Fettsäuren). Es fasst drei ausführliche Recherchen zusammen, die mit allen Belegen in [`docs/recherche/`](recherche/) liegen:

- [`referenzwerte.md`](recherche/referenzwerte.md): Referenzwerte und Obergrenzen im Vergleich (DGE/ÖGE, EFSA, USA, WHO, EU-Etikett)
- [`versorgung-quellen.md`](recherche/versorgung-quellen.md): Versorgungslage in DE/AT, Bewertungszeitraum, Sonderfälle, Lebensmittelquellen, Kommunikation und Recht
- [`datenverfuegbarkeit.md`](recherche/datenverfuegbarkeit.md): Was BLS 4.0 und Open Food Facts tatsächlich liefern, mit Messungen am OFF-Export

Dort ist jede Zahl markiert, ob sie direkt in der Primärquelle geprüft wurde. Hier steht nur das, was der Bau braucht.

> **Wichtig:** Dies ist Ernährungsinformation, keine medizinische Bewertung. Die App schätzt die **Zufuhr aus Lebensmitteln**. Ob jemand gut versorgt ist, lässt sich nur über Blutwerte feststellen.

---

## 1. Leitlinien (von Michel)

1. **Täglich nur kcal und die drei Makros** (Eiweiß, Kohlenhydrate, Fett). Alles andere nur im **Wochenschnitt** oder länger.
2. **Unterstützen statt verunsichern.** Ein schlechter Tag ist kein Problem. Die App zeigt Muster über Wochen und gibt Ideen, welche Lebensmittel helfen.
3. **Keine Diagnosen.** Kein „Mangel“, keine Dosierungen, kein Krankheitsbezug.
4. **Ehrlich zur Datenlage.** Jeder Wert zeigt, wie belastbar er ist (Spanne, „nicht mitgerechnet“-Liste, Nachtragen).

## 2. Das Wichtigste in Kürze

- **Hauptquelle für Bedarfswerte: DGE/ÖGE-Referenzwerte, 3. Auflage 2025** (früher „D-A-CH“). Sie gelten offiziell für DE und AT, sind nach Alter und Geschlecht gegliedert und aktueller als die meisten EFSA-Werte. **Obergrenzen: EFSA** (UL-Übersicht Version 11, August 2025). **EU-Etikettwerte (NRV)** nur zum Umrechnen von „% NRV“ auf Packungen, nie als persönlichen Bedarf anzeigen.
- **Neu seit 2025:** Jod 150 µg (vorher 200/180 µg), Vitamin E 8 mg α-Tocopherol (vorher 11–15 mg Tocopherol-Äquivalente). Eisen seit 2023/24: Männer 11 mg, Frauen 16 mg (nach den Wechseljahren 14 mg).
- **In DE/AT oft knapp:** Ballaststoffe (Median 18–19 g statt 30 g), Jod (Tendenz sinkend), Folat, Calcium, Eisen bei Frauen, Vitamin D (Haut bildet den Großteil). **Oft zu viel:** Salz (rund 90 % über dem Referenzwert), gesättigte Fette, freier Zucker.
- **Zeitraum:** Referenzwerte gelten für die übliche Zufuhr über längere Zeit, nicht pro Tag. 3–5 protokollierte Tage inklusive Wochenende reichen für eine stabile Einschätzung der meisten Nährstoffe (Singh et al. 2025). Vorschlag: 7-Tage-Schnitt ab 4 Tagen, für Eisen 14 Tage, für Vitamin A, D, B12, Jod und Omega-3 28 Tage.
- **Daten:** BLS 4.0 hat fast alles (138 Komponenten), aber **kein Selen**. Open Food Facts hat Ballaststoffe bei 50 % der DE/AT-Produkte, Salz bei 86 %, Vitamine und Mineralstoffe nur bei rund 20 %, und diese sind **größtenteils von OFF aus der Zutatenliste geschätzt**, nicht vom Etikett.

---

## 3. Welche Nährstoffe der Tab zeigt

Spalte **Art**: *Ziel* = Wert soll erreicht werden („Abdeckung“). *Orientierung* = DGE nennt nur einen Schätzwert, darunter heißt nicht automatisch zu wenig. *Obergrenze* = besser nicht dauerhaft darüber. *Info* = nur neutral anzeigen.

| Nährstoff | Art | Zeitraum | Anzeigen? | BLS 4.0 | OFF-Feld | Bemerkung |
|---|---|---|---|---|---|---|
| Ballaststoffe | Ziel (≥ 30 g) | 7 Tage | ja, Hauptthema | FIBT | fiber | in DE/AT fast immer zu niedrig, sehr gut beeinflussbar |
| Salz | Obergrenze (≤ 6 g) | 7 Tage | ja | NACL | salt | „mindestens X g“, weil Salz beim Kochen fehlt |
| Gesättigte Fette | Obergrenze (≤ 10 % der Energie) | 7 Tage | ja | FASAT | saturated-fat | |
| Zucker | Obergrenze (freie Zucker < 10 % der Energie) | 7 Tage | ja, vorsichtig | SUGAR | sugars | Datenbanken liefern Gesamtzucker inkl. Obst und Milch, nicht „freie Zucker“; deshalb nur als Orientierung |
| Calcium | Ziel | 7 Tage | ja | CA | calcium | |
| Magnesium | Orientierung | 7 Tage | ja | MG | magnesium | Mineralwasser kann viel beitragen |
| Kalium | Orientierung | 7 Tage | ja | K | potassium | |
| Eisen | Ziel | 14 Tage | ja | FE | iron | Bedarf hängt von Menstruation ab (Profilfrage) |
| Zink | Ziel | 7 Tage | ja | ZN | zinc | Bedarf hängt von Phytat ab (vegetarisch/Vollkorn) |
| Jod | Ziel | 28 Tage | ja, mit Spanne | ID | iodine | hängt stark von Jodsalz ab, siehe Abschnitt 7 |
| Folat | Ziel | 7 Tage | ja | FOL | vitamin-b9 | Einheit Folat-Äquivalente, siehe Abschnitt 5 |
| Vitamin C | Ziel | 7 Tage | ja | VITC | vitamin-c | Raucher höherer Bedarf |
| Vitamin B12 | Orientierung | 28 Tage | ja | VITB12 | vitamin-b12 | bei Präparat ausblendbar |
| Vitamin A | Ziel | 28 Tage | ja | **VITAA** (RAE) | vitamin-a | RAE nehmen, nicht RE |
| Vitamin E | Orientierung | 7 Tage | ja | VITE (α-Tocopherol) | vitamin-e | passt zum neuen DGE-Wert |
| B1, B2, Niacin, B6 | Ziel | 7 Tage | ja, eher als Gruppe | THIA, RIBF, NIAEQ, VITB6 | vitamin-b1/b2/pp/b6 | in DE meist gut gedeckt |
| Omega-3 ALA | Orientierung (0,5 % der Energie) | 7 Tage | ja | F18:3CN3 | alpha-linolenic-acid | |
| Omega-3 EPA+DHA | Orientierung (EFSA 250 mg) | 28 Tage | ja | F20:5CN3 + F22:6CN3 | eicosapentaenoic-, docosahexaenoic-acid | DGE hat keinen Wert, EFSA schon |
| Vitamin D | Info | 28 Tage | **keine Prozentanzeige** | VITD | vitamin-d | Sonnenlicht deckt 80–90 %, siehe Abschnitt 7 |
| Vitamin K | Info | 7 Tage | höchstens neutral | VITK | vitamin-k | Darmbakterien bilden einen Teil, OFF kaum gefüllt |
| Selen | Orientierung | 28 Tage | nur wenn Daten da | **fehlt in BLS** | selenium | nur über OFF-Schätzungen, deshalb vorerst weglassen |
| Phosphor, Pantothensäure | Orientierung | – | nein | P, PANTAC | | praktisch immer gedeckt |
| Biotin, Fluorid, Chrom, Molybdän, Mangan, Kupfer, Chlorid | – | – | nein | | | kaum über Essen erfassbar oder kein belastbarer Referenzwert |

## 4. Referenzwerte (DGE/ÖGE 2025, Erwachsene, pro Tag)

Angegeben als Männer / Frauen; ein Wert gilt für beide. Werte für 19–<25 und 25–<51 Jahre sind meist gleich. Abweichungen für Ältere sind genannt. Alle Werte stammen direkt von den DGE-Einzelseiten. Das DGE-Erratum vom Mai 2026 ändert keinen Referenzwert (geprüft 24.12.2026). Maßgeblich ist `wissen/naehrstoffe.json`.

| Nährstoff | 19–<51 | 51–<65 | ≥ 65 | Schwanger | Stillend | Art |
|---|---|---|---|---|---|---|
| Ballaststoffe | ≥ 30 g | ≥ 30 g | ≥ 30 g | | | Richtwert |
| Salz | ≤ 6 g | ≤ 6 g | ≤ 6 g | | | Obergrenze |
| Protein | 0,8 g/kg | 0,8 g/kg | 1,0 g/kg | 0,9–1,0 g/kg | 1,2 g/kg | Empfehlung |
| Calcium | 1000 mg | 1000 mg | 1000 mg | 1000 mg | 1000 mg | Empfehlung |
| Magnesium | 350 / 300 mg | 350 / 300 mg | 350 / 300 mg | 300 mg | 300 mg | Schätzwert |
| Kalium | 4000 mg | 4000 mg | 4000 mg | 4000 mg | 4400 mg | Schätzwert |
| Eisen | 11 / 16 mg | 11 / 16 mg (nach Menopause 14) | 11 / 14 mg | 27 mg | 16 mg | Empfehlung |
| Zink (mittlere Phytatzufuhr) | 14 / 8 mg | 14 / 8 mg | 14 / 8 mg | 9–11 mg | 13 mg | Empfehlung |
| Jod | 150 µg | 150 µg | 150 µg | 220 µg | 230 µg | Empfehlung |
| Selen | 70 / 60 µg | 70 / 60 µg | 70 / 60 µg | 60 µg | 75 µg | Schätzwert |
| Vitamin A (RAE) | 850 / 700 µg | 850 / 700 µg | 800 / 700 µg | 800 µg | 1300 µg | Empfehlung |
| Vitamin D | 20 µg | 20 µg | 20 µg | 20 µg | 20 µg | Schätzwert, nur ohne eigene Bildung |
| Vitamin E (α-Tocopherol) | 8 mg | 8 mg | 8 mg | 8 mg | 13 mg | Schätzwert |
| Vitamin K | 70 / 60 µg | 80 / 65 µg | 80 / 65 µg | 60 µg | 60 µg | Schätzwert |
| Thiamin (B1) | 1,2–1,3 / 1,0 mg | 1,2 / 1,0 mg | 1,1 / 1,0 mg | 1,2–1,3 mg | 1,3 mg | Empfehlung |
| Riboflavin (B2) | 1,4 / 1,1 mg | 1,3 / 1,0 mg | 1,3 / 1,0 mg | 1,3–1,4 mg | 1,4 mg | Empfehlung |
| Niacin (Äquivalente) | 15–16 / 12–13 mg | 15 / 11 mg | 14 / 11 mg | 14–16 mg | 16 mg | Empfehlung |
| Vitamin B6 | 1,6 / 1,4 mg | 1,6 / 1,4 mg | 1,6 / 1,4 mg | 1,5–1,8 mg | 1,6 mg | Empfehlung |
| Folat (Äquivalente) | 300 µg | 300 µg | 300 µg | 550 µg | 450 µg | Empfehlung |
| Vitamin B12 | 4,0 µg | 4,0 µg | 4,0 µg | 4,5 µg | 5,5 µg | Schätzwert |
| Vitamin C | 110 / 95 mg | 110 / 95 mg | 110 / 95 mg | 105 mg | 125 mg | Empfehlung |
| ALA (Omega-3) | 0,5 % der Energie | | | | | Schätzwert |
| EPA+DHA | EFSA: 250 mg | | | | | EFSA, DGE ohne Wert |
| Gesättigte Fette | ≤ 10 % der Energie | | | | | Obergrenze (WHO, ÖGE) |
| Freie Zucker | < 10 % der Energie | | | | | Obergrenze (DGE/DAG/DDG 2018, WHO) |

### Profilfragen, die die Werte ändern

- Alter und Geschlecht (gibt es schon im Bedarfsrechner)
- Menstruation ja/nein, bei nein Wechseljahre ja/nein → Eisen 16, 14 (nach den Wechseljahren) oder 11 mg (anderer Grund), siehe recherche/eisen.md
- Schwanger (Trimester) oder stillend → eigene Werte, immer mit Hinweis „Folsäure und Jod ärztlich abstimmen“, keine „zu wenig“-Bewertung ohne diesen Hinweis
- Raucher → Vitamin C 155 / 135 mg
- Vegetarisch, vegan oder viel Vollkorn → Zink hohe Phytatstufe (16 / 10 mg)
- Körpergewicht → Protein in g/kg (bei BMI > 25 mit Normalgewicht rechnen)
- Präparate: „Ich nehme B12 / Vitamin D / Jod als Präparat“ → Nährstoff als „über Präparat abgedeckt“ markieren, Dosis nicht bewerten
- Optional: „Verwendest du Jodsalz?“ (siehe Abschnitt 7)

## 5. Obergrenzen und Einheiten

### Obergrenzen (EFSA 2025)

Aus normalem Essen werden Obergrenzen praktisch nie erreicht. Sie sind nur für **Nahrungsergänzungsmittel und angereicherte Produkte** wichtig. Die App sollte deshalb keine Obergrenzen-Warnung für Lebensmittel zeigen. Falls Präparate später erfasst werden, gelten diese Werte (teils ausdrücklich nur für die zugesetzte Form):

Vitamin D 100 µg · Vitamin B6 12 mg · Vitamin A 3000 µg (nur Retinol) · Folsäure 1000 µg (nur synthetisch) · Vitamin E 300 mg · Magnesium 250 mg (nur aus Präparaten, Wasser und Anreicherung) · Zink 25 mg · Jod 600 µg · Selen 255 µg · Eisen 40 mg (safe level) · Calcium 2500 mg · Nicotinsäure 10 mg.

Ausnahme Jod: getrocknete Algen (Kombu) können mit 1–2 g mehrere tausend µg liefern. Algen deshalb **nie als Tipp vorschlagen**.

### Einheiten und Umrechnung (Fehlerquelle Nr. 1)

| Nährstoff | Was die App rechnet | BLS 4.0 | Open Food Facts | Achtung |
|---|---|---|---|---|
| Vitamin A | µg **RAE** | VITAA (RAE) und VITA (RE) | „vitamin-a“, laut EU-Recht RE | Mit RE wird pflanzliches Vitamin A etwa doppelt überschätzt. BLS: VITAA nehmen. OFF: als RE behandeln und größere Spanne geben |
| Vitamin E | mg α-Tocopherol | VITE = α-Tocopherol | vitamin-e | Synthetisches „all-rac“ auf Etiketten zählt nur halb |
| Niacin | mg Niacin-Äquivalente | NIAEQ (mit Tryptophan) | vitamin-pp (meist nur Niacin) | OFF-Werte unterschätzen leicht |
| Folat | µg Folat-Äquivalente | FOL = Nahrungsfolat + **1,7** × Folsäure | vitamin-b9 | DGE rechnet Folsäure mit Faktor **2**. Unterschied ist klein, aber dokumentieren |
| Salz / Natrium | g Salz | NACL, NA | salt, sodium | Salz = Natrium × 2,5 |
| Vitamin D | µg | VITD (D2 + D3) | vitamin-d | 1 µg = 40 IE |
| Alle OFF-Felder | | | **g pro 100 g/ml** | mg = × 1000, µg = × 1.000.000 |

## 6. Bewertungszeitraum und Mindestdaten

| Anzeige | Zeitraum | Erst anzeigen ab |
|---|---|---|
| kcal, Eiweiß, Kohlenhydrate, Fett | täglich (dazu Wochenschnitt) | 1 Tag |
| Ballaststoffe, Salz, gesättigte Fette, Zucker | 7 Tage | 4 protokollierten Tagen, mind. 1 Wochenendtag |
| Calcium, Magnesium, Kalium, Zink, Folat, Vitamin C, E, K, B1, B2, Niacin, B6 | 7 Tage, dazu Trend über 4 Wochen | 4 Tagen |
| Eisen | 14 Tage | 7 Tagen |
| Vitamin A, D, B12, Jod, EPA+DHA | 28 Tage | 10–14 Tagen |

Begründung: Gute Quellen für A, D, B12, Jod und EPA+DHA (Leber, Fisch) isst man selten, dafür in großen Mengen, und der Körper speichert sie lange (B12 für Jahre). Wasserlösliche Vitamine wie C und B1 werden schnell ausgeschieden. Singh et al. 2025 (958 Erwachsene, über 23.000 Protokolltage) fanden, dass 3–4 Tage mit einem Wochenendtag für die meisten Nährstoffe stabile Werte liefern. Basiotis 1987 brauchte viel mehr Tage, misst aber die exakte individuelle Zufuhr (±10 %), was eine App nicht leisten muss.

Weitere Regeln:
- Ein Tag zählt nur als „protokolliert“, wenn mindestens etwa 60–70 % des üblichen Energiebedarfs eingetragen sind. Sonst würden halb erfasste Tage alles nach unten ziehen. (Eigene Heuristik, nicht aus Fachliteratur.)
- Bei zu wenig Daten: „Noch zu wenig Einträge für eine Einschätzung“ statt einer Zahl.

## 7. Sonderfälle

| Nährstoff | Problem | Darstellung |
|---|---|---|
| **Vitamin D** | Die Haut bildet 80–90 % mit Sonnenlicht. Essen liefert meist nur 2–4 µg/Tag gegenüber 20 µg. Von Oktober bis März reicht die Sonne in DE nicht. | Keine Prozentanzeige. Text: „Vitamin D bildet dein Körper vor allem mit Sonnenlicht. Deine Lebensmittel lieferten im Schnitt X µg pro Tag.“ Im Winter Hinweis, dass nur ein Bluttest Klarheit gibt und man das ärztlich besprechen kann. Keine Präparat-Empfehlung. |
| **Jod** | Hauptquelle ist Jodsalz (ca. 20 µg pro g Salz). Datenbanken rechnen meist mit unjodiertem Salz, Etiketten zeigen Jodsalz nur in der Zutatenliste. Nur noch ca. 9–13 % des Brots und ca. 34 % der Wurst werden mit Jodsalz hergestellt. | Spanne anzeigen: „ohne Jodsalz X µg, mit Jodsalz im Haushalt bis ca. Y µg“. Profilfrage Jodsalz. Bei OFF-Zutaten „Jodsalz“ oder „iodiertes Speisesalz“ einen Hinweis setzen. |
| **Salz** | Salzen beim Kochen und am Tisch fehlt. | „Mindestens X g aus erfassten Lebensmitteln, Salz beim Kochen nicht enthalten.“ |
| **Mineralwasser** | Magnesium zwischen ca. 1 und über 120 mg/l. In OFF hat nur 43 % der Wässer einen Magnesiumwert, und Einheitenfehler (Faktor 10) sind häufig. | „Kann Mineralstoffe enthalten, Werte fehlen. Vom Etikett nachtragen?“ Eingabe in mg/l (so steht es auf dem Etikett), App rechnet um. Plausibilitätsgrenze, z. B. Mg > 500 mg/l nachfragen. |
| **Leitungswasser** | Regional sehr unterschiedlich. | Optional später: Werte des eigenen Wasserversorgers eintragen. |
| **Vitamin K, Biotin** | Darmbakterien bilden einen Teil. | Nicht als Lücke werten. |
| **Präparate** | App sieht sie nicht. | Profilschalter, siehe Abschnitt 4. |

## 8. Datenlage und Herkunft je Wert

### BLS 4.0 (Max Rubner-Institut, CC BY 4.0)

- 7.140 Lebensmittel, 138 Komponenten, Excel-Datei. Je Komponente drei Spalten: **Wert, Datenherkunft, Referenz**. Fehlende Werte sind leer und bedeuten ausdrücklich **nicht 0**.
- Die Datenherkunft hat 13 Kategorien (Analyse, Rezeptberechnung, Literatur, Label, übernommener Wert von ähnlichem Lebensmittel, logische Null …). Damit kann die App die Spanne je Wert ehrlich setzen.
- Kürzel nach INFOODS: Magnesium **MG** (nicht mehr MMG wie in BLS 3), Jod **ID**.
- **Selen fehlt komplett.**
- Die heutige `public/bls.json` enthält nur Name und Makros, **keinen BLS-Code**. Ein Skript, mit dem sie erzeugt wurde, liegt nicht im Repo.
- **Noch nicht gemessen:** wie vollständig Jod, Vitamin D usw. im BLS 4.0 gefüllt sind, weil blsdb.de aus der Cloud-Umgebung gesperrt ist. Das Skript [`tools/recherche/bls_fuellquote.py`](../tools/recherche/bls_fuellquote.py) ist fertig und braucht nur die Excel-Datei.

### Open Food Facts (gemessen am Export vom 21.12.2026, 254.778 App-taugliche DE/AT-Produkte)

| Feld | gefüllt |
|---|---|
| Salz | 86 % |
| Ballaststoffe | 50 % |
| Calcium, Eisen, Magnesium, Kalium, Zink, Jod, Vitamine | je 18–20 % |
| ALA, EPA, DHA | ca. 8 % |
| Vitamin K | 1 % |

- **Die meisten OFF-Mikronährstoffwerte sind keine Etikettwerte.** 55–70 % der Mineralstoffwerte haben 6 oder mehr Nachkommastellen (z. B. Magnesium 0,00836779150390625 g), Zucker und Natrium nur zu 3–4 %. OFF schätzt sie seit dem neuen Nährwertmodell (März 2026) aus der Zutatenliste. Echte Etikettwerte gibt es vermutlich nur bei 5–7 % der Produkte, vor allem angereicherte (Cerealien, Pflanzendrinks, Proteinprodukte, Wasser).
- Die OFF-API v3 soll je Nährstoff die Quelle liefern (Packung, Hersteller, geschätzt). Das muss beim Bau geprüft werden. Bis dahin gelten OFF-Mikronährstoffe als „geschätzt“.
- Einheitenfehler kommen vor (Werte über 1000 g/100 g). **Plausibilitätsgrenzen je Nährstoff sind Pflicht.**
- **Kategorien:** 62 % der Produkte haben eine, bei beliebten Produkten 82 %. Von den 30 häufigsten lassen sich 14 gut, 9 mittel und 7 schlecht einem BLS-Eintrag zuordnen. Für brauchbare Abdeckung braucht es eine Zuordnung für etwa 300–500 Kategorien, mit Rückfall auf die nächsthöhere Kategorie und dann Namensabgleich.

### Vorschlag Herkunftskennzeichen und Spannen

| Code | Herkunft | Spanne (Vorschlag, noch zu kalibrieren) |
|---|---|---|
| `n` | vom Nutzer nachgetragen | wie Etikett |
| `e` | Etikett / Hersteller | ca. −35 % / +50 % (EU-Toleranzen, Wert nicht nachgeprüft) |
| `b` | BLS, analysiert oder berechnet | ±25 % |
| `bu` | BLS, übernommen oder aus anderer Datenbank | ±40 % |
| `o` | OFF-Schätzung oder OFF ohne Quellenangabe | ±50 % |
| `k` | geschätzt über OFF-Kategorie → BLS | ±50–100 % je nach Güte der Zuordnung |
| fehlt | unbekannt → Liste „Nicht mitgerechnet“ | Untergrenze 0, Obergrenze typischer Kategorie-Höchstwert |

Vorrang: `n` > `e` > `b` > `bu` > `o` > `k`. Ein fehlender Wert ist immer „unbekannt“, nie 0. Die Spannen sind eine eigene Abschätzung und keine Statistik.

Daraus entsteht die Anzeige „Magnesium 50 %, realistisch 35–70 %“. Je mehr nachgetragen wird, desto enger wird die Spanne.

### Technische Empfehlungen

- Neues Skript `tools/bls_bauen.py`, das aus der BLS-Excel-Datei baut und den **BLS-Code** als stabile ID mitführt. Alte Einträge mit ID `bls:<Name>` über eine Namensliste zuordnen (alte Sicherungen müssen lesbar bleiben).
- Mikronährstoffe in eine eigene Datei `bls-mikro.json` (geschätzt 300–450 KB gzip), die erst im Gesundheits-Tab geladen wird. Die Suche bleibt so schnell wie heute.
- Jeder Tagebucheintrag speichert eine Kopie seiner Mikronährstoffmengen samt Herkunft (nur gefüllte Felder), damit spätere Änderungen am Lebensmittel alte Wochen nicht verändern.
- Offline-Produktliste (`produkte.txt`) bekommt keine Mikronährstoffe, höchstens eine Zuordnung Kategorie → BLS-Code.
- Lizenz: BLS-Quellenangabe bleibt drin. Eine Zuordnungstabelle, die OFF-Daten enthält, fällt unter die ODbL (Share-Alike).

## 9. Lebensmittel-Tipps je Nährstoff

Erste Liste für die Vorschläge. **Die Gehaltswerte für die App sollen aus BLS 4.0 kommen**, nicht aus dieser Liste. Vorschläge möglichst aus Lebensmitteln, die die Person ohnehin öfter isst. Höchstens 1–2 Tipps pro Woche.

| Nährstoff | Alltägliche Quellen in DE/AT | Nicht vorschlagen / Hinweis |
|---|---|---|
| Ballaststoffe | Vollkornbrot (größte Quelle in DE), Haferflocken, Hülsenfrüchte, Leinsamen, Beeren, Kohl, Äpfel | |
| Magnesium | Haferflocken, Vollkornbrot, Kürbis- und Sonnenblumenkerne, Mandeln, Cashews, Linsen, Haselnüsse, magnesiumreiches Mineralwasser (> 50 mg/l) | |
| Calcium | Joghurt, Milch, Hartkäse (Emmentaler, Gouda), Grünkohl, Brokkoli, calciumreiches Wasser (> 150 mg/l), angereicherte Pflanzendrinks, Tofu mit Calciumsulfat | **Spinat nicht** als Calciumquelle (nur ca. 5 % werden aufgenommen) |
| Eisen | Linsen, weiße Bohnen, Kichererbsen, Haferflocken, Hirse, Kürbiskerne, Rindfleisch | Tipp: mit Vitamin C kombinieren (Paprika, Orange, Beeren), Tee und Kaffee mit Abstand zur Mahlzeit |
| Zink | Rindfleisch, Käse, Haferflocken, Kürbiskerne, Linsen | Einweichen, Keimen, Sauerteig verbessern die Aufnahme |
| Jod | Seefisch (Seelachs, Kabeljau), Milch und Milchprodukte, Eier, Jodsalz im Haushalt | **Keine Algen** (Überdosierung möglich) |
| Folat | Feldsalat, Spinat, Erbsen, Grünkohl, Brokkoli, Paprika, Kohlrabi, Haferflocken, Erdbeeren, Orangen | Hitze- und lichtempfindlich: dünsten statt kochen |
| Kalium | Kartoffeln, Hülsenfrüchte, Bananen, Tomaten, Nüsse, Spinat | |
| Vitamin C | Paprika, Brokkoli, Kohl, Zitrusfrüchte, Beeren, Kartoffeln | |
| Vitamin B12 | Fleisch, Fisch, Milchprodukte, Eier | Vegan nur über Präparat oder angereicherte Produkte (DGE 2024) |
| EPA+DHA | Hering, Makrele, Lachs; vegan Algenöl | Leinöl und Walnüsse liefern nur ALA |
| ALA | Leinöl, Rapsöl, Walnüsse, Leinsamen, Chiasamen | |
| Vitamin E | Rapsöl, Sonnenblumenöl, Weizenkeimöl, Nüsse | |
| Vitamin D | Hering, Makrele, Lachs, Eier, Pilze | Essen deckt den Bedarf selten, siehe Abschnitt 7 |

Vegetarisch/vegan geeignete Vorschläge bevorzugen, wenn das Profil das angibt (Ernährungsform als Profilfrage).

## 10. Kommunikation und Recht

### So reden, dass es hilft und nicht verunsichert

Grundlage: Studien zu Kalorien-Trackern und Essstörungen. Bei Menschen mit Essstörung gaben 73 % der MyFitnessPal-Nutzenden an, die App habe zur Erkrankung beigetragen (Levinson 2017). Bei Personen mit niedrigem Risiko fand eine Studie keinen Schaden (Hahn 2021). Schaden entsteht vor allem durch starre Ziele, Farbcodes, Warnungen und Streaks (Eikey 2021).

- **Keine roten Ampeln**, keine Bewertung einzelner Tage, keine Warnungen, keine Streaks.
- **Stufen statt Zahlen** im Überblick, z. B. „gut abgedeckt“, „im Blick behalten“, „öfter einbauen“. Prozent und Spanne erst beim Antippen.
- **Zuerst das Positive**, dann höchstens 1–2 Ideen. Beispiel: „Ballaststoffe liefen diese Woche richtig gut. Bei Magnesium kam eher wenig aus deinen Lebensmitteln. Ideen: Haferflocken, Kürbiskerne, Linsen.“
- **Nicht „Mangel“ sagen**, sondern „aus deinen Einträgen geschätzt“. Zufuhr unter dem Referenzwert ist kein Mangel; das zeigt nur ein Bluttest.
- Lebensmittel nie als „gut“ oder „schlecht“ bewerten.
- Den Gesundheits-Tab ausblendbar machen. Optional später: dezenter Hinweis auf Beratung bei Essstörungen.

### Recht (nur Hinweis, keine Rechtsberatung)

- **Medizinprodukt:** Eine Ernährungs-App ohne medizinischen Zweck ist in der Regel keins (BfArM, MDCG 2019-11 Rev. 1). Das ändert sich, wenn sie für Einzelne **Diagnose, Überwachung oder Therapie** nahelegt, z. B. „Du hast Eisenmangel“ oder „Nimm 2.000 IE Vitamin D“. Ein Disclaimer allein hilft dann nicht. Also: bei „Zufuhr aus Lebensmitteln“ bleiben, keine Dosierungen, kein Krankheitsbezug.
- **Health-Claims-Verordnung 1924/2006:** betrifft Werbung für bestimmte Produkte. Tipps allgemein halten („Hülsenfrüchte liefern Eisen“), keine Marken mit Gesundheitsversprechen.

## 11. Wo sich die Quellen widersprechen

| Thema | Widerspruch | Entscheidung für die App |
|---|---|---|
| Vitamin D | DGE 20 µg, EFSA/USA 15 µg, Etikett-NRV 5 µg | DGE, aber ohne Prozentanzeige |
| Vitamin E | DGE 8 mg (neu 2025), EFSA 13/11 mg, USA 15 mg | DGE 8 mg mit α-Tocopherol aus BLS |
| B12 | DGE/EFSA 4 µg, USA 2,4 µg | DGE, als Orientierung |
| Folat | DGE 300 µg, EFSA 330 µg, USA 400 µg | DGE |
| Kalium | DGE 4000 mg, EFSA 3500 mg, USA 3400/2600 mg | DGE, als Orientierung |
| Magnesium | DGE/EFSA 350/300 mg, USA 400–420/310–320 mg | DGE |
| Ballaststoffe | DGE ≥ 30 g, EFSA/WHO 25 g | DGE, Text kann „mindestens 25–30 g“ sagen |
| Eisen nach Menopause | DGE 14 mg, EFSA 11 mg, USA 8 mg | DGE |
| Salz | DGE ≤ 6 g, WHO < 5 g | DGE 6 g als Obergrenze |
| Vitamin-D-Status DE | 61,6 % unter 50 nmol/l (RKI-Studie) vs. ca. 56 % (BfR) | Nur allgemein „viele Menschen“ sagen |
| Protokolltage | 3–5 Tage (Singh 2025) vs. Wochen bis Monate (Basiotis 1987) | Singh, Werte als Schätzung kennzeichnen |
| Jod-Referenzwert | ältere Quellen 200 µg, DGE seit 2025 150 µg | 150 µg |
| Folat-Formel | BLS: Folsäure × 1,7, DGE: × 2 | BLS-Wert übernehmen, Abweichung ist klein |

Die Gründe sind meist unterschiedliche Methoden (Biomarker, Bilanzstudien oder beobachtete Zufuhr) und unterschiedliche Einheiten. Details in [`referenzwerte.md`](recherche/referenzwerte.md), Abschnitt 7.

## 12. Offen vor dem Bau

1. ~~**BLS-Füllquote messen**~~ erledigt, siehe Abschnitt 13. (Jod, Vitamin D, Vitamin K, B12, Einzelfettsäuren). Die BLS-Excel-Datei muss dafür von einem Rechner mit Zugang zu blsdb.de geladen werden; dann `python3 -I tools/recherche/bls_fuellquote.py BLS_4_0_Daten_2025_DE.xlsx`.
2. **OFF-API v3 prüfen:** Liefert sie je Nährstoff die Quelle (Packung, Hersteller, geschätzt)?
3. ~~**DGE-Erratum Mai 2026** einsehen~~ erledigt am 24.12.2026: betrifft nur eine Spaltenüberschrift bei Ballaststoffen.
4. Einige EFSA-Bedarfswerte sind nur über Sekundärquellen belegt (siehe `referenzwerte.md`, Abschnitt 9). Für die App unkritisch, weil DGE die Hauptquelle ist.
5. Prüfen, ob BLS-Werte für Brot und Wurst schon Jodsalz annehmen.
6. Spannen je Herkunft an echten Daten kalibrieren (z. B. Etikett gegen BLS bei Produkten, die beides haben).

## 13. Umsetzung (Gesundheits-Tab, Dezember 2026)

- **BLS-Füllquote gemessen** (BLS_4_0_Daten_2025_DE.xlsx von blsdb.de/download): fast alle Nährstoffe bei 94–100 % der Lebensmittel gefüllt, Jod 87 %, EPA+DHA 91 %. Datenherkunft: Rezeptberechnung, Formelberechnung, Analyse, Aggregation, Literatur, Musterberechnung, Labelangabe und logische Null zählen als `b` (±25 %), übernommene Werte, andere Nährstoffdatenbanken und Reskalierung als `u` (±40 %).
- Mikronährstoffe stehen in `public/bls-mikro.json` (ca. 380 KB komprimiert), verknüpft über den Namen, damit `public/bls.json` und alte Einträge mit `bls:<Name>` unverändert bleiben.
- **Kein Schnappschuss je Eintrag**: Abweichend von Abschnitt 8 rechnet die App die Werte beim Öffnen aus dem Lebensmittel aus. Vorteil: alte Einträge bekommen sofort Werte, auch rückwirkend. Nachteil: Ändert man später ein Lebensmittel, ändern sich auch alte Wochen. Neue Einträge speichern die Grammzahl (`gramm`), damit die Menge auch bei 0-kcal-Getränken stimmt.
- **OFF-Kategorien → BLS**: 452 Kategorien von Hand zugeordnet (`tools/kategorien/zuordnung.txt`), dazu 140 Gerichte der eingebauten Liste. Gemessen am OFF-Export: 45 % der DE/AT-Produkte haben Kategorien, davon werden 62 % zugeordnet (Güte 1: 43 %, 2: 30 %, 3: 27 %). Mineralwasser wird bewusst nicht zugeordnet, sondern als „wahrscheinlich enthalten, Werte fehlen“ geführt.
- **OFF-Werte**: Ballaststoffe, Salz, gesättigte Fette, Zucker gelten als Etikett. Mineralstoffe und Vitamine gelten als Etikett, wenn sie höchstens 4 gültige Stellen haben, sonst als OFF-Schätzung. Für Produkte aus der Offline-Liste holt der Tab Kategorien und Werte beim Öffnen von der OFF-API nach (höchstens 25 je Öffnen, nur auf dem Gerät gespeichert). Ob die API v3 die Quelle je Nährstoff liefert, ist weiter offen.
- **Rechnung**: Ein Tag zählt ab 60 % des Tagesziels. Mitte = erfasste Menge plus Hochrechnung der Einträge ohne Wert (gleiche Dichte pro kcal). Spanne = Wurzel der Quadratsumme der Einzelspannen plus 10 % für Portionsgrößen; nach oben zusätzlich die halbe Hochrechnung und für Wasser ohne Werte der typische Höchstwert. Jodsalz: „ja“ +30 µg (Spanne +60), „weiß nicht“ nur Spanne +60.
- **Stufen**: ab 90 % „gut abgedeckt“, 67–90 % „im Blick behalten“, darunter „öfter einbauen“ (aber „im Blick behalten“, wenn die Spanne 100 % erreicht). Obergrenzen: „im Rahmen“, bis 130 % „im Blick behalten“, darüber „eher viel“. Unter 50 % Erfassung keine Bewertung.
- **Gemeinsame Datenbank**: Spalte `produkte.mikro` (Nachrüsten mit `supabase/2026-12-gesundheit.sql`). Geteilt werden nur Etikett- und nachgetragene Werte. Fremde Produkte darf jeder um fehlende Nährstoffe ergänzen, vorhandene Werte bleiben.

## 14. Wichtigste Quellen

- DGE/ÖGE-Referenzwerte, 3. Auflage 2025: https://www.dge.de/wissenschaft/referenzwerte/ und Erläuterungen https://www.dge.de/fileadmin/dok/wissenschaft/referenzwerte/DGE_Referenzwerte_Erlaeuterungen_zur_3._Auflage_2025.pdf
- EFSA, Overview on Tolerable Upper Intake Levels, Version 11 (2025): https://www.efsa.europa.eu/sites/default/files/2024-05/ul-summary-report.pdf
- EFSA DRV Summary Report 2017: https://www.efsa.europa.eu/sites/default/files/2017_09_DRVs_summary_report.pdf
- NASEM / NIH ODS Dietary Reference Intakes: https://ods.od.nih.gov/HealthInformation/nutrientrecommendations.aspx
- WHO Fact Sheet Healthy diet (2026): https://www.who.int/news-room/fact-sheets/detail/healthy-diet
- VO (EU) 1169/2011, Anhang XIII (NRV): https://eur-lex.europa.eu/eli/reg/2011/1169/oj/deu
- BLS 4.0, Max Rubner-Institut (CC BY 4.0): https://blsdb.de/
- Open Food Facts, Datenexport (ODbL): https://openfoodfacts-ds.s3.eu-west-3.amazonaws.com/en.openfoodfacts.org.products.csv.zst und Blog zum Nährwertmodell 2026: https://blog.openfoodfacts.org/?p=7701
- MRI, Einordnung Ballaststoffe 2026: https://www.mri.bund.de/fileadmin/MRI/Veroeffentlichungen/Wissenschaftliche_Einordnung/2026-06-Ballaststoffe_Einordnung_bfrei.pdf
- BfR zu Jod (2022, 2026) und Vitamin D: https://www.bfr.bund.de/
- Rabenberg et al. 2015, Vitamin-D-Status DEGS1: https://pubmed.ncbi.nlm.nih.gov/26162848/
- Österreichischer Ernährungsbericht 2012
- Singh, Verest, Salathé 2025, Eur J Clin Nutr: https://pmc.ncbi.nlm.nih.gov/articles/PMC12537485
- Levinson 2017 (PMC5700836), Hahn 2021 (PMC9109125), Eikey 2021 (PMC8485346)
- BfArM zu Medical Apps: https://www.bfarm.de/EN/Medical-devices/_FAQ/Differentiation/MedicalApps/liste.html

Alle weiteren Quellen mit Abrufstand stehen in den drei Dateien unter [`docs/recherche/`](recherche/).
