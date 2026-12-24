# Eisen: Referenzwerte für Frauen ohne Regelblutung

Geprüft am 24.12.2026. Umgesetzt in `src/naehrstoffe.ts` (`referenz`, Fall `FE`). Einheit: mg pro Tag, Erwachsene.

| Gruppe | Wert | Quelle | Sicherheit |
|---|---|---|---|
| Männer | 11 | DGE, EFSA | belegt, Quellen einig |
| Frauen mit Regelblutung | 16 | DGE, EFSA | belegt, Quellen einig |
| Frauen ohne Regelblutung vor den Wechseljahren, z. B. Pille ohne Pause | 11 | DGE (Fußnote d und FAQ), gesundheit.gv.at | belegt |
| Frauen nach den Wechseljahren | 14 | DGE, gesundheit.gv.at | belegt, aber Quellen uneinig (EFSA 11) |
| Frauen ab 65 | 14 | DGE | belegt |
| Schwangere | 27 | DGE | belegt |
| Nach der Geburt, stillend oder nicht | 16 | DGE | belegt |

## Begründung und Grenzen

- **14 mg nach den Wechseljahren:** Laut DGE-FAQ zeigen neuere Studien, dass der Körper Eisen dann schlechter verwertet als vorher und als bei Männern. Die EFSA (2015) nimmt mangels eigener Daten den Männerwert von 11 mg. Die App folgt der DGE.
- **11 mg ohne Regelblutung:** Die DGE nennt als Beispiele durchgehend eingenommene orale Kontrazeptiva und eine frühere Perimenopause. Andere Gründe (Hormonspirale, entfernte Gebärmutter) nennt sie nicht einzeln. Die App wendet dort denselben Wert an, weil die Regel „nicht menstruierend“ passt. Das ist unsere Auslegung.
- **Starke Regelblutung:** Es gibt keinen eigenen Wert für Erwachsene. Die EFSA hat Frauen mit sehr hohen Verlusten bei der Ableitung ausgenommen.
- **Ohne Angabe:** Die App nimmt bis 50 Jahre eine Regelblutung an, ab 51 die Wechseljahre. Die Altersgrenze ist eine eigene Festlegung.
- **Offen:** Nicht stillende Frauen nach einer Geburt (16 mg) kann die App nicht erkennen, wenn die Regel noch ausbleibt.
- Das DGE-Kapitel „Eisen“ selbst (Ableitung mit Studien) ist kostenpflichtig und wurde nicht eingesehen. Das Erratum 2026 betrifft Eisen nicht.

## Quellen

- DGE, Referenzwerte Eisen (Ableitung 2023): https://www.dge.de/wissenschaft/referenzwerte/eisen/
- DGE, FAQ Eisen (Fragen 3 und 4): https://www.dge.de/gesunde-ernaehrung/faq/eisen/
- DGE, Erratum 2026: https://www.dge.de/fileadmin/dok/wissenschaft/referenzwerte/Erratum_Referenzwerte_1_2026.pdf
- EFSA 2015, Dietary Reference Values for iron: https://www.efsa.europa.eu/en/efsajournal/pub/4254
- Gesundheitsportal Österreich, Eisen: https://www.gesundheit.gv.at/leben/ernaehrung/vitamine-mineralstoffe/spurenelemente/eisen.html
