# Ziele: Tempo, Einschätzung und Tipps

Stand Dezember 2026. Umsetzung in `src/ziel.ts`, `src/ZielFrage.tsx` und `bedarf()` in `src/energie.ts`.

## Grundsatz

Die App sperrt nichts und schreibt nichts vor. Jedes Tempo lässt sich eintippen, die App schätzt es ehrlich und freundlich ein und macht bei Bedarf einen Vorschlag. Nur wenn weniger als 500 kcal am Tag übrig bleiben (oder rechnerisch gar nichts), entsteht kein Tagesziel. Diese kleinste Zahl galt schon vorher für die eigene Eingabe.

## Skala

Die Skala ist nur eine Anzeige von −2,5 bis +1 kg pro Woche. Eingetippt wird in kg pro Woche oder kcal am Tag.

Das Ende bei +1 kg: Sechs junge Männer nahmen mit rund 1500 kcal extra am Tag (6,2 MJ) in 42 Tagen 6,0 kg zu, davon 3,7 kg Fett und 1,8 l Wasser ([Norgan & Durnin 1980](https://pubmed.ncbi.nlm.nih.gov/7369169/)). Für Muskelaufbau werden 0,25–0,5 % des Körpergewichts pro Woche empfohlen ([Iraki 2019](https://pubmed.ncbi.nlm.nih.gov/31247944/)), schnellere Zunahme brachte vor allem mehr Fett ([Helms 2023](https://pmc.ncbi.nlm.nih.gov/articles/PMC10620361/)).

Gerechnet wird mit 7000 kcal je kg, also 1 kg pro Woche ≈ 1000 kcal am Tag. Das ist eine Näherung: Im Versuch von 1980 brauchte es für 1 kg Zunahme rund 10 000 kcal.

## Einschätzung aus dem Gesamtprofil

Jede Regel ergibt einen Grad, der höchste zählt: 0 passt gut, 1 ehrgeizig, 2 sehr fordernd, 3 kritisch. Die Grenzwerte sind aus den Quellen abgeleitet, das Zusammenrechnen ist eine eigene Heuristik.

| Regel (Abnehmen) | ab Grad 1 | ab Grad 2 | ab Grad 3 | Grundlage |
| --- | --- | --- | --- | --- |
| Defizit geteilt durch (Fettmasse × 69 kcal) | 45 % | 70 % | 100 % | Modell von [Alpert 2005](https://pubmed.ncbi.nlm.nih.gov/15615615/): Körperfett liefert höchstens etwa 290 kJ je kg und Tag (Wert aus [Sekundärquelle](https://baye.com/calculating-the-daily-calorie-deficit-for-maximum-fat-loss/)). Die Stufen 45 und 70 % sind eigene Festlegungen. Bis 0,7 % Gewicht pro Woche höchstens Grad 1 ([Garthe 2011](https://www.pubmed.gov/21558571/)). |
| Anteil am Körpergewicht pro Woche | 1 % | 1,5 % | 2 % | Garthe 2011 (0,7 % und 1 %), Stufen darüber eigene Festlegung |
| Tagesziel | unter 1500 (m) | unter 1200 | unter 800 | [AHA/ACC/TOS](https://pmc.ncbi.nlm.nih.gov/articles/PMC5819889), [NICE NG246](https://www.nice.org.uk/guidance/NG246/chapter/physical-activity-and-diet) |
| kg pro Woche | 1,5 | | | Gallensteine ([Stokes & Lammert 2021](https://pmc.ncbi.nlm.nih.gov/articles/PMC8406364)) |
| BMI | | unter 20 | unter 18,5 | [gesund.bund.de](https://gesund.bund.de/en/underweight), Grenze 20 eigene Festlegung |
| Schwanger | | | immer | NICE NG247, Empfehlung 1.2.15 (löst PH27 ab) |
| Stillend | immer | über 0,5 kg | über 1 kg | Stufen eigene Festlegung; 0,5–1 kg pro Woche stammt aus dem abgelösten NICE PH27, siehe `wissen/ziele.json` |
| Unter 18 | immer | über 0,5 kg | über 1 kg | [Patton 1999](https://pmc.ncbi.nlm.nih.gov/articles/PMC27789), Stufen eigene Festlegung |
| Ab 65 | über 0,5 kg | über 1 kg | | [EASO](https://easo.org/european-association-for-the-study-of-obesity-easo-position-statement-on-the-diagnosis-and-management-of-obesity-in-older-adults/) (rund 500 kcal Defizit) |

Zunehmen: Grad 1 über 0,5 % Gewicht pro Woche (mit viel Muskeln über 0,35 %), Grad 2 über 1 %. BMI unter 16 ergibt Grad 2 mit Hinweis auf ärztliche Begleitung.

Körperfett: eigene Angabe, sonst geschätzt nach [Deurenberg 1991](https://pubmed.ncbi.nlm.nih.gov/2043597/). Die Verschiebung nach Muskeln (−6 / +3 Prozentpunkte) und Sport (−2) ist eine eigene Festlegung. Der Hinweis zum Muskelanteil nutzt die Forbes-Formel 10,4 / (10,4 + Fettmasse) ([Hall 2007](https://pmc.ncbi.nlm.nih.gov/articles/PMC2376748)).

**Beispiel:** Mann, 35 Jahre, 173 cm, Bürojob, 1,5 kg pro Woche. Mit 120 kg und wenig Muskeln: ehrgeizig, aber gut machbar (52 kg Fettreserven, 1580 kcal am Tag). Mit 90 kg und etwas Sport: sehr fordernd (23 kg Fettreserven, 1140 kcal am Tag).

## Schnell oder langsam?

- 200 Menschen mit BMI 30–45: Bei schneller Abnahme erreichten 81 % das Ziel, bei langsamer 50 %. Nach knapp drei Jahren hatten beide Gruppen gleich viel wieder zugenommen ([Purcell 2014](https://www.pubmed.gov/25459211/)).
- 278 Menschen mit BMI ab 30: 138 mit 810 kcal am Tag und Begleitung nahmen in einem Jahr 10,7 kg ab, 140 mit üblicher Betreuung 3,1 kg. Nebenwirkungen waren meist leicht, aber häufiger (51 % statt 30 %) ([DROPLET 2018](https://pmc.ncbi.nlm.nih.gov/articles/PMC6156558)).
- Meta-Analyse: Langsames Abnehmen baut etwa 1 kg mehr Fett ab und schont den Grundumsatz, bei der fettfreien Masse kein klarer Unterschied ([Ashtary-Larky 2020](https://pubmed.ncbi.nlm.nih.gov/32576318/)).
- 6640 Menschen: Bei 500 kcal am Tag dreimal so oft Gallensteine mit Klinikbehandlung wie bei 1200–1500 kcal ([Johansson 2014](https://pmc.ncbi.nlm.nih.gov/articles/PMC3921672)).

Diese Studien betreffen überwiegend Menschen mit Adipositas. Für schlanke Menschen gibt es viel weniger Daten.

## Tipps

- Eiweiß 1,6–2,4 g/kg bei schnellem Abnehmen ([Übersicht](https://pubmed.ncbi.nlm.nih.gov/25550460/), [Longland 2016](https://pubmed.ncbi.nlm.nih.gov/26817506/)), über BMI 25 mit dem Gewicht bei BMI 25 gerechnet. Bei langsamem Abnehmen 1,2–1,6 g/kg, beim Zunehmen 1,6–2,2 g/kg.
- Krafttraining erhält Muskeln beim Abnehmen ([Lopez 2022](https://pmc.ncbi.nlm.nih.gov/articles/PMC9285060)).
- Bei Sportlern blieb die fettfreie Masse bei schneller Abnahme gleich, bei langsamer nahm sie zu ([Garthe 2011](https://www.pubmed.gov/21558571/)).
- Zunehmen: öfter kleine Mahlzeiten, energiereiche Lebensmittel und Getränke ([NHS](https://www.nhs.uk/live-well/healthy-weight/managing-your-weight/healthy-ways-to-gain-weight/), [gesund.bund.de](https://gesund.bund.de/en/underweight)).
- Eigene Empfehlungen ohne Studie: Pause nach 8–12 Wochen, große Portionen mit wenig Kalorien.
