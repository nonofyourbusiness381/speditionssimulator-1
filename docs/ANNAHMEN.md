# Vereinfachungen gegenüber der Realität

## Zeit und Fahrt
- Jeder LKW fährt im Schnitt 70 km/h (**Schätzung**), unabhängig von Land und Straße.
- Noch keine Staus, Fahrverbote, Tankstopps oder Wartezeiten.
- Der Start einer Fahrt ist frei wählbar; der LKW wird ohne Zeit und Kosten dorthin gesetzt (nur Phase 1).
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

## Lenk- und Ruhezeiten (Zweig `phase-2`, noch nicht veröffentlicht)
- Ein Fahrer. Noch ohne geteilte Pause (15 + 30), verkürzte Tages- und Wochenruhe, Ausgleich und Zwei-Fahrer-Besatzung.
- Nur Lenken und Ruhen; andere Arbeitszeit (Laden, Warten) folgt mit den Aufträgen.
- Überziehen und Bußgelder folgen später.
- Eine Fähre zählt je nach Dauer als Pause oder Tagesruhe, ohne die Sonderregeln für Fährüberfahrten.
