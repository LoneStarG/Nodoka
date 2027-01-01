# Nodoka – Kalorienzähler

Früher „Kcal-Tracker“. Die App läuft unter <https://lonestarg.github.io/Nodoka/>. Nur die Speicherschlüssel (`kcal-tracker-…`) heißen absichtlich weiter so, damit vorhandene Einträge und Anmeldungen erhalten bleiben. Ein neues Repository darf nicht `kcal-tracker` heißen, sonst fällt die Weiterleitung von GitHub auf dieses hier weg. Das Logo liegt in `tools/logo/`.

Kalorien zählen im Handy-Browser: Strichcode scannen, suchen oder schnell eintragen. Die App geht nur mit Konto: Ohne Anmeldung zeigt sie den Startbildschirm. Die Daten liegen auf dem Gerät und im Konto bei Supabase, werden zwischen den eigenen Geräten abgeglichen und sind nach dem Anmelden auch offline nutzbar.

## Was die App kann

- Tagebuch mit Tagesziel, Rest-kcal, Wochenübersicht und Mahlzeiten, die man selbst anlegen, umbenennen, sortieren und löschen kann (`src/mahlzeiten.ts`, `src/MahlzeitenAnpassen.tsx`; Löschen gilt ab dem Löschtag, frühere Tage bleiben unverändert)
- Mehrere Lebensmittel am Stück eintragen: Nach dem Eintragen bleibt man in der Mahlzeit, bis man „Fertig" tippt. Danach steht das Tagebuch wieder an derselben Stelle
- Strichcode scannen (Daten von [Open Food Facts](https://world.openfoodfacts.org), Lizenz ODbL) oder Code eintippen
- Suche in den eigenen Lebensmitteln, rund 241.000 Markenprodukten aus Deutschland und Österreich (Open Food Facts, auch offline), einer eingebauten Liste (rund 230 Gerichte, Getränke und Grundnahrungsmittel mit Durchschnittswerten) und online
- Eigene Einheiten je Lebensmittel, z. B. „Scheibe" = 12 g
- Wochendepot (`src/depot.ts`): Was von Montag bis Sonntag vom Tagesziel übrig bleibt, steht im Tagebuch als frei verfügbare kcal. Tage über dem Ziel zählen voll dagegen, angezeigt werden aber nie negative Zahlen. Der laufende Tag bringt erst am nächsten Tag etwas ins Depot. Unsichtbar ist es, solange nichts übrig ist oder sobald ein vergangener Tag der Woche nicht ausgefüllt ist (unter 60 % des Ziels). Beim Zunehmen zählt umgekehrt der Vorsprung. Die Farbe des Tageszählers geht je nach Überschreitung fließend von Grün über Gelb zu Tiefrot (ab 11 %)
- Haushaltsmaße (EL, TL, Tasse, Prise, Handvoll) mit dem passenden Gewicht je Lebensmittel, im Tagebuch, in Rezepten und in Favoriten-Gruppen (`src/masse.ts`; eine eigene Einheit mit gleichem Namen geht vor)
- Schnelleintrag (nur Name und kcal)
- Eigene Rezepte mit Zutaten, kcal pro Portion werden ausgerechnet; die Menge einer Zutat lässt sich durch Antippen ändern
- Gewicht pro Tag eintragen; Reiter „Verlauf" mit Gewichts- und kcal-Diagramm samt Statistiken über 7, 30 oder 90 Tage
- Startbildschirm mit Anmelden, Konto erstellen und „Passwort vergessen“ (`src/Start.tsx`), oben das animierte 3D-Maskottchen (`src/Maskottchen.tsx`, Modell in `src/nodoka3d.ts`). Einträge, die schon ohne Konto auf dem Gerät liegen, werden beim ersten Anmelden übernommen
- Reiter „Konto": Menü mit Freunden & Mitteilungen, Bedarf & Tagesziel, eigenen Lebensmitteln und Konto-Verwaltung
- „Erweiterte Gesundheitswerte“ (oben im Reiter „Konto"): geführte Einrichtung für Bedarf, Tagesziel und Gesundheits-Tab, jede Frage mit Kurzerklärung und „i“. Der Gesundheits-Tab ist bis dahin ausgeblendet (`src/Einrichtung.tsx`, `src/Fragen.tsx`, `src/profil.ts`)
- Ziele: Tempo eintippen, Skala von 2,5 kg Abnahme bis 1 kg Zunahme pro Woche, Einschätzung aus dem Gesamtprofil, Zielgewicht, eigene Ziele und Tipps (`src/ziel.ts`, `src/ZielFrage.tsx`, Quellen in `docs/ziele.md`)
- Tagesziel nach Zeitabschnitten: Eine Änderung gilt ab heute, frühere Tage behalten ihr Ziel. Abnehmen, Halten und Zunehmen lassen sich auch im Voraus oder nachträglich für einen Zeitraum festlegen (`src/zielzeit.ts`, `src/ZielAbschnitte.tsx`). Das Ziel eines Tages liefert `zielAm()`; `einstellungen.ziel` ist nur die Kopie von heute
- Am oberen Rand herunterziehen aktualisiert die App: Daten abgleichen, neue Mitteilungen holen und eine neue App-Version laden, falls es eine gibt (`src/Herunterziehen.tsx`, `src/aktualisieren.ts`)
- Bedarfsrechner
- Schritte vom Handy (Konto → „Schritte vom Handy“): iPhone über einen Kurzbefehl, Android über die App „HC Webhook“. Anzeige im Tagebuch und Verlauf; das Tagesziel ändern sie nicht, weil der Alltag schon im Bedarf steckt
- Konto (E-Mail + Passwort): Abgleich von Tagebuch, Gewicht, Rezepten, eigenen Lebensmitteln und Einstellungen zwischen Geräten; beim ersten Anmelden werden die Daten des Geräts übernommen
- Gemeinsame Produktdatenbank: Was jemand mit Konto selbst anlegt oder korrigiert, wird zuerst nur ein Vorschlag. Erst nach Prüfung durch die Verwaltung (Konto → „Neue Lebensmittel prüfen") finden es alle anderen bei Suche und Scan
- „Problem/Idee melden“ (Reiter „Konto"): Fehler oder Ideen schicken, auch falsche Produkte. Die Verwaltung liest sie unter Konto → „Meldungen“, hakt sie ab oder kopiert sie als Text
- Reiter „Gesundheit": Ernährungs-Feedback im Wochenschnitt zu Ballaststoffen, Mineralstoffen, Vitaminen und Omega-3 (Referenzwerte DGE/ÖGE 2025), mit Spanne („realistisch 70–120 %“), Erfassungsgrad, Liste „Nicht mitgerechnet“, Nachtragen vom Etikett (z. B. Mineralwasser) und Lebensmittel-Ideen. Täglich zeigt das Tagebuch nur kcal und die Aufteilung auf Eiweiß, Fett und Kohlenhydrate. Ausblendbar. Keine Diagnose.

## Wissensdatenbank

Alle fachlichen Werte (Nährstoffe, Formeln, Sport, Grenzen, Löffelgewichte) stehen mit Quelle, Prüfdatum und Sicherheit in [`wissen/`](wissen/README.md). `npm run wissen` vergleicht sie mit dem Code. Neue oder geänderte Werte kommen immer im selben Pull Request dort hinein.

## Entwickeln

```powershell
npm install
npm run dev
```

`npm run build` prüft die Typen und baut nach `dist/`. Die Kamera geht nur über https oder localhost.

## Aufbau

- `src/store.ts` – Datenspeicher (localStorage). Nur hierüber wird auf Daten zugegriffen.
- `src/sync.ts` – Konto und Abgleich mit Supabase. Jeder Datensatz (Eintrag, Lebensmittel, Gewicht eines Tages, Einstellungen …) ist eine Zeile in der Tabelle `daten`; die neueste Änderung gewinnt. Neue Felder in `Daten` werden automatisch mit abgeglichen (Listen mit `id` je Element, sonst als Ganzes).
- `src/gemeinsam.ts` – gemeinsame Produktdatenbank (Supabase-Tabelle `produkte`, nur mit Konto)
- `supabase/2026-12-vorschlaege.sql`, `src/Vorschlaege.tsx` – Vorschläge für die gemeinsame Datenbank und ihre Prüfung. `src/pruefdatei.ts` macht daraus eine CSV-Tabelle (Excel, KI) und liest sie geprüft wieder ein.
- `supabase/2026-12-meldungen.sql`, `src/meldungen.ts`, `src/Melden.tsx` – „Problem/Idee melden“ und die Liste für die Verwaltung. Vor dem Veröffentlichen einmal im SQL Editor ausführen (nach `2026-12-vorschlaege.sql`)
- `supabase/schema.sql` – Tabellen, Zugriffsregeln (Row Level Security) und Funktionen
- `supabase/2026-12-speicherlimit.sql` – 25 MB pro Konto für alles in `daten`, 10 MB verschickte Mitteilungen pro Person. Ist das Konto voll, lehnt der Server nur Neues ab; es bleibt auf dem Gerät, und die App zeigt einen Hinweis. Im Kopf der Datei steht, wie man einem Konto mehr Platz gibt.
- `src/freunde.ts`, `src/Freunde.tsx`, `supabase/freunde.sql` – Freunde (per Benutzername oder Freundescode), Rezepte an Freunde schicken, Mitteilungen mit Zähler (mit dem Auge als gelesen markieren, danach stehen sie im Verlauf). Freigegebene Daten liest der Server bei jedem Abruf frisch, nach Prüfung von Freundschaft und Freigabe.
- `src/Freigaben.tsx`, `src/Freundesprofil.tsx` – dreizehn Schalter pro Freund (Standard aus, Nachfrage beim Einschalten höchstens alle 15 Minuten pro Freund) und das Profil des Freundes mit allem, was er freigegeben hat. **Kommt ein neuer Bereich in die App**, bekommt er einen eigenen Schalter: in `FREIGABE_GRUPPEN` (`src/freunde.ts`), in `freigabe_arten()` und `freund_daten()` (`supabase/freunde.sql`) und im Profil ergänzen.
- `src/freundbericht.ts` – rechnet die Gesundheits-Auswertung für Freunde auf dem eigenen Handy und legt nur Prozentwerte in der Tabelle `berichte` ab, solange sie jemand sehen darf
- `src/schritte.ts`, `src/SchritteSeite.tsx`, `supabase/2026-12-schritte.sql` – Schritte vom Handy. Web-Apps dürfen Apple Health und Health Connect nicht lesen, deshalb schickt das Handy die Tageswerte ohne Anmeldung, aber mit einem geheimen Code je Konto an `schritte_melden` (iPhone) oder `schritte_health_connect` (Android). Der Server legt sie in `daten` ab (Art `schritte`), der normale Abgleich holt sie.
- `supabase/tests/` – Test der Zugriffsregeln mit einem lokalen PostgreSQL (siehe Kopf von `freunde_test.sql`, `vorschlaege_test.sql`, `meldungen_test.sql`, `speicherlimit_test.sql` und `schritte_test.sql`)
- `src/off.ts` – Anbindung an Open Food Facts
- `src/produkte.ts` + `public/produkte.txt` – Markenprodukte aus dem Datenexport von Open Food Facts (Lizenz [ODbL](https://opendatacommons.org/licenses/odbl/1-0/)), nur Produkte aus DE/AT mit stimmigen Nährwerten, sortiert nach Beliebtheit. Wird erst beim ersten Suchen geladen (ca. 7 MB komprimiert) und dann offline vorgehalten. Neu erzeugen mit `tools/produkte_bauen.py` (Anleitung in der Datei), danach `PRODUKTE_STAND` anpassen.
- `src/gerichte.ts` – eingebaute Liste mit Durchschnittswerten
- `src/bls.ts` + `public/bls.json` – Bundeslebensmittelschlüssel (BLS) 4.0 mit 7.140 Lebensmitteln und Gerichten (Name, kcal, Eiweiß, Fett, Kohlenhydrate je 100 g). Quelle: Max Rubner-Institut (2025): Bundeslebensmittelschlüssel (BLS), Version 4.0 — Deutsche Nährstoffdatenbank. Karlsruhe. DOI: 10.25826/Data20251217-134202-0, Lizenz [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/deed.de), heruntergeladen von https://blsdb.de/download
- `public/bls-mikro.json` – 23 Mikronährstoffe je BLS-Lebensmittel samt Herkunft (gemessen/berechnet oder übernommen), erzeugt mit `tools/bls_bauen.py` aus `BLS_4_0_Daten_2025_DE.xlsx` (gleiche Quelle und Lizenz wie oben)
- Gesundheits-Tab: `src/naehrstoffe.ts` (Nährstoffe, Referenzwerte), `src/mikro.ts` (Werte je Lebensmittel, Herkunft und Spanne), `src/offwerte.ts` (Werte und Kategorien von Open Food Facts), `src/kategorien.ts` (Zuordnung Open-Food-Facts-Kategorie bzw. Listen-Gericht → BLS, erzeugt mit `tools/kategorien/bauen.py` aus `tools/kategorien/zuordnung.txt`), `src/auswertung.ts` (Wochenbericht), `src/tipps.ts`, `src/Gesundheit.tsx`, `src/Nachtragen.tsx`. Hintergrund: `docs/naehrstoffe.md`
- `src/Heute.tsx`, `Hinzufuegen.tsx`, `Menge.tsx`, `Scanner.tsx`, `LmEditor.tsx`, `Meine.tsx` (Rezepte), `KontoTab.tsx`, `EigeneLebensmittel.tsx` – Oberfläche

## Backend (Supabase) einrichten

Ohne Einträge in `.env` läuft die App nur lokal und ohne Startbildschirm. So kommt das Konto dazu:

1. Auf [supabase.com](https://supabase.com/dashboard) ein Projekt anlegen (Region Central EU / Frankfurt).
2. Im Dashboard unter **SQL Editor** den Inhalt von `supabase/schema.sql` einfügen und **Run** drücken, danach genauso `supabase/freunde.sql`, dann `supabase/2026-12-vorschlaege.sql` (dort steht auch, wie man sich als Verwalter einträgt), `supabase/2026-12-speicherlimit.sql` und zuletzt `supabase/2026-12-schritte.sql`. Bestehende Projekte von vor dem Gesundheits-Tab brauchen zusätzlich einmal `supabase/2026-12-gesundheit.sql` (Spalte `mikro` für Nährstoffe vom Etikett); ohne sie läuft die App weiter, teilt aber keine nachgetragenen Werte.
3. Unter **Authentication → URL Configuration** als **Site URL** `https://lonestarg.github.io/Nodoka/` eintragen und dieselbe Adresse unter **Redirect URLs** hinzufügen (für Bestätigungs- und Passwort-Links). Wie lange diese Links gelten, steht unter **Authentication → Sign In / Providers → Email → Email OTP expiration** (3600 Sekunden). Wer das ändert, passt auch `LINK_GUELTIG` in `src/sync.ts` an.
4. Unter **Project Settings → API Keys** die Project URL und den **Publishable key** (`sb_publishable_…`, bei älteren Projekten `anon`) in `.env` eintragen. Diese beiden sind öffentlich und dürfen ins Repository. Den Secret- bzw. `service_role`-Schlüssel niemals eintragen.

Der Ablauf `.github/workflows/supabase-wach.yml` ruft alle drei Tage die Funktion `lebenszeichen` auf, damit das Gratis-Projekt nicht nach 7 Tagen ohne Zugriff pausiert.

Für eine spätere Veröffentlichung fehlen noch: Datenschutzerklärung (Gewicht und Ernährung sind Gesundheitsdaten, also Einwilligung nach Art. 9 DSGVO), Impressum und ein eigener E-Mail-Versand (SMTP; der eingebaute von Supabase schafft nur wenige Mails pro Stunde). Konto löschen gibt es schon.

## Veröffentlichen

`.github/workflows/deploy.yml` baut bei jedem Push auf `main` und veröffentlicht auf GitHub Pages (im Repository einmalig Settings → Pages → Source „GitHub Actions" wählen).
