# Kcal-Tracker

Kalorien zählen im Handy-Browser: Strichcode scannen, suchen oder schnell eintragen. Ohne Konto – alle Daten liegen nur auf dem jeweiligen Gerät, jedes Handy hat sein eigenes Tagebuch.

## Was die App kann

- Tagebuch mit Tagesziel, Rest-kcal, Wochenübersicht und vier Mahlzeiten
- Strichcode scannen (Daten von [Open Food Facts](https://world.openfoodfacts.org), Lizenz ODbL) oder Code eintippen
- Suche in den eigenen Lebensmitteln, rund 241.000 Markenprodukten aus Deutschland und Österreich (Open Food Facts, auch offline), einer eingebauten Liste (rund 230 Gerichte, Getränke und Grundnahrungsmittel mit Durchschnittswerten) und online
- Eigene Einheiten je Lebensmittel, z. B. „Scheibe" = 12 g
- Schnelleintrag (nur Name und kcal)
- Eigene Rezepte mit Zutaten, kcal pro Portion werden ausgerechnet
- Gewicht pro Tag eintragen; Reiter „Verlauf" mit Gewichts- und kcal-Diagramm samt Statistiken über 7, 30 oder 90 Tage
- Bedarfsrechner, Sicherung herunterladen und einspielen

## Entwickeln

```powershell
npm install
npm run dev
```

`npm run build` prüft die Typen und baut nach `dist/`. Die Kamera geht nur über https oder localhost.

## Aufbau

- `src/store.ts` – Datenspeicher (localStorage). Nur hierüber wird auf Daten zugegriffen; ein späterer Login mit Cloud-Abgleich müsste nur diese Datei ändern.
- `src/off.ts` – Anbindung an Open Food Facts
- `src/produkte.ts` + `public/produkte.txt` – Markenprodukte aus dem Datenexport von Open Food Facts (Lizenz [ODbL](https://opendatacommons.org/licenses/odbl/1-0/)), nur Produkte aus DE/AT mit stimmigen Nährwerten, sortiert nach Beliebtheit. Wird erst beim ersten Suchen geladen (ca. 7 MB komprimiert) und dann offline vorgehalten. Neu erzeugen mit `tools/produkte_bauen.py` (Anleitung in der Datei), danach `PRODUKTE_STAND` anpassen.
- `src/gerichte.ts` – eingebaute Liste mit Durchschnittswerten
- `src/bls.ts` + `public/bls.json` – Bundeslebensmittelschlüssel (BLS) 4.0 mit 7.140 Lebensmitteln und Gerichten (Name, kcal, Eiweiß, Fett, Kohlenhydrate je 100 g). Quelle: Max Rubner-Institut (2025): Bundeslebensmittelschlüssel (BLS), Version 4.0 — Deutsche Nährstoffdatenbank. Karlsruhe. DOI: 10.25826/Data20251217-134202-0, Lizenz [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/deed.de), heruntergeladen von https://blsdb.de/download
- `src/Heute.tsx`, `Hinzufuegen.tsx`, `Menge.tsx`, `Scanner.tsx`, `LmEditor.tsx`, `Meine.tsx`, `Mehr.tsx` – Oberfläche

## Veröffentlichen

`.github/workflows/deploy.yml` baut bei jedem Push auf `main` und veröffentlicht auf GitHub Pages (im Repository einmalig Settings → Pages → Source „GitHub Actions" wählen).
