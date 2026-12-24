# Nodoka

- Fachliche Werte (Nährstoffe, Formeln, Sport, Grenzen, Löffelgewichte) stehen mit Quelle in `wissen/`. Wer einen solchen Wert einbaut oder ändert, recherchiert ihn zuerst, trägt ihn im selben Pull Request dort ein und führt `npm run wissen -- --schreiben` aus. Regeln: `wissen/README.md`.
- Bei Unsicherheit über einen Wert darf ein Subagent nachforschen.
- Vor jedem Pull Request: `npm run build`, `npm run lint` und `npm run wissen`.
