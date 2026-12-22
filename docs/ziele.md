# Ziele: Tempo, Untergrenze, Einschätzung und Tipps

Stand Dezember 2026. Umsetzung in `src/ziel.ts`, `src/ZielFrage.tsx` und `bedarf()` in `src/energie.ts`.

## Regler

| Richtung | Höchstwert | Warum |
| --- | --- | --- |
| Abnehmen | 2,5 kg pro Woche | Wunschwert. Bei den meisten greift vorher die Untergrenze (unten). |
| Zunehmen | 1 kg pro Woche | Sechs junge Männer nahmen mit rund 1500 kcal extra am Tag (6,2 MJ) in 42 Tagen 6,0 kg zu, davon 3,7 kg Fett und 1,8 l Wasser ([Norgan & Durnin 1980](https://pubmed.ncbi.nlm.nih.gov/7369169/)). |

Zum Vergleich: Für Muskelaufbau werden 0,25–0,5 % des Körpergewichts pro Woche empfohlen ([Iraki 2019](https://pubmed.ncbi.nlm.nih.gov/31247944/)). Schnellere Zunahme brachte vor allem mehr Fett ([Helms 2023](https://pmc.ncbi.nlm.nih.gov/articles/PMC10620361/)). Mit 500 kcal extra und Training waren es 2,2 kg in 10 Wochen ([Studie 2024](https://pubmed.ncbi.nlm.nih.gov/38537251/)).

Gerechnet wird mit 7000 kcal je kg, also 1 kg pro Woche ≈ 1000 kcal am Tag. Das ist eine Näherung: Im Versuch von 1980 brauchte es für 1 kg Zunahme rund 10 000 kcal.

## Untergrenze für das Tagesziel

Beim Abnehmen geht das Tagesziel nie unter **1200 kcal (Frauen)** und **1500 kcal (Männer)**. Das sind die unteren Werte der [US-Leitlinie AHA/ACC/TOS](https://pmc.ncbi.nlm.nih.gov/articles/PMC5819889). Wer weniger verbraucht, bekommt höchstens den eigenen Verbrauch als Ziel. Die App zeigt dann das Tempo, das wirklich herauskommt.

- 800–1200 kcal: laut [NICE NG246](https://www.nice.org.uk/guidance/NG246/chapter/physical-activity-and-diet) nur mit fachlicher Begleitung und höchstens 12 Wochen
- unter 800 kcal: nur mit medizinischer Aufsicht (beide Leitlinien)
- über 1,5 kg Abnahme pro Woche: mehr Gallensteine, etwas Fett im Essen senkt das Risiko ([Stokes & Lammert 2021](https://pmc.ncbi.nlm.nih.gov/articles/PMC8406364)). Ab hier schlägt die App einen Check in der Arztpraxis vor.

## Sperren

- Schwanger oder stillend: kein Abnehmen, Zunahme bis 0,5 kg pro Woche
- BMI unter 18,5: kein Abnehmen, freundlicher Hinweis auf die Arztpraxis. Auch ein Zielgewicht darunter nimmt die App nicht an.
- Unter 18 Jahren: beides höchstens 0,5 kg pro Woche

## Einschätzung „Wie schwer wird die Diät?“

Eigene Heuristik mit fünf Stufen, keine Studie. Am meisten zählt der Anteil am Verbrauch, dazu das Tempo im Verhältnis zum Körpergewicht, Fettreserven (Angabe oder geschätzt nach [Deurenberg 1991](https://pubmed.ncbi.nlm.nih.gov/2043597/)), Muskelstand, Sport und Alltag. Gerechnet wird mit dem Tagesziel nach der Untergrenze.

## Tipps

- Eiweiß 1,6–2,4 g/kg bei schnellem Abnehmen ([Übersicht](https://pubmed.ncbi.nlm.nih.gov/25550460/), [Longland 2016](https://pubmed.ncbi.nlm.nih.gov/26817506/)), über BMI 25 mit dem Gewicht bei BMI 25 gerechnet. Bei langsamem Abnehmen 1,2–1,6 g/kg, beim Zunehmen 1,6–2,2 g/kg.
- Krafttraining erhält Muskeln beim Abnehmen ([Lopez 2022](https://pmc.ncbi.nlm.nih.gov/articles/PMC9285060)).
- Bei Sportlern blieb die fettfreie Masse bei schneller Abnahme gleich, bei langsamer nahm sie zu ([Garthe 2011](https://www.pubmed.gov/21558571/)).
- Zunehmen: öfter kleine Mahlzeiten, energiereiche Lebensmittel und Getränke ([NHS](https://www.nhs.uk/live-well/healthy-weight/managing-your-weight/healthy-ways-to-gain-weight/), [gesund.bund.de](https://gesund.bund.de/en/underweight)).
- Eigene Empfehlungen ohne Studie: Pause nach 8–12 Wochen, große Portionen mit wenig Kalorien.
