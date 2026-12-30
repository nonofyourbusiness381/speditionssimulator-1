# Vereinfachungen gegenüber der Realität

## Zeit und Fahrt
- Jeder LKW fährt im Schnitt 70 km/h (**Schätzung**), unabhängig von Land und Straße.
- Noch keine Tankstopps und keine Wartezeiten an Grenzen.
- Fahrverbot an Sonntagen und bundesweiten Feiertagen von 0 bis 22 Uhr, auch auf Strecken im Ausland.
  Länderfeiertage, Ferienfahrverbot und Ausnahmen (z. B. frische Lebensmittel) fehlen.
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

## Disposition (Phase 3)
- Bis zu 5 Aufträge gleichzeitig, Grenze 25 t und 33 Paletten. Keine Lademeter getrennt von Paletten,
  keine Be- und Entladereihenfolge im Auflieger (man kommt an jede Palette).
- Neue Aufträge werden an der finanziell besten Stelle eingefügt, ohne ein Ladefenster zu verpassen.
  Verspätetes Liefern ist erlaubt und kostet die Vertragsstrafe (höchstens einmal je Auftrag).
- Die laufende Strecke wird nicht umgeleitet. Zuladungen auf dem Weg zum nächsten Halt gehen erst danach.
- Lieferfenster haben nur Termin-Aufträge (4 Stunden). Sonntags und feiertags wird nicht verladen.
- Störungen (alle Werte **Schätzung**): Stau 6 % je 100 km (20–120 min), Panne 2 % je 1000 km
  (3–8 h, 600 € Reparatur), Rampenwartezeit 12 % je Halt (1–5 h). Die Vorschau kennt sie nicht.
  Je Strecke höchstens eine Störung je Art.
- Standgeld 40 € je Stunde Rampenwartezeit ab der dritten Stunde (**Schätzung**), Kunden zahlen es immer.
- Ein Stau zählt als Lenkzeit; Verstöße dadurch werden noch nicht bestraft.

## Aufträge und Geld
- Nur Frachten innerhalb Deutschlands, ein LKW, ein Fahrer.
- Markt nach Umkreis: rund um jede deutsche Stadt mindestens 55 fahrbare Angebote (200 km Straße).
  Stündlich wechseln rund 8 %. 40 % sind Teilladungen (3–16 Paletten).
- Frachtgüter mit eigenen Preisfaktoren; 3 % Ausreißer (1,35- bis 1,8-fach).
- Absagen geht, solange nicht geladen ist und der LKW nicht gerade dorthin fährt; kostet die Vertragsstrafe.
- Ladebeginn meist kurzfristig, bis zu 48 Stunden im Voraus.
- Gefahrgut, Kühlware und Express mit Doppelbesetzung (ab 450 km) sind sichtbar, aber noch gesperrt.
- Laden und Entladen je 45 Minuten plus 3,2 Minuten je Palette.
- Preis = (50 € + km × 1,05 bis 1,35 €) × Auslastung (0,4 + 0,8 × Anteil an Platz oder Nutzlast) × Art
  (Standard 1,0, Termin 1,18, Express 1,4) × Frachtgut; Doppelbesetzung zusätzlich × 1,6. Alles
  **Schätzung**. Zwei Teilladungen zusammen bringen mehr als eine volle Ladung.
- Verbrauch: 24 l/100 km leer, plus 0,32 l je Tonne Ladung (**Schätzung**).
- Maut gilt auf allen Kilometern (auch Landstraße und Stadt wie Autobahn/Bundesstraße).
- Diesel wird nach Tourende abgerechnet, ohne Tankstopps, ohne Großkundenrabatt und Umsatzsteuer.
- Spesen je volle 24 Stunden vom Losfahren bis Feierabend plus Rest über 8 Stunden, nicht je Kalendertag.
- Fahrer arbeitet ohne Urlaub, Krankheit und Überstundenzuschläge.
- Kunden zahlen immer; jeder fünfte verspätet. Keine Mahnungen oder Forderungsausfälle (Phase 4).
- Keine Steuern, keine Abschreibung, keine Bilanz (Phase 4).
- Zahlungsunfähig: 14 Tage lang unter dem Überziehungsrahmen von 10.000 €. Rettung: Factoring und Zahlungseingänge.
- Keine Lizenz- und Kapitalprüfung bei der Gründung.

## Testspieler (je 10 Läufe über 2 Jahre, Stand 30.12.2026, nach Phase 3)
| Spielweise | pleite | Vermögen nach 2 Jahren (Ø) |
|---|---|---|
| planlos | 10/10 nach rund 4 Monaten | −42.000 € |
| solide | 0/10 | 16.000 € |
| optimiert (mit Zuladungen) | 0/10 | 27.000 € |

Startwert: −15.000 € (Guthaben minus Kredit). Neu berechnen: `npm run testspieler`.
