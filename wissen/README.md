# Wissensdatenbank

Hier steht jeder fachliche Wert, mit dem die App rechnet: woher er kommt, wie sicher er ist und wann er zuletzt geprüft wurde. Eine lesbare Liste mit allen offenen Punkten steht in [UEBERSICHT.md](UEBERSICHT.md).

Die App selbst liest diese Dateien nicht. Der Befehl `npm run wissen` vergleicht sie mit dem Code und meldet jede Abweichung, auch neue Nährstoffe, Sportarten und Haushaltsmaße ohne Eintrag. Bei jedem Pull Request läuft er automatisch.

## Regeln

1. **Kein neuer Wert ohne Eintrag.** Wer einen Referenzwert, eine Formel, eine Grenze oder ein Gewicht einbaut oder ändert, trägt ihn im selben Pull Request hier ein.
2. **Erst recherchieren, dann ändern.** Am besten die Originalquelle lesen. Geht das nicht, zwei unabhängige andere Quellen nehmen. Bei Unsicherheit darf ein Subagent nachforschen.
3. **Ehrlich einstufen.** Eine eigene Festlegung heißt `geschaetzt`, auch wenn sie vernünftig ist. Nie eine Quelle angeben, die niemand geöffnet hat.
4. **Widersprüche aufschreiben**, nicht glätten. Rechnet die App anders als die Quelle, steht der Grund unter `abweichung`.
5. **Ändert sich ein Wert in der App**, stehen alter und neuer Wert samt Grund im Pull Request.
6. Keine Daten von FDDB oder anderen geschützten Seiten. Keine persönlichen Daten.

## Aufbau eines Eintrags

| Feld | Bedeutung |
| --- | --- |
| `id` | `bereich.kurzname`, bleibt immer gleich |
| `name`, `einheit` | auf Deutsch |
| `werte` | was die Quelle sagt: `{ "fuer": …, "wert": Zahl oder [von, bis] }` |
| `sicherheit` | siehe unten |
| `app` | womit die App rechnet: entweder `ausdruck` + `wert` (wird ausgerechnet, Hilfen wie `refs('CA')` stehen in `tools/wissen/pruefen.mjs`) oder `datei` + `text` (diese Stelle muss genau so im Code stehen). Leer, wenn die App den Wert nicht nutzt |
| `abweichung` | nur wenn die App anders rechnet als die Quelle |
| `quellen` | Titel, Link und `gelesen`: `original`, `abstract`, `sekundaer` oder `suchtreffer` (nur gesehen, nicht geöffnet) |
| `notiz` | Rechenweg, Widersprüche, Grenzen |
| `geprueft` | Datum der letzten echten Prüfung |

| Sicherheit | Bedeutung | Neu prüfen nach |
| --- | --- | --- |
| `belegt` | Zahl steht so in einer gelesenen Quelle | 12 Monaten |
| `abgeleitet` | aus belegten Zahlen gerechnet oder gerundet | 12 Monaten |
| `geschaetzt` | eigene Festlegung ohne Quelle für die genaue Zahl | 6 Monaten |
| `offen` | Quellen widersprechen sich oder fehlen noch | 1 Monat |

## Pflegen

- `npm run wissen`: prüfen
- `npm run wissen -- --faellig`: zeigt, was als Nächstes nachgeschaut werden soll, Unsicheres zuerst
- `npm run wissen -- --schreiben`: Übersicht neu erzeugen, nach jeder Änderung nötig

Nach einer Prüfung ohne neues Ergebnis ändert sich nur `geprueft`, und die Notiz nennt, wo gesucht wurde.
