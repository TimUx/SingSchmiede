# SingSchmiede

**Freie Open-Source-Software für Adventssingen, Mitsingabende und Lagerfeuerrunden.**

Liedtexte im Tempo auf Beamer und Bühnenmonitor – mit Akkorden und Griffbildern für die Gitarre,
Tasten und Noten fürs Klavier, eingebauter Begleitmusik, Pausenbild und fertigen Liedheften als PDF.
Ohne Installation, ohne Internet, läuft unter **Windows und Linux** in **Chrome, Chromium oder Edge**.

![Steuerpult](docs/screenshots/steuerpult.png)

| Beamer (Gesang) | Monitor Gitarre | Monitor Klavier |
|---|---|---|
| ![Beamer](docs/screenshots/beamer.png) | ![Gitarre](docs/screenshots/gitarre.png) | ![Klavier](docs/screenshots/klavier.png) |

| Pausenbildschirm | Liedheft · Gitarrenheft · Klavierheft (PDF) |
|---|---|
| ![Pausenbild](docs/screenshots/pause.png) | ![Liedhefte](docs/screenshots/hefte.png) |

## Funktionen

- **Steuerpult als Taktgeber:** Der Text läuft im eingestellten Tempo mit und lässt sich live per Tastatur oder Presenter
  korrigieren (Zeile vor/zurück, Abschnitt anspringen oder wiederholen, Tap-Tempo, Transponieren).
- **Beamer:** große Schrift, mitlaufende Markierung, nächste Zeilen zum Vorauslesen, Einzählen.
- **Gitarren-Monitor:** aktueller und nächster Akkord mit Griffbild und Countdown, Anschlagmuster, Text mit Akkorden.
- **Klavier-Monitor:** Akkorde als Tasten-Bild, Notenzeile mit der gerade gesungenen Note.
- **🎹 Begleitung / 🎶 Musik:** SingSchmiede spielt selbst – nur Akkorde oder das ganze Lied mit Melodie
  (über die Laptop-Lautsprecher oder ein MIDI-Keyboard).
- **Liederbuch und Veranstaltungen** mit eigenem Programm, **Pausenbildschirm** mit Adventskranz und Programm.
- **Datenordner auf dem USB-Stick:** alles wird automatisch im SingSchmiede-Ordner gespeichert und wandert mit
  von Rechner zu Rechner; eigene Lieder aus `lieder-privat/` werden automatisch übernommen.
- **Live-Modus**, der alles ausblendet, was das laufende Programm verändern kann, und **Rückgängig** nach dem Löschen.
- **Liedhefte als PDF** für Sänger, Gitarre und Klavier.
- **16 gemeinfreie Weihnachtslieder** mit Akkorden und Melodie sind dabei.
- Lieder im offenen **ChordPro-Format**; „Akkorde über dem Text“ von Webseiten wird automatisch umgewandelt.

## Installation

SingSchmiede ist eine reine HTML/JavaScript-Anwendung – es muss nichts installiert werden.

**Voraussetzungen**

- Windows 10/11 oder Linux
- **Google Chrome, Chromium oder Microsoft Edge** in einer aktuellen Version.
  Firefox funktioniert eingeschränkt: kein Web-MIDI und keine automatische Bildschirmzuordnung.
- Für Liederabende: ein Beamer und optional ein oder zwei Bühnenmonitore, als *erweiterter* Desktop eingerichtet

**Herunterladen**

- **Als ZIP:** auf GitHub **Code → Download ZIP** wählen und entpacken.
- **Mit Git:**

  ```bash
  git clone https://github.com/TimUx/SingSchmiede.git
  ```

**Starten**

| System | So geht's |
|---|---|
| Windows | `start-windows.bat` doppelklicken – öffnet Chrome bzw. Edge im App-Modus |
| Linux | `./start-linux.sh` ausführen – sucht Chrome, Chromium, Edge oder Brave |
| beliebig | `index.html` in Chrome oder Edge öffnen |

Beim ersten Start fragt SingSchmiede nach einem **Datenordner**: den SingSchmiede-Ordner selbst wählen (z. B. auf dem
USB-Stick). Liederbuch, Veranstaltungen und Einstellungen liegen dann in `daten/` und reisen mit dem Stick mit –
samt täglicher Sicherung in `daten/sicherungen/`. Details im [Handbuch](docs/BENUTZERHANDBUCH.md#12-daten-und-sicherung).

**Aktualisieren:** neue Version herunterladen bzw. `git pull` – `daten/` und `lieder-privat/` bleiben dabei unberührt.
Beim ZIP die neuen Dateien über den alten Ordner kopieren.

## Quickstart

In fünf Minuten zum ersten Mitsingen:

1. **Starten** (siehe oben) und den SingSchmiede-Ordner als **Datenordner** wählen.
   Beim ersten Start sind die mitgelieferten Weihnachtslieder schon im Liederbuch.
2. **Programm zusammenstellen:** im Tab **Programm** mit **+** eine Veranstaltung anlegen und das Datum setzen.
   Im Tab **Liederbuch** Lieder mit **+** ins Programm setzen, die Reihenfolge per Ziehen ändern.
3. **Bildschirme verbinden:** Beamer anschließen, in der Karte **Bildschirme** auf **„Bildschirme erkennen“** klicken,
   bei *Gesang* den Beamer wählen und **Öffnen**. Ebenso *Gitarre* bzw. *Klavier* auf dem Bühnenmonitor.
   Im neuen Fenster einmal klicken, dann läuft es im Vollbild. Oben im Steuerpult wird *Beamer* grün.
4. **Lied starten:** oben links auf **● Live** schalten, Lied im Programm anklicken und **Leertaste** drücken – ein Takt wird eingezählt, dann läuft der Text.
   Mit **+ / −** das Tempo anpassen, mit **← / →** Zeilen springen, mit **Nächstes Lied ▶** (oder **N**) weiter.
5. **Pause:** **W** zeigt das Pausenbild mit dem Programm, **B** macht den Beamer schwarz.

Ohne Band? Oben **🎶 Musik** einschalten (Taste **M**) – dann spielt SingSchmiede das Lied mit Melodie.

Vor dem Abend: im Programm unter **PDF** das Liedheft (**📄 Text**) für alle und **🎸 Gitarre** bzw. **🎹 Klavier** für die Musiker drucken.

## Tastatur

| Taste | Funktion |
|---|---|
| Leertaste | Start / Pause |
| → / ← (Bild↓ / Bild↑) | Zeile vor / zurück (auch mit Presenter) |
| ↓ / ↑ · 1 – 9 | Abschnitt vor / zurück · Abschnitt direkt |
| R · Pos1 | Zeile neu · Songanfang |
| + / − · T | Tempo ±1 · Tap-Tempo |
| L | aktuellen Abschnitt wiederholen |
| W · B | Pausenbild · Beamer schwarz |
| I · M | Begleitung (nur Akkorde) · Musik mit Melodie |
| N · P | nächstes · voriges Lied im Programm |
| F1 · ? | alle Tasten und Hilfe |

## Dokumentation

Das **[Benutzerhandbuch](docs/BENUTZERHANDBUCH.md)** erklärt alles im Detail: das Steuerpult, Bildschirme einrichten,
Live-Bedienung, die Ansichten, Begleitung und Musik (mit MIDI), Pausenbildschirm, PDF-Hefte,
das Song-Format mit Akkorden und Melodie, Datensicherung und Hilfe bei Problemen.

## Eigene Lieder

Lieder sind einfache Textdateien im [ChordPro-Format](docs/BENUTZERHANDBUCH.md#10-lieder-schreiben-chordpro-format):

```
{title: Alle Jahre wieder}
{tempo: 92}
{time: 4/4}
{key: D}

{start_of_verse}
[D:4]Alle Jahre [A7:2]wie[D:2]der
>a'4 a' h' a' g'2 fis'2
{end_of_verse}
```

Akkorde stehen in eckigen Klammern vor der Silbe (`:4` = Dauer in Schlägen), die optionale `>`-Zeile darunter
ist die Melodie. Die mitgelieferten Lieder in [`lieder/`](lieder/) sind gute Beispiele.

**Urheberrecht:** Mitgeliefert werden nur gemeinfreie Lieder. Geschützte Texte (z. B. von Rolf Zuckowski) gehören
in den Ordner `lieder-privat/` – er ist per `.gitignore` vom Repo ausgeschlossen. Mit verbundenem Datenordner landen
sie automatisch im Liederbuch, sonst über **Dateien laden**. Die GEMA-Lizenz einer Veranstaltung erlaubt das Aufführen, nicht aber das Veröffentlichen der Liedtexte.

## Für Entwickler

- Reines HTML/CSS/JavaScript ohne Build-Schritt und ohne Abhängigkeiten; klassische Skripte, damit alles auch über `file://` läuft.
- `index.html` + `js/control.js`: Steuerpult · `view.html` + `js/view.js`: Anzeigefenster ·
  `js/common.js`: Parser, Griffbilder, Noten · `js/backing.js`: Begleitung und Musik · `js/print.js`: PDF-Hefte ·
  `js/folder.js`: Datenordner (File-System-Access-API).
- Nach Änderungen an `lieder/*.cho` die eingebaute Liste neu erzeugen: `python3 tools/lieder-bundle.py`
- `tests/`: automatische Prüfungen, die auch in der CI laufen; die Befehle stehen in [AGENTS.md](AGENTS.md#prüfen).
- `video/`: Skripte für das Erklärvideo (Aufnahme mit Playwright, Sprechertext).

## Lizenz

SingSchmiede ist freie Software unter der [MIT-Lizenz](LICENSE).

Liedtexte sind davon nicht erfasst: Für eigene Songs gilt das Urheberrecht der jeweiligen Autoren.
Gemeinfrei sind in der Regel Lieder, deren Texter und Komponisten seit mehr als 70 Jahren verstorben sind.
