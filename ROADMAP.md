# Weiterentwicklung

## Offen nach EUROPA 4.0-beta.1

Diese Punkte aus der Spezifikation für 4.0 sind nicht oder nur teilweise umgesetzt:

- **Verträge** zwischen Delegationen und eine **Bank mit begrenztem Vorrat**: nicht implementiert.
- **Inkrementelle 3D-Szene und Animationswarteschlange:** Die Szene baut die beweglichen Teile weiterhin bei jeder Zustandsänderung neu auf. Eine Warteschlange für Bau-, Handels- und Einkommensanimationen fehlt.
- **Miniaturen der besonderen Bauwerke** auf dem Brett: Die Bauwerke sind spielbar, haben aber noch keine eigenen 3D-Modelle.
- **Brettrand mit Zeitleiste, Bank und Auftragskarten** als 3D-Objekte: Die Aufträge erscheinen im Seitenfenster, nicht auf dem Tisch.
- **Tableaus** mit Rollenkarte, Zählern auf den Ressourcenschalen und Mustern für Farbfehlsichtige: offen.
- **Flüsse, weitere Wahrzeichen, Epochendekor und Mitgliedschaftsebenen in 3D:** offen.
- **Kamera:** Der Standardblick ist etwa 10 % näher als in 3.0; das Ziel von 30 % ist bei flachen Fenstern nicht erreicht.
- **Grafikstufen** steuern Pixeldichte, Kantenglättung und Schatten. Eine Stufe für Dekor und das Wiederherstellen eines verlorenen WebGL-Kontexts ohne Wechsel zur 2D-Karte fehlen.
- **Tutorial:** Die Lernpartie nutzt weiterhin die acht Schritte der Ausgabe 3.0, nun mit sichtbaren Fehlermeldungen.
- **Siegquoten:** Im Strategiemodus gewinnt Emil häufiger als die anderen Persönlichkeiten (26,9 % statt erwarteter rund 20 %; siehe `docs/TESTBERICHT-4.md`).
- **Rollen:** Händler (16,9 %) und Architekt (17,4 %) gewinnen seltener als Diplomat (23,1 %) und Ingenieur (22,5 %).
- **Entscheidungen:** Bei „Europa wächst zusammen“ und „Der Euro im Alltag“ wählen Bots fast immer dieselbe Option. Die Optionen müssen ausgeglichener werden.
- **Beschaffung:** Nur 5,4 % der Beschaffungen machen sofort einen Bau möglich. Die Regel sollte gezielter werden.
- **Besondere Bauwerke:** Sie werden seltener als einmal je Partie gebaut (1,4 % der Punkte).
- **Handel:** Bots handeln in v4 viel seltener (0,17 statt 0,67 Geschäfte je Zug). Menschliche Spieltests müssen zeigen, ob das gut so ist.


## Spieltests im Unterricht

Die Beta ist auf Deutsch spielbar. Die angegebenen 15–25 beziehungsweise 30–50 Minuten sind Designziele. Für den nächsten Unterrichtstest sollen Zugdauer, Verständnis der Fondsabstimmung und die Lesbarkeit der Karte auf den tatsächlich eingesetzten Geräten erfasst werden.

## Balance

Die reproduzierbare Simulation liefert einen Ausgangspunkt für weitere Anpassungen. Für menschliche Spielgruppen sollen insbesondere Handelsbereitschaft, knapp gescheiterte gemeinsame Projekte und die relativen Stärken der fünf Persönlichkeiten beobachtet werden. Die vorhandenen Regelfälle prüfen auch den gemeinsamen Verlust bei durchgängig verweigerter Unterstützung.

## Online-Multiplayer

Geplant sind private Räume mit Einladungscode, Bereitschaftsstatus, gemischte Menschen- und Botbesetzung sowie Wiederverbindung. Der nächste technische Schritt ist die serverseitige Zuordnung jeder Aktion zu einer berechtigten Delegation. Anschließend folgen gefilterte Zustandsübertragung, persistente Räume und Tests bei Verbindungsabbrüchen.

## Weitere Grafikarbeit

Zwanzig Orte besitzen eigene 3D-Modelle. Die übrigen 24 verwenden ein gemeinsames Stadthausmodell. Weitere ortsspezifische Bauten und der Wandel ganzer Stadtbilder sind offen. Die Grenzen auf dem Kartendruck dienen der heutigen Orientierung. Eine lückenlose Rekonstruktion historischer Grenzstände ist offen. Eine Messreihe auf realen Mobilgeräten ist ebenfalls offen.

## Replay

Das versionierte Aktionsprotokoll erlaubt bereits eine deterministische Rekonstruktion. Eine sichtbare Zeitsteuerung zum Zurück- und Vorspulen wäre eine spätere Erweiterung für den Unterricht.
