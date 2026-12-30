# Speditionssimulator 1 – Arbeitsanleitung

Wirtschaftsspiel (Spedition gründen und führen) als Web-App. Der vollständige Auftrag steht in
`Prompt.md` (nur lokal, nicht im Repository). Stand der Phasen: `ROADMAP.md`. Vereinfachungen: `docs/ANNAHMEN.md`.

## Zusammenarbeit
- Die Person ohne Programmiererfahrung, für die das Spiel entsteht: auf Deutsch, einfach und kurz erklären.
- Technik selbst entscheiden und in einem Satz begründen. Nur bei Spielerlebnis, Kosten oder Konten fragen.
- Eigene Schritte der Person Klick für Klick nennen, mit Erfolgsmerkmal.
- Nach jeder Phase: testen, committen, veröffentlichen, höchstens zehn Zeilen berichten, auf Feedback warten.
- Offen sagen, was nicht geht, geschätzt oder Platzhalter ist.

## Entscheidungen
- Name: „Speditionssimulator 1“. Hauptgerät: PC (Handy muss voll funktionieren).
- Gesetzliche Pausen plant das Spiel automatisch ein, Überziehen bleibt möglich (ab Phase 2).
- Realismus ist klares Ziel, aber auch Menschen ohne Branchenkenntnis sollen Spaß haben.

- Ein einziger Spielstand mit einem Speichern-Knopf (Feedback Phase 1, ersetzt „mehrere Plätze“ aus dem
  Auftrag). Keine älteren Stände anbieten. Sicherungsdatei bleibt, eingeklappt.

## Regeln
- `src/sim/` ist reines TypeScript ohne Browser, ohne Zufall außer aus dem Seed, ohne echte Uhrzeit.
- Spielwerte nur in `src/data/`, jeder mit Quelle und Stand, sonst als SCHÄTZUNG markiert. Geld in ganzen Cent.
- Alle Texte in `src/ui/texte.ts`. Farbe nie als einziges Merkmal.
- Ändert sich der Aufbau eines Spielstands: `VERSION` erhöhen und Migration in `src/storage/format.ts` ergänzen.
- `src/data/karte.json` nicht von Hand ändern, sondern `scripts/orte.mjs` und dann `npm run kartendaten`.
- Vor jeder Übergabe im Browser in PC- und Handygröße durchspielen.

## Aufbau
- `src/sim/` Simulation: `netz` Routen, `lenkzeiten`, `kalender` Feiertage und Fahrverbot, `tour` Halteplan und
  Vorkalkulation (laufende Strecke = `lkw.halte[0]`), `markt` Angebote, `kosten`, `spiel` Uhr, Ereignisse und Geld, `testspieler`
- `src/storage/` Spielstandformat und IndexedDB
- `src/ui/` React-Oberfläche, Karte auf Canvas
- `src/data/` Karte und Spielwerte
- `scripts/` Kartendaten, Routenvergleich, App-Symbole
- `tests/` Vitest

## Befehle
- `npm run dev` Entwicklung · `npm test` Tests · `npm run build` Bauen · `npm run preview` fertigen Stand ansehen
- `npm run testspieler` Wirtschaftsbericht (nach jeder Änderung an der Wirtschaft zeigen)
- `npm run kartendaten` Karte neu bauen (nutzt `.cache/`) · `node scripts/vergleich.mjs` Routen prüfen
- Veröffentlichung: automatisch bei Push auf `main` (GitHub Actions → Pages)

## Stolpersteine
- Der Ordnername endet auf ein Leerzeichen: Pfade immer in Anführungszeichen.
- In einem verdeckten Browserfenster steht die Spielzeit (gewollt), auch bei automatischen Browsertests.
