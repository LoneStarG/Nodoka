# Datenverfügbarkeit Mikronährstoffe: BLS 4.0 und Open Food Facts

Stand: 21.12.2026. Zweck: Grundlage für einen Wochenbericht zu Vitaminen, Mineralstoffen, Ballaststoffen und Fettsäuren im Kcal-Tracker.

**Kennzeichnung:** **[gemessen]** = in dieser Untersuchung selbst ausgezählt. **[Doku]** = aus offizieller Dokumentation oder Fremdquelle übernommen. **[vermutet]** = eigene Einschätzung oder Schlussfolgerung, nicht geprüft.

---

## Kurzfassung

1. **BLS 4.0 hat alles Wichtige außer Selen.** 7.140 Lebensmittel × 138 Komponenten, darunter Jod, Vitamin D, B12, Folat-Äquivalent, Vitamin A (RE *und* RAE), Niacin-Äquivalent, ALA/EPA/DHA einzeln, Ballaststoffe, Zucker, Salz, Mineralstoffe. Zu jedem Wert gibt es ein **Herkunftskennzeichen** (13 Kategorien, z. B. Analyse, Literatur, übernommener Wert). Fehlende Werte bleiben leer und gelten ausdrücklich nicht als Null. **[Doku]**
2. **Die Füllquote je Nährstoff in BLS 4.0 konnte ich nicht messen.** blsdb.de und openagrar.de sind in dieser Umgebung gesperrt (Proxy 403). Ein fertiges Auswertungsskript liegt bereit. Ein Hinweis auf Lücken ist aber messbar: Selbst im heutigen `bls.json` fehlt bei 23 Einträgen Eiweiß und bei 28 Fett. **[gemessen]**
3. **Open Food Facts (DE/AT):** Ballaststoffe sind bei 50 % der App-tauglichen Produkte angegeben, Salz/Natrium bei 86 %. Mineralstoffe und Vitamine sind bei rund 18–20 % gefüllt. **[gemessen]** Diese Mikronährstoffwerte sind aber **zum großen Teil keine Etikettwerte, sondern Schätzungen**, die Open Food Facts selbst aus der Zutatenliste errechnet: 55–70 % von ihnen haben 6 und mehr signifikante Stellen (z. B. 0,00836779150390625 g Magnesium), bei Zucker und Natrium sind es nur 3–4 %. **[gemessen]** Dass es sich um ein geschätztes Set handelt, ist **[vermutet]**. Es passt zum neuen OFF-Nährwertmodell vom März 2026, das geschätzte Werte als eigenes Set führt und im Gesamtset mit den Etikettwerten mischt **[Doku]**. Im CSV-Export lässt sich die Herkunft je Wert nicht erkennen.
4. **Kategorien:** 62 % der App-tauglichen DE/AT-Produkte haben Kategorien, bei den beliebten Produkten 82 %. Brauchbar spezifisch ist die Hauptkategorie bei 58 % **[gemessen]**. Knapp die Hälfte der 30 häufigsten Hauptkategorien (14) lässt sich gut einem BLS-Eintrag zuordnen **[vermutet]**.
5. **Mineralwasser:** 1.366 DE/AT-Produkte. Magnesium ist bei 43 % angegeben, Calcium bei 42 % **[gemessen]**. Es kommen Einheitenfehler vor, z. B. mg/l statt mg/100 ml (Faktor 10) **[gemessen an Stichprobe]**.
6. **Größe:** Eine `bls.json` mit 25 zusätzlichen Nährstoffen wiegt gzip-komprimiert etwa 300–450 KB (heute 113 KB). Mit Herkunftskennzeichen sind es bis etwa 520 KB. **[gemessen an synthetischen Daten, echte Daten vermutlich kleiner]**

---

## 1. BLS 4.0

### 1.1 Download und Herkunft

| Punkt | Befund | Art |
|---|---|---|
| Herausgeber, Lizenz | Max Rubner-Institut (2025), CC BY 4.0, DOI 10.25826/Data20251217-134202-0 | [Doku] |
| Download | https://blsdb.de/download, ZIP `BLS_4_0_2025_DE.zip` (~14 MB) mit token-geschütztem Link | [Doku, Fremd-PR] |
| Erreichbarkeit hier | blsdb.de, www.blsdb.de und www.openagrar.de sind gesperrt (Proxy 403). Die Rohdatei konnte nicht geladen werden. | [gemessen] |
| Bisherige Erzeugung von `public/bls.json` | **Im Repo gibt es kein Skript dafür**, weder auf main noch auf den Branches wlo0ky, om9rxb, wosq6w oder 3vrtbs. Laut Commit `ffded72` und README wurde die Datei einmalig aus BLS 4.0 erzeugt. Sie enthält 7.140 Zeilen `[Name, kcal, Eiweiß, Fett, KH]` **ohne BLS-Code**. In `src/bls.ts` ist die ID `bls:<Name>`. Das einzige Werkzeug im Repo ist `tools/produkte_bauen.py` (OFF) auf Branch wlo0ky. | [gemessen] |

**Empfehlung:** Ein Skript `tools/bls_bauen.py` ins Repo legen und den **BLS-Code** (z. B. `F301100`) als stabile ID mitführen. Über diesen Code laufen später die Kategorie-Zuordnung und Updates.

### 1.2 Aufbau der Datei [Doku]

- **Dateien:** `BLS_4_0_Daten_2025_DE.xlsx` (Hauptdatei, 14.093.078 Byte), `BLS_4_0_Components_DE_EN.xlsx` (Komponentenliste), `BLS_4_0_Dokumentation_DE.pdf`.
- **Format:** Excel (.xlsx), Dezimalkomma.
- **Spalten:** A = BLS Code, B = Lebensmittelbezeichnung, C = Food name. Danach folgen **je Komponente drei Spalten**: Wert, Datenherkunft, Referenz. Die Einheit steht im Spaltenkopf, z. B. „FIBT Ballaststoffe, gesamt [g/100g]“.
- **Fehlende Werte:** Die Zelle bleibt leer (Anzeige „-“). Zitat aus der Doku: „Ein fehlender Wert ist nicht gleichbedeutend mit Null“.
- **Sonderwerte:** „TR“ steht für Spuren (geschätzt, > 0), „<LOQ“ und „<LOD“ für Werte unter der Bestimmungs- bzw. Nachweisgrenze.
- **Datenherkunft je Wert (13 Kategorien):** Analyse, Rezeptberechnung, Musterberechnung, Literatur, Aggregation, Labelangabe, Nährstoffdatenbank (z. B. EuroFIR, USDA), Übernommener Wert (von ähnlichem Lebensmittel), Reskalierung, Logische Null, Logische Annahme, Spuren, Formelberechnung.
- **Summenparameter:** „immer berechnet“ (z. B. Energie, CHO, FASAT) oder „teilweise berechnet“ (z. B. PROT625, FIBT, VITA). „Teilweise berechnet“ heißt: Der Wert wird nur dann aus Einzelwerten gebildet, wenn alle vorliegen, sonst aus der Quelle übernommen.
- **Umfang:** 7.140 Lebensmittel, 138 Komponenten.
- **Codes:** Die Lebensmittelcodes beginnen mit einem Buchstaben für die Hauptgruppe. Die Gruppen X und Y sind zusammengesetzte Gerichte.

**Achtung, Kürzel:** BLS 4.0 verwendet INFOODS/EuroFIR-Tagnames (Magnesium = **MG**, Jod = **ID**). Kürzel wie **MMG** stammen aus BLS 3.x und gelten nicht mehr.

### 1.3 Komponenten (138) [Doku]

| Gruppe (Anzahl) | Codes |
|---|---|
| Energie (2) | ENERCJ kJ, ENERCC kcal |
| Makronährstoffe (9) | WATER, PROT625, FAT, CHO, FIBT, ALC, OA, ASH, POLYL (g) |
| Kohlenhydrate (11) | GLUS, FRUS, GALS, MNSAC, SUCS, MALS, LACS, DISAC, SUGAR, OLSAC, STARCH (g) |
| Ballaststoffe (6) | FIBLMW, FIBHMW, FIBINS, FIBSOL, FIBHMWS, FIBHMWI (g) |
| Fettsäuren (36) | FASAT, FAMS, FAPU, FAPUN3, FAPUN6, FAX sowie 30 Einzelfettsäuren (g), darunter F18:3CN3 (ALA), F20:5CN3 (EPA), F22:5CN3 (DPA), F22:6CN3 (DHA), F18:2CN6 (LA) |
| Aminosäuren (19) | AAE9, ILE, LEU, LYS, MET, PHE, THR, TRP, VAL, HIS, ALA, ARG, ASP, CYS, GLU, GLY, PRO, SER, TYR (g) |
| Fettlösliche Vitamine (17) | VITA, VITAA, RETOL, CARTB, CAROTPAXB, VITD, ERGCAL, CHOCAL, VITK, VITK1, VITK2 (µg); VITE, TOCPHA, TOCPHB, TOCPHG, TOCPHD, TOCTRA (mg) |
| Wasserlösliche Vitamine (12) | THIA, RIBF, NIA, NIAEQ, PANTAC, VITC (mg); VITB6, BIOT, FOL, FOLFD, FOLAC, VITB12 (µg) |
| Elemente (16) | NA, CLD, K, CA, MG, P, S, FE, ZN (mg); ID, CU, MN, FD, CR, MO (µg); NACL Salz (g) |
| Organische Säuren (5) | ACEAC, CITAC, LACAC, MALAC, TARAC (g) |
| Zuckeralkohole (3) | MANTL, SORTL, XYLTL (g) |
| Sonstige (2) | CHORL Cholesterin (mg), NT Stickstoff (g) |

Die Summe ergibt genau 138. Das bestätigt: **Selen ist in BLS 4.0 nicht enthalten.**

Laut Doku wird VITB6 in µg geführt. Die genaue Einheit sollte man beim Import trotzdem aus dem Spaltenkopf lesen, wie es auch fremde Importer tun.

### 1.4 Prüfliste der gewünschten Nährstoffe

| Nährstoff | BLS 4.0 | Definition / Hinweis | OFF-Feld (Einheit immer g/100 g) |
|---|---|---|---|
| Jod | ✔ ID µg | „Iodid“ | iodine_100g |
| Vitamin D | ✔ VITD µg | = D2 (ERGCAL) + D3 (CHOCAL) | vitamin-d_100g |
| Vitamin B12 | ✔ VITB12 µg | | vitamin-b12_100g |
| Folat | ✔ FOL µg | **Folat-Äquivalent** = FOLFD + 1,7 × FOLAC (Folsäure) | vitamin-b9_100g (folates_100g fast leer) |
| Vitamin A | ✔ VITA µg **RE** und VITAA µg **RAE** | RE = Retinol + β-Carotin/6 + andere Carotinoide/12; RAE = Retinol + β-Carotin/12 + andere/24 | vitamin-a_100g (Etikett: µg, laut EU-Recht als RE) |
| Vitamin E | ✔ VITE mg | **nur α-Tocopherol** (VITE = TOCPHA), keine Tocopheroläquivalente | vitamin-e_100g |
| Niacin | ✔ NIA mg und NIAEQ mg | NIAEQ = Niacin + Tryptophan(mg)/60 | vitamin-pp_100g |
| Omega-3 | ✔ einzeln: ALA, EPA, DPA, DHA und Summe FAPUN3 | FAPUN3 = 18:3n3 + 18:4n3 + 20:5n3 + 22:5n3 + 22:6n3 | alpha-linolenic-acid_100g, eicosapentaenoic-acid_100g, docosahexaenoic-acid_100g (omega-3-fat_100g fast leer) |
| Ballaststoffe | ✔ FIBT g | | fiber_100g |
| Zucker | ✔ SUGAR g | | sugars_100g |
| Salz / Natrium | ✔ NACL g, NA mg | | salt_100g / sodium_100g |
| Kalium, Calcium, Magnesium | ✔ K, CA, MG mg | | potassium_, calcium_, magnesium_100g |
| Eisen, Zink | ✔ FE, ZN mg | | iron_100g, zinc_100g |
| **Selen** | **✘ fehlt** | nur über OFF möglich, dort meist geschätzt | selenium_100g |

### 1.5 Füllquote BLS 4.0

| Messung | Ergebnis |
|---|---|
| Füllquote je Mikronährstoff | **nicht gemessen** (Datei nicht erreichbar) |
| Heutiges `bls.json` (aus BLS 4.0) | Eiweiß fehlt bei 23 von 7.140, Fett bei 28, KH bei 0 [gemessen] |
| Offizielle Angabe zur Vollständigkeit | keine. Die Doku nennt keinen Prozentwert [Doku] |

**[vermutet]** Anders als BLS 3.x, der praktisch lückenlos aufgefüllt war, erlaubt BLS 4.0 ausdrücklich Lücken. Am ehesten sind Jod, Vitamin D, Vitamin K, Biotin, Fluorid, Chrom und Molybdän unvollständig, ebenso Einzelfettsäuren bei zusammengesetzten Gerichten. Mineralstoffe und Ballaststoffe dürften weitgehend gefüllt sein. Ein großer Teil der Werte stammt vermutlich nicht aus Analysen, sondern ist übernommen, berechnet oder aus anderen Datenbanken. Das zeigt dann die Spalte Datenherkunft.

**Nachholen:** `python3 -I tools/recherche/bls_fuellquote.py BLS_4_0_Daten_2025_DE.xlsx` (braucht openpyxl). Voraussetzung: Die Datei wird auf einem Rechner mit Zugang zu blsdb.de geladen, oder blsdb.de wird für die Umgebung freigegeben. Das Skript gibt Füllquote und Herkunftsverteilung je Komponente aus.

---

## 2. Open Food Facts

### 2.1 Methode [gemessen]

- **Quelle:** `https://openfoodfacts-ds.s3.eu-west-3.amazonaws.com/en.openfoodfacts.org.products.csv.zst`, Stand 21.12.2026 11:32 GMT, 853 MB komprimiert, 4.977.482 Zeilen, 211 Spalten, davon 123 `_100g`-Nährstofffelder.
- **Verarbeitung:** Der Export wurde gestreamt (curl → zstd → Python) und nicht gespeichert. Es gab drei Durchläufe; im Ordner liegen nur die kleinen Ergebnis-JSONs.
- **Gruppen:**
  - **alle DE/AT:** `countries_tags` enthält en:germany oder en:austria (463.623 Produkte).
  - **App-tauglich:** dieselbe Plausibilitätsprüfung wie `tools/produkte_bauen.py`, also kcal 0–900 und Makros stimmig (254.778 Produkte).
  - **beliebt:** App-tauglich und mit Tag `top-N-de|at-scans` (139.832 Produkte).
  - **Mineralwasser:** `categories_tags` enthält en:mineral-waters (1.366 Produkte).
- **„Gefüllt“** heißt: Das Feld ist nicht leer. Ein Wert von 0 zählt dabei als gefüllt.

### 2.2 Füllquote je Nährstoff (DE/AT) [gemessen]

| Feld | alle DE/AT | App-tauglich | davon > 0 | beliebt |
|---|---|---|---|---|
| energy-kcal | 57,5 % | 100 % | 99,2 % | 100 % |
| sugars | 54,5 % | 95,6 % | 87,9 % | 98,1 % |
| saturated-fat | 52,6 % | 92,6 % | 82,7 % | 96,1 % |
| salt / sodium | 48,7 % | 86,0 % | 78,8 % | 92,5 % |
| **fiber** | 28,2 % | **50,0 %** | 40,1 % | 55,5 % |
| calcium | 11,5 % | 20,4 % | 20,1 % | 28,3 % |
| iron | 11,4 % | 20,4 % | 19,4 % | 28,1 % |
| vitamin-c | 11,4 % | 20,2 % | 16,3 % | 28,3 % |
| magnesium | 11,2 % | 20,0 % | 19,1 % | 28,1 % |
| vitamin-e | 11,2 % | 19,9 % | 18,3 % | 28,1 % |
| potassium | 11,1 % | 19,8 % | 19,5 % | 27,5 % |
| zinc | 11,1 % | 19,7 % | 18,9 % | 27,8 % |
| phosphorus | 11,0 % | 19,7 % | 18,5 % | 27,7 % |
| vitamin-a | 10,7 % | 19,2 % | 9,9 % | 27,0 % |
| vitamin-b6 | 10,6 % | 19,1 % | 18,3 % | 27,1 % |
| vitamin-d | 10,6 % | 19,0 % | 12,7 % | 26,7 % |
| vitamin-pp (Niacin) | 10,6 % | 18,9 % | 17,9 % | 27,0 % |
| selenium | 10,5 % | 18,8 % | 17,9 % | 26,6 % |
| vitamin-b1 / b2 | 10,4 % | 18,7 % | 17–18 % | 26,6 % |
| vitamin-b12 | 10,2 % | 18,3 % | 8,6 % | 26,1 % |
| iodine | 10,1 % | 18,2 % | 17,8 % | 25,9 % |
| vitamin-b9 (Folat) | 9,7 % | 17,5 % | 16,1 % | 24,9 % |
| polyunsaturated-fat | 5,1 % | 9,2 % | 8,8 % | 12,8 % |
| DHA / EPA | 4,6 % | 8,4 % | 5,5 % | 11,9 % |
| alpha-linolenic-acid | 4,4 % | 8,0 % | 7,7 % | 11,4 % |
| vitamin-k | 0,6 % | 1,0 % | 0,2 % | 1,1 % |
| omega-3-fat (Summe) | 0,0 % | 0,1 % | – | 0,1 % |
| folates | 0,0 % | 0,0 % | – | 0,0 % |

**Einheiten:** Alle OFF-Felder stehen in **g pro 100 g bzw. 100 ml**, auch Vitamine. Beispiel: vitamin-d 0,0000013 g = 1,3 µg. Für die App also mg = ×1.000 und µg = ×1.000.000.

**Auffällig:** Alle Mikronährstoffe sind fast gleich oft gefüllt (~18–20 %), auch exotische wie Pantothensäure, Mangan oder Vitamin K1 (phylloquinone 18,1 %). Auf deutschen Etiketten stehen diese fast nie. Das deutet auf eine **automatische Befüllung** hin.

### 2.3 Sind die OFF-Mikronährstoffe Etikettwerte? [gemessen + vermutet]

Prüfmerkmal: Etikettwerte sind gerundet (z. B. 0,025 g Mg) und haben wenige signifikante Stellen. Rechnerisch geschätzte Werte haben viele.

| Feld (App-tauglich) | gefüllt | davon ≥ 6 signifikante Stellen |
|---|---|---|
| sugars | 243.573 | 4,0 % |
| sodium | 218.991 | 2,9 % |
| fiber | 127.358 | 11,2 % |
| calcium | 52.069 | 65,3 % |
| magnesium | 50.917 | 65,7 % |
| potassium | 50.364 | 69,9 % |
| zinc | 50.295 | 60,1 % |
| iron | 51.892 | 57,4 % |
| iodine | 46.288 | 54,2 % |
| folate (b9) | 44.525 | 52,2 % |
| selenium | 47.975 | 49,9 % |
| ALA | 20.294 | 48,0 % |
| vitamin-d | 48.320 | 27,3 % |
| vitamin-b12 | 46.696 | 18,7 % |

- Nur bei 14.257 von 50.917 Produkten mit Magnesiumwert (28 %) sind alle sechs Mineralstoffe Mg, Ca, Fe, Zn, K und Jod „kurz“. Auch kurze Werte sind oft Tabellenwerte und keine Etikettangaben. Beispiel: Walnusskerne mit Mg 0,14, Ca 0,075, Jod 0,00001.
- **Typische Stichproben:**
  - Bounty Dark: Mg 0,00836779150390625 g
  - Bierwurst: Jod 0,0000248448625 g
  - Chio Party Mix: Vitamin D 0,000000116645158 g
  - Gemischte Fälle: Leerdammer hat Calcium 0,86 g (Etikett) neben Magnesium 0,011362625 (geschätzt).
- Bei rund 59 % dieser Produkte war `new-nutrition-bot` der letzte Bearbeiter. Das gilt aber für alle Felder gleich, auch für Zucker; daraus allein folgt also nichts.
- **[Doku]** Open Food Facts hat im März 2026 das Nährwertmodell umgestellt. Werte werden nach Quelle getrennt gespeichert: Verpackung, Hersteller, andere offene Datenbanken und **aus Zutaten geschätzt**. Ein aggregiertes Set kombiniert diese Quellen, Herstellerwerte und Etikettwerte haben Vorrang, und es soll **je Nährstoff die Quelle angeben**. Das Schema heißt `product_nutrition_v3.5` in der OpenAPI-Doku.
- **[vermutet]** Der CSV-Export enthält dieses aggregierte Set ohne Quellenangabe. Etwa zwei Drittel der Mikronährstoffwerte sind Schätzungen aus Zutatenlisten, vermutlich über eine Tabelle wie CIQUAL. Echte Etikettwerte für Mikronährstoffe gibt es wohl nur bei ~5–7 % der DE/AT-Produkte, typischerweise angereicherte Produkte wie Cerealien, Proteinpulver, Pflanzendrinks, Milch und Mineralwasser.
- **Konsequenz:** Ein OFF-Mikronährstoffwert darf nicht automatisch als „gemessen/Etikett“ gelten. Die App sollte über die API v3 das Quellenfeld je Nährstoff abfragen. Das ging hier nicht, weil world.openfoodfacts.org gesperrt ist; es muss in der App-Entwicklung geprüft werden. Ohne Quellenangabe sind OFF-Mikronährstoffe als „geschätzt“ zu behandeln.
- **Ausreißer:** Bei Produkten mit Jodwert haben 18 einen Magnesiumwert über 1 g/100 g und 18 einen Calciumwert über 3 g/100 g. Maxima bis über 1.000 g/100 g zeigen Einheitenfehler. Eine Plausibilitätsgrenze je Nährstoff ist Pflicht.

### 2.4 Kategorien [gemessen]

| Gruppe | categories_tags gefüllt | spezifische Hauptkategorie | nur grob (groceries, beverages …) | keine |
|---|---|---|---|---|
| alle DE/AT | 45,3 % | – | – | – |
| App-tauglich | 62,0 % | 58,1 % | 3,9 % | 38,0 % |
| beliebt | 81,8 % | – | – | – |

`categories_tags` ist hierarchisch, deshalb stehen oben die Sammelbegriffe: plant-based-foods-and-beverages (61.094), plant-based-foods (54.156), snacks (24.422), sweet-snacks (19.809), cereals-and-potatoes (19.563), dairies (18.861), beverages (18.327) usw. Für die Zuordnung taugt nur die **spezifischste** Kategorie (`main_category` bzw. der letzte Tag).

#### Die 30 häufigsten Hauptkategorien (App-tauglich) und ihre BLS-Zuordnung

Die Bewertung der Zuordnung ist **[vermutet]**: gut = ein BLS-Eintrag oder eine kleine Gruppe passt, die Streuung der Mikronährstoffe ist gering; mittel = passt, aber die Werte schwanken je nach Sorte stark; schlecht = zu grob oder angereichert.

| # | main_category | Anzahl | Zuordnung | Bemerkung |
|---|---|---|---|---|
| 1 | en:groceries | 3.557 | schlecht | Sammeltopf ohne Aussage |
| 2 | en:beverages | 2.555 | schlecht | zu grob (Wasser bis Saft) |
| 3 | en:cheeses | 1.746 | mittel | Ca/Jod schwanken je Sorte und Fettstufe; Mittelwert „Schnittkäse“ möglich |
| 4 | en:sweetened-beverages | 1.616 | gut | Limonade, Mikronährstoffe ≈ 0 |
| 5 | en:yogurts | 1.585 | gut | Joghurt nach Fettstufe |
| 6 | en:sausages | 1.262 | mittel | Brühwurst, Rohwurst oder Kochwurst unklar |
| 7 | en:Groceries | 1.122 | schlecht | wie #1 |
| 8 | en:biscuits | 1.100 | mittel | Butterkeks bis Vollkornkeks |
| 9 | en:salami | 1.084 | gut | Salami |
| 10 | en:breads | 803 | mittel | Weißbrot vs. Vollkornbrot: Mg und Ballaststoffe etwa Faktor 3 |
| 11 | en:bonbons | 793 | gut | Mikronährstoffe ≈ 0 |
| 12 | en:cream-cheeses | 754 | gut | Frischkäse nach Fettstufe |
| 13 | en:candies | 733 | gut | ≈ 0 |
| 14 | en:confectioneries | 728 | mittel | zu grob |
| 15 | en:protein-powders | 711 | schlecht | angereichert, nur Etikett taugt |
| 16 | en:noodles | 709 | mittel | Nudeln, Eier- oder Vollkornanteil unklar |
| 17 | en:chocolates | 709 | mittel | Sorte unklar |
| 18 | en:protein-bars | 701 | schlecht | angereichert |
| 19 | en:mueslis | 676 | mittel | Müsli, mit oder ohne Zucker |
| 20 | en:dark-chocolates | 624 | gut | Zartbitterschokolade (Mg, Fe) |
| 21 | en:milk-chocolates | 617 | gut | Vollmilchschokolade |
| 22 | en:pastas | 592 | gut | Teigwaren; Vollkorn über Name/Tag erkennen |
| 23 | en:hams | 582 | gut | Koch- oder Rohschinken |
| 24 | en:meat-analogues | 563 | schlecht | uneinheitlich, oft mit B12/Fe angereichert |
| 25 | en:ice-cream-tubs | 556 | mittel | Speiseeis |
| 26 | en:honeys | 547 | gut | Honig |
| 27 | en:fruit-yogurts | 532 | gut | Fruchtjoghurt |
| 28 | en:meals | 524 | schlecht | Fertiggerichte, zu grob |
| 29 | en:chickens | 511 | gut | Hähnchenfleisch |
| 30 | en:sodas | 507 | gut | Limonade/Cola |

**Ergebnis:** 14 gut, 9 mittel, 7 schlecht. Gemessen an der Produktzahl der Top 30 (29.099) sind etwa 38 % gut, 28 % mittel und 33 % schlecht zuordenbar **[vermutet, grob]**. Die Top 30 decken nur ~11 % der App-Produkte ab. Für eine brauchbare Abdeckung braucht es eine Zuordnungstabelle für etwa 300–500 Kategorien. Eine Fallback-Kette ist sinnvoll **[vermutet]**: spezifischster Tag → nächsthöherer Tag → Namensabgleich mit BLS-Bezeichnungen → „unbekannt“.

### 2.5 Mineralwasser [gemessen]

| Feld | Füllquote (1.366 DE/AT-Produkte) | Median | 10.–90. Perzentil |
|---|---|---|---|
| magnesium | 42,9 % | 2,1 mg/100 ml (= 21 mg/l) | 0,39–18 mg/100 ml |
| calcium | 42,4 % | 8,0 mg/100 ml | 3,8–70 mg/100 ml |
| sodium | 62,8 % | 1,3 mg/100 ml | 0–16 mg/100 ml |
| potassium | 37,6 % | | |
| bicarbonate | 13,7 % | 32,5 mg/100 ml | |
| chloride / sulphate / fluoride | 23,3 / 12,9 / 9,0 % | | |

- **Einheitenfehler sind häufig.** Volvic ist mal mit 0,0008 g/100 ml Mg eingetragen (richtig, 8 mg/l) und mal mit 0,008 (Faktor 10 zu hoch, vermutlich mg/l als mg/100 ml eingetippt). Die 90. Perzentile (182 mg/l Mg, 702 mg/l Ca) sind teils echt, etwa bei Heilwässern, teils Fehler.
- Etwa 57 % der Wässer haben keinen Mg-Wert. Hier passt der geplante Hinweis „könnte Mineralstoffe enthalten, nicht erfasst – nachtragen?“ genau. Ein BLS-Durchschnitt für Mineralwasser wäre wegen der Spanne von etwa 1 bis über 100 mg/l Mg nur eine sehr unsichere Schätzung **[vermutet]**.

---

## 3. Vorschlag Datenmodell

### 3.1 Gespeicherte Nährstoffe (25) und Einheiten

Gespeichert wird je 100 g bzw. 100 ml in „natürlicher“ Einheit wie im BLS, nicht in Gramm wie bei OFF. Das spart Stellen und vermeidet Umrechnungsfehler. OFF-Werte werden beim Import umgerechnet.

| Schlüssel | Nährstoff | Einheit | BLS-Code | OFF-Feld (×Faktor) |
|---|---|---|---|---|
| fib | Ballaststoffe | g | FIBT | fiber (×1) |
| zuck | Zucker | g | SUGAR | sugars (×1) |
| salz | Salz | g | NACL | salt (×1) |
| fsat | gesättigte Fettsäuren | g | FASAT | saturated-fat (×1) |
| ala | α-Linolensäure | g | F18:3CN3 | alpha-linolenic-acid (×1) |
| epadha | EPA + DHA | mg | F20:5CN3 + F22:6CN3 (×1000) | eicosapentaenoic + docosahexaenoic (×1000) |
| k | Kalium | mg | K | potassium (×1e3) |
| ca | Calcium | mg | CA | calcium (×1e3) |
| mg | Magnesium | mg | MG | magnesium (×1e3) |
| p | Phosphor | mg | P | phosphorus (×1e3) |
| fe | Eisen | mg | FE | iron (×1e3) |
| zn | Zink | mg | ZN | zinc (×1e3) |
| jod | Jod | µg | ID | iodine (×1e6) |
| vita | Vitamin A | µg RE (oder RAE, je nach gewählten Referenzwerten) | VITA / VITAA | vitamin-a (×1e6) |
| vitd | Vitamin D | µg | VITD | vitamin-d (×1e6) |
| vite | Vitamin E (α-Toc.) | mg | VITE | vitamin-e (×1e3) |
| vitk | Vitamin K | µg | VITK | vitamin-k / phylloquinone (×1e6) |
| b1 | Thiamin | mg | THIA | vitamin-b1 (×1e3) |
| b2 | Riboflavin | mg | RIBF | vitamin-b2 (×1e3) |
| nia | Niacin-Äquivalent | mg | NIAEQ | vitamin-pp (×1e3; Etikett meist nur Niacin) |
| b6 | Vitamin B6 | mg | VITB6 (Einheit prüfen) | vitamin-b6 (×1e3) |
| fol | Folat-Äquivalent | µg | FOL | vitamin-b9 (×1e6) |
| b12 | Vitamin B12 | µg | VITB12 | vitamin-b12 (×1e6) |
| vitc | Vitamin C | mg | VITC | vitamin-c (×1e3) |
| se | Selen | µg | – (nicht im BLS) | selenium (×1e6) |

Optional sind Natrium mg (NA) und Pantothensäure, Biotin und Kupfer. Welche Nährstoffe der Wochenbericht wirklich anzeigt, bestimmt der Recherche-Thread zu den Referenzwerten. Kandidaten für „nur anzeigen, wenn Daten da“ sind Selen und Vitamin K. Selen wäre fast nur über die geschätzten OFF-Werte abgedeckt.

### 3.2 Herkunft je Wert

Pro Lebensmittel: `mikro: { [schluessel]: number }` plus `herkunft: { [schluessel]: Code }`. Ein fehlender Schlüssel bedeutet „unbekannt“, nie 0.

| Code | Bedeutung | Spanne für „realistisch“ (Vorschlag, [vermutet]) |
|---|---|---|
| `e` | Etikett / Hersteller (OFF-Quelle packaging/manufacturer) | Vitamine −35 % / +50 %, Mineralstoffe −35 % / +45 % (EU-Toleranzleitfaden) |
| `n` | vom Nutzer nachgetragen | wie `e` |
| `b` | BLS direkt (Nutzer hat BLS-Eintrag gewählt), Analyse/Literatur | ±25 % (natürliche Schwankung) |
| `bu` | BLS direkt, aber Herkunft „übernommen/Musterberechnung/Nährstoffdatenbank“ | ±40 % |
| `o` | OFF-Schätzung aus Zutaten (oder OFF-Wert ohne Quellenangabe) | ±50 % |
| `k` | geschätzt über OFF-Kategorie → BLS-Eintrag | ±50–100 % je nach Güte der Zuordnung (gut/mittel) |
| fehlt | unbekannt → Liste „Nicht mitgerechnet“ | Untergrenze 0, Obergrenze per Kategorie-Maximum oder offen |

- **Wochenbericht:** Der Punktwert ist die Summe der besten Werte. Die Spanne ergibt sich aus der Summe der Unter- bzw. Obergrenzen je Eintrag. Bei unbekannten Einträgen wird zusätzlich ein Aufschlag auf die Obergrenze gezeigt. So entsteht die Anzeige „50 %, realistisch 35–70 %“.
- **Vorrangregel:** `n` > `e` > `b` > `bu` > `o` > `k`.
- **Tagebuch-Einträge:** Heute speichert `Eintrag` nur kcal/e/f/kh als Kopie. Für Mikronährstoffe braucht jeder Eintrag entweder ebenfalls eine Kopie der Mikronährstoff-Mengen mit Herkunft (robust, wenn sich das Lebensmittel später ändert) oder zumindest `lmId` plus BLS-Code. Empfohlen wird die Kopie, kompakt nur mit den gefüllten Schlüsseln.
- **BLS-IDs:** Statt `bls:<Name>` den BLS-Code verwenden. Für alte Einträge eine Zuordnung Name → Code mitliefern; die Namen sind eindeutig, das ist [vermutet] und muss beim Bau geprüft werden.

### 3.3 Größe einer erweiterten `bls.json` [gemessen an synthetischen Daten]

Methode: Die 7.140 echten Zeilen wurden um einen 7-stelligen Code und 25 Werte ergänzt. Die Werte sind log-normal verteilt, auf 2 signifikante Stellen gerundet, mit 10 % fehlend und 10 % Null (`scripts/groesse_schaetzen.py`).

| Variante | roh | gzip -9 |
|---|---|---|
| heute (Name + 4 Werte) | 410 KB | 113 KB |
| + Code + 25 Nährstoffe | 1,20 MB | 435 KB |
| + zusätzlich 25-stelliger Herkunftsstring | 1,40 MB | 518 KB |

**[vermutet]** Echte BLS-Daten komprimieren besser, weil viele Werte wiederholt oder übernommen sind und die Herkunft innerhalb einer Zeile gleichförmig ist. Realistisch sind **~300–400 KB gzip**.

**Empfehlung:** Die Mikronährstoffe in eine **separate Datei** `bls-mikro.json` auslagern, die erst beim Öffnen des Gesundheits-Tabs geladen und dann offline vorgehalten wird. Das Suchen bleibt so schnell wie heute. Für die Offline-Produktliste `produkte.txt` (241.000 Produkte) keine Mikronährstoffe mitliefern, sondern höchstens eine BLS-Zuordnung je Produkt (Kategorie → BLS-Code). Die Etikett- und OFF-Werte werden beim Scannen online über die API geholt.

---

## 4. Risiken und offene Punkte

1. **BLS-Füllquote unbekannt:** Datei auf einem Rechner mit Zugang laden und `bls_fuellquote.py` ausführen, bevor die Nährstoffauswahl feststeht. Das betrifft besonders Jod, Vitamin D und Vitamin K.
2. **OFF-Quelle je Wert:** Prüfen, ob API v3 bzw. das Feld des aggregierten Sets die Quelle (packaging, manufacturer, estimated) liefert. Ohne diese Angabe sind alle OFF-Mikronährstoffe als `o` (geschätzt) einzustufen.
3. **Einheitenfehler bei OFF:** Plausibilitätsgrenzen je Nährstoff einbauen, z. B. Mg > 1 g/100 g verwerfen und bei Wasser Mg > 50 mg/100 ml prüfen.
4. **Zubereitungszustand:** BLS unterscheidet roh und gegart; OFF-Produkte sind meist „wie verkauft“. Bei Nudeln und Reis (trocken vs. gekocht) muss die Zuordnung den Zustand treffen.
5. **Angereicherte Produkte** (Pflanzendrinks, Proteinprodukte, Cerealien, Jodsalz in Brot/Wurst) passen schlecht zu Kategorie-Schätzungen. Hier sind nur Etikettwerte belastbar.
6. **Jodsalz:** BLS-Werte für Brot und Wurst enthalten vermutlich teils Jodsalz-Annahmen. Das muss geprüft werden. Speisesalz selbst sollte separat erfasst werden (jodiert ja/nein).
7. **Lizenz:** BLS ist CC BY 4.0 (Namensnennung, besteht schon). OFF ist ODbL; abgeleitete Zuordnungstabellen fallen unter Share-Alike, wenn sie OFF-Daten enthalten.

---

## 5. Dateien und Methode

- `tools/recherche/off_auswerten.py`: Füllquoten, Kategorien, Mineralwasser (Durchlauf 1)
- `tools/recherche/off_proben.py`: Stichproben, Bearbeiter, Verteilungen (Durchlauf 2)
- `tools/recherche/off_signatur.py`: Anteil langstelliger Werte, Kategorie-Spezifität (Durchlauf 3)
- `tools/recherche/groesse_schaetzen.py`: Größenschätzung `bls.json`
- `tools/recherche/bls_fuellquote.py`: BLS-Füllquote, **noch nicht ausgeführt**
- Kleine Ergebnisdateien (~80 KB) blieben im Arbeitsordner, nicht im Repo. Der OFF-Export wurde nur gestreamt und nicht gespeichert.
- BLS-Rohdatei: nicht geladen (Download gesperrt)

## Quellen

- Max Rubner-Institut: BLS 4.0 Dokumentation, https://blsdb.de/assets/uploads/BLS_4_0_Dokumentation_DE.pdf (gelesen über WebFetch) – Dateiaufbau, Komponenten, Herkunftskategorien, Formeln
- OpenAgrar-Eintrag BLS 4.0 (Doku-Spiegel): https://www.openagrar.de/servlets/MCRFileNodeServlet/openagrar_derivate_00069363/BLS_4_0_Dokumentation_DE.pdf (nicht erreichbar)
- heise online: BLS 4.0 öffentlich verfügbar, https://heise.de/-11123877 – 7.140 Lebensmittel, bis zu 138 Nährstoffe, Datenherkunft
- GitHub eait-fit/fooddb PR 76: https://github.com/eait-fit/fooddb/pull/76 – ZIP-Name, 3 Spalten je Komponente, Codebeispiel F301100
- GitHub pxldi/snacky PR 6: https://github.com/pxldi/snacky/pull/6 – xlsx-Struktur, Gruppen X/Y
- GitHub ktrautmann1992-commits/Fitnessapp PR 231: https://github.com/ktrautmann1992-commits/Fitnessapp/pull/231 – Dateigröße, Download-Pfad, DOI
- Open Food Facts Blog, 17.03.2026: „Richer and better structured data in Open Food Facts“, https://blog.openfoodfacts.org/?p=7701 – Nährwert-Sets nach Quelle, geschätzte Werte
- Open Food Facts Datenexport (ODbL): https://openfoodfacts-ds.s3.eu-west-3.amazonaws.com/en.openfoodfacts.org.products.csv.zst, Stand 21.12.2026 – alle OFF-Zahlen dieses Berichts
- Repo kcal-tracker: `public/bls.json`, `src/bls.ts`, `src/off.ts`, `src/types.ts`, `tools/produkte_bauen.py` (Branch claude/project-thread-wlo0ky)
- EU-Toleranzen für Nährwertangaben: Leitfaden der EU-Kommission (2012) zu Toleranzen. Die genannten Prozentwerte sind aus dem Gedächtnis und **nicht online nachgeprüft**.
