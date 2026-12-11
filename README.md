# DOTZI PACMAN

Ein WordPress-Plugin mit einem spielbaren Pac-Man-Labyrinth und Ruhmeshalle.

## Installation

1. Kopiere diesen Ordner nach `wp-content/plugins/wp_pacman`.
2. Aktiviere **Dotzi Pacman** im WordPress-Menü **Plugins**.
3. Öffne **Einstellungen > Dotzi Pacman**, um das Spiel einzurichten.
4. Füge das Spiel mit diesem Shortcode in eine Seite oder einen Beitrag ein:

   `[dotzi_pacman]`

Gesteuert wird mit den Pfeiltasten oder WASD. Auf Touchscreens kannst du über das Spielfeld wischen oder das Steuerkreuz verwenden. Das Spiel bietet selbst erzeugte Arcade-Soundeffekte und einen eigenen Retro-Chiptune-Soundtrack. Über **Ton: an/aus** und **Musik: an/aus** lassen sich beide unabhängig voneinander steuern; die Einstellungen werden im Browser gespeichert.

## Spiel

Das Spiel umfasst fünf Level mit leicht unterschiedlichen Labyrinthen. Das aktuelle Level wird neben dem Punktestand angezeigt. Nach jedem geschafften Level erscheint eine Meldung mit dem Fortschritt bis zum Sieg. Nach Level fünf ist das Spiel beendet. Pac-Man wird von Level zu Level etwas schneller; die Geister holen schrittweise auf und sind im letzten Level leicht schneller als Pac-Man.

Jede Partie beginnt mit drei Leben, die oberhalb des Labyrinths angezeigt werden. Nach einem Treffer wird angezeigt, wie viele Leben noch übrig sind. Bei verbleibenden Leben wartet das Spiel auf eine Taste, bevor es weitergeht. Nach einem Kraftpunkt fliehen die Geister und können gefressen werden; gefressene Geister kehren in die Geisterkammer zurück und bringen 200 Punkte.

Die Punkte und das höchste erreichte Level werden in der Ruhmeshalle gespeichert. Angemeldete Spielerinnen und Spieler erscheinen dort mit ihrem WordPress-Anzeigenamen. Für nicht angemeldete Personen wird ein zufälliger Name erstellt und im Browser gespeichert.

## Einstellungen

Unter **Einstellungen > Dotzi Pacman** kannst du bis zu zehn alternative Pac-Man-Symbole hochladen. Bei jedem Spielstart wird eines davon zufällig ausgewählt.

Im Bereich **Spiel** kannst du Folgendes einstellen:

- Anfangsgeschwindigkeit (100–600 Millisekunden pro Zug)
- Dauer der Geister-Verletzbarkeit nach einem Kraftpunkt (1–30 Sekunden)
- Anzeigebreite des Spielfelds (320–1200 Pixel; auf kleineren Bildschirmen wird es verkleinert)
- Eine optionale TXT-Datei für jedes der fünf Level. Nicht belegte Level verwenden die Beispielkarte mit leicht unterschiedlichen Durchgängen.
- Eine eigene WAV-Datei aus der Mediathek als Hintergrundmusik
- Lautstärke für Soundeffekte und Hintergrundmusik (jeweils 0–100 Prozent; Standardwerte: 80 und 25 Prozent)

Wird die eigene Musikdatei entfernt, verwendet das Spiel wieder den integrierten Chiptune-Soundtrack. Administratorinnen und Administratoren können auf derselben Einstellungsseite außerdem alle Einträge der Ruhmeshalle dauerhaft löschen; dabei wird auch der lokal gespeicherte Rekord beim nächsten Spielaufruf in allen Browsern zurückgesetzt.

## Format der Leveldatei

Jede Leveldatei muss aus genau 21 Zeilen mit jeweils 21 durch Leerzeichen getrennten Zahlen von `0` bis `9` bestehen. Die Zahlen bedeuten:

| Zahl | Bedeutung |
| --- | --- |
| 0 | Geistertür (nur Geister können hindurch) |
| 1 | Leerer, begehbarer Gang |
| 2 | Energizer (Power-Pille) |
| 3 | Normaler Punkt |
| 4 | Wand |
| 5 | Pac-Man-Startposition |
| 6 | Startposition von Blinky |
| 7 | Startposition von Pinky |
| 8 | Startposition von Inky |
| 9 | Startposition von Clyde |

Eine Karte muss genau ein Feld `5`, je ein Feld `6`, `7`, `8` und `9`, mindestens eine Geistertür sowie mindestens einen Punkt oder Energizer enthalten. Alle Punkte müssen vom Pac-Man-Start aus erreichbar sein. Level 1 verwendet ohne eigene Datei exakt die Beispielkarte. Für die übrigen nicht belegten Level dient die Beispielkarte als Grundlage; pro Level werden zusätzliche Durchgänge geöffnet.
