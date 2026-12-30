# Vereinfachungen gegenüber der Realität

## Zeit und Fahrt
- Jeder LKW fährt im Schnitt 70 km/h (**Schätzung**), unabhängig von Land und Straße.
- Noch keine Staus, Fahrverbote, Tankstopps oder Wartezeiten.
- Alle Zeiten sind eine einheitliche Spielzeit, keine Zeitzonen und keine Sommerzeit.
- Liegt die App im Hintergrund, pausiert die Zeit.

## Straßennetz
- Eigenes Netz aus 153 Orten. Routen führen durch Stadtzentren statt über Umgehungen und sind
  in 24 Stichproben bis zu 10 % länger als direkte Routen (Stand 30.12.2026, vor Ergänzung von Würzburg).
- Entfernungen stammen aus einer PKW-Berechnung; Lkw-Verbote und -Höhen sind nicht berücksichtigt.
- Die schnellste Route wird gewählt, Maut und Kosten spielen noch keine Rolle.
- Kilometer je Land sind aus der vereinfachten Linie geschätzt (ab Phase 4 für die Maut).

## Fähren und Tunnel
- Keine Abfahrtszeiten: Die Fähre fährt sofort.
- Überfahrtszeiten aus Fahrplänen (teils Personenverkehr); Seekilometer sind gerundete **Schätzungen**.
- Der Kanaltunnel ist nicht als eigene Verbindung modelliert, nur die Fähre Calais–Dover.

## Grenzen
- Noch kein Zoll und keine Wartezeiten an Grenzen (Phase 6).

## Lenk- und Ruhezeiten 
- Ein Fahrer. Noch ohne geteilte Pause (15 + 30), verkürzte Tages- und Wochenruhe, Ausgleich und Zwei-Fahrer-Besatzung.
- Laden und Entladen ist Arbeit (keine Ruhe). Warten aufs Ladefenster zählt als Ruhe. Die Höchstarbeitszeit wird nicht geprüft.
- Überziehen und Bußgelder folgen später.
- Eine Fähre zählt je nach Dauer als Pause oder Tagesruhe, ohne die Sonderregeln für Fährüberfahrten.

## Aufträge und Geld (Phase 2)
- Nur Frachten innerhalb Deutschlands, ein LKW, ein Fahrer, ein Auftrag je Fahrt (auch leichte Ladungen).
- 60 Angebote, stündlich verschwinden rund 8 % und neue kommen nach. Ladebeginn in 1 bis 17 Stunden.
- Nach Anteil fester Kosten zeigen im Mittel nur etwa 4 der 60 Angebote einen Gewinn (1 bis 10).
- Preis = (80 € + km × 1,20 bis 1,50 €) × Gewichtsfaktor (0,7 + 0,0165 je Tonne) × Art
  (Standard 1,0, Termin 1,18, Express 1,4). Alles **Schätzung**, bewusst etwas unter Markt, weil
  Rampenwartezeiten und Umwege noch fehlen.
- Verbrauch: 24 l/100 km leer, plus 0,32 l je Tonne Ladung (**Schätzung**).
- Jedes Angebot passt auf den Auflieger; Gewicht und Paletten begrenzen noch nichts.
- Maut gilt auf allen Kilometern (auch Landstraße und Stadt wie Autobahn/Bundesstraße).
- Diesel wird nach Tourende abgerechnet, ohne Tankstopps, ohne Großkundenrabatt und Umsatzsteuer.
- Spesen je volle 24 Stunden einer Tour plus Rest über 8 Stunden, nicht je Kalendertag.
- Fahrer arbeitet ohne Urlaub, Krankheit und Überstundenzuschläge.
- Kunden zahlen immer; jeder fünfte verspätet. Keine Mahnungen oder Forderungsausfälle (Phase 4).
- Keine Steuern, keine Abschreibung, keine Bilanz (Phase 4).
- Zahlungsunfähig: 14 Tage lang unter dem Überziehungsrahmen von 10.000 €. Rettung: Factoring und Zahlungseingänge.
- Ladezeiten je 90 Minuten fest. Keine Lizenz- und Kapitalprüfung bei der Gründung.

## Testspieler (je 10 Läufe über 2 Jahre, Stand 30.12.2026)
| Strategie | pleite | Vermögen im Mittel |
|---|---|---|
| planlos | 10 von 10, nach rund 4 Monaten | −31.000 € |
| solide | 0 von 10 | 28.000 € |
| optimiert | 0 von 10 | 35.000 € |

Start ist −15.000 € (25.000 € Guthaben, 40.000 € Kredit). Neu berechnen: `npm run testspieler`.
