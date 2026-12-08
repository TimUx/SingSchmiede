# SingSchmiede

**Freie Open-Source-Software für Adventssingen, Mitsingabende und Lagerfeuerrunden.**

Liedtexte im Tempo auf Beamer und Bühnenmonitor – ohne Installation, läuft unter **Windows und Linux**
in **Chrome, Chromium oder Edge**. (Firefox kann kein Web-MIDI und keine Bildschirmzuordnung.)

Das Steuerpult ist der Taktgeber: Es läuft im eingestellten Tempo, die Band passt sich an.
Der Bediener korrigiert live per DJ-Controller, Presenter oder Tastatur.

## Starten

- **Windows:** `start-windows.bat` doppelklicken (öffnet Edge im App-Modus)
- **Linux:** `./start-linux.sh` (sucht Chrome/Chromium/Edge)
- oder einfach `index.html` in Chrome/Edge öffnen

## Zwei Bildschirme

1. Beamer per HDMI, Monitor per USB-C/DisplayPort anschließen, in Windows/Linux als **erweiterten** Desktop einrichten.
2. Im Steuerpult **„Bildschirme erkennen“** klicken und Zugriff erlauben.
3. Bei *Gesang* den Beamer, bei *Gitarre* den Monitor wählen → **Öffnen**.
4. Im neuen Fenster einmal klicken (oder `F`) → Vollbild.

Ohne Bildschirmerkennung: Fenster öffnen, auf den Bildschirm ziehen, klicken.
Das Steuerpult-Fenster sichtbar lassen (nicht minimieren), es ist die Uhr.

## Ansichten

**Gesang (Beamer):** vorige Zeile, aktuelle Zeile mit mitlaufender Markierung, die nächsten zwei Zeilen
zum Vorauslesen. In Instrumentalteilen ein Fortschrittsbalken. Abschnittsname oben, Einzählen groß.

**Gitarre (Monitor):** aktueller und nächster Akkord mit Griffbild und Countdown („in 2 Schlägen“,
gelb kurz vor dem Wechsel), Anschlagmuster mit laufender Zählzeit, BPM, Takt, Schlag-Punkte,
kompletter Text mit Akkorden (mitscrollend) und Ablaufleiste des Songs.

## Liederbuch und Programm

- **Liederbuch:** alle Lieder an einem Ort. Suche nach Titel, Interpret oder Textstelle.
  Neue Lieder anlegen, `.cho`/`.txt`-Dateien laden (auch per Drag & Drop), einzeln exportieren.
- **Veranstaltungen:** beliebig viele, z. B. „Adventssingen 2026“ oder „Mitsingabend Sommerfest“ –
  jede mit Name, Datum und eigenem **Programm**. Lieder im Liederbuch mit **+** ins Programm setzen,
  Reihenfolge per Ziehen ändern, mit **✕** entfernen. Mit **⧉** eine Veranstaltung als Vorlage kopieren.
- **N / P** (oder MIDI) springt zum nächsten / vorigen Lied im Programm.
- Am Liedende zeigt der Beamer **„Als Nächstes: …“**, der Gitarrenmonitor ebenfalls.

## Liedhefte als PDF

Im Tab **Programm** gibt es zwei Hefte für die ganze Veranstaltung:

- **📄 Liedheft** – für alle, die singen: Titelseite mit Inhaltsverzeichnis, dann alle Lieder
  nur mit Text, groß gesetzt. Refrains sind eingerückt, Wiederholungen stehen als „wie oben“ da.
- **🎸 Gitarrenheft** – für die Begleitung: Übersicht mit Tonart, Kapo, Tempo, Takt und Dauer,
  dann ein Lied pro Seite mit Akkorden über den Silben, Griffbildern aller Akkorde,
  Anschlagmuster und der Zeilenlänge in Takten (lange Lieder automatisch zweispaltig).

Im **Liederbuch** gibt es dasselbe für das gewählte Lied (**Textblatt** / **Gitarrenblatt**);
das Gitarrenblatt nimmt dabei die aktuelle Transposition mit.

Es öffnet sich der Druckdialog des Browsers: als Ziel **„Als PDF speichern“** wählen
(oder direkt drucken). Tipp: „Kopf- und Fußzeilen“ ausschalten – die Seitenzahlen setzt
SingSchmiede selbst.

## Mitgelieferte Lieder

Im Ordner [`lieder/`](lieder/) liegen gemeinfreie Advents- und Weihnachtslieder (Texter und Komponisten
seit über 70 Jahren verstorben). Beim ersten Start landen sie automatisch im Liederbuch, später holt
**Liederbuch → 🎄 Mitgelieferte Lieder** fehlende wieder hinein.

Alle Jahre wieder · Leise rieselt der Schnee · Schneeflöckchen, Weißröckchen · Lasst uns froh und munter sein ·
Kling, Glöckchen, klingelingeling · Jingle Bells (englisch) · O Tannenbaum · Süßer die Glocken nie klingen ·
Fröhliche Weihnacht überall · Macht hoch die Tür · Tochter Zion · Es ist ein Ros entsprungen · Kommet, ihr Hirten ·
Ihr Kinderlein, kommet · O du fröhliche · Stille Nacht, heilige Nacht

> **Akkorde, Tempo und Zeilenlängen sind ein Vorschlag** (Gitarre in D bzw. G). Vor dem ersten Einsatz
> mit dem Gitarristen einmal durchspielen und im Editor anpassen – Tonart notfalls per *Transponieren*.

Nach Änderungen an `lieder/*.cho` die eingebaute Liste neu erzeugen: `python3 tools/lieder-bundle.py`

### Geschützte Lieder (z. B. Rolf Zuckowski)

Die GEMA-Lizenz einer Veranstaltung erlaubt das **Aufführen**, aber nicht das Veröffentlichen der Liedtexte.
Geschützte Texte deshalb nur lokal im Ordner `lieder-privat/` ablegen – er ist per `.gitignore` vom Repo
ausgeschlossen – und in der App über **Dateien laden** ins Liederbuch holen. Für die Projektion der Texte
auf eine Leinwand beim Verlag bzw. über die üblichen Liedtext-Lizenzen klären, was nötig ist.

## Pausenbildschirm

Mit **W** (oder dem Button / MIDI) erscheint auf dem Beamer statt des Textes ein Pausenbild:

- **Motiv:** *Advent* (Adventskranz mit flackernden Kerzen und Schneefall), *Winter* (nur Schnee) oder *Schlicht*
- **Kerzen:** automatisch nach dem Datum der Veranstaltung (1. bis 4. Advent) oder fest 0–4
- **Text**, z. B. „Gleich geht's weiter …“ oder „Glühwein gibt's am Stand“
- **Programm:** „Als Nächstes“ groß und die Liste der Lieder (schon gesungene ausgegraut)
- **Logo** des Vereins (wird automatisch verkleinert)

**B** (Beamer schwarz) hat Vorrang vor dem Pausenbild.

## Song-Format (ChordPro)

```
{title: Am Lagerfeuer}
{artist: Beispiel}
{tempo: 92}            Tempo in BPM
{time: 4/4}            Taktart
{key: G}               Tonart (Anzeige)
{capo: 2}              Kapodaster (Anzeige)
{strum: D-DU-UDU}      Anschlag: D=ab, U=auf, x=Dämpfer, -=Pause (8 Zeichen = Achtel in 4/4)
{bars: 2}              Standardlänge jeder Zeile in Takten   (oder {beats: 8} in Schlägen)
{pickup: 1}            Länge eines Auftakts in Schlägen (Standard 1, 0 = aus)

{start_of_verse}                          Abschnitte: verse, chorus, bridge, part: Name
[G]Die Sonne sinkt, der [D]Himmel glüht,     Akkorde teilen sich die Zeile gleichmäßig
[Em:6]Und wenn die Glut ver[C:2]geht,        [Akkord:N] = Akkord dauert N Schläge
[G:1T]bleibt, was wir ge[D:1T]sungen haben   [Akkord:1T] = 1 Takt
und [C]steigt mit in die [D]Flammen.         Text vor dem 1. Akkord = Auftakt
[C]erst leise, dann ganz [D]laut  @4         @N  = Zeile dauert N Schläge
[G] [D] [Em] [C] @4T                         @NT = N Takte · nur Akkorde = Instrumental
{end_of_verse}

{chorus}                                  wiederholt den letzten Refrain
{pause: 8}                                8 Schläge Pause
```

### Wie lange dauert was?

- **Zeilenlänge:** `@N` / `@NT` an der Zeile › sonst Summe der Akkord-Längen (wenn alle angegeben) › sonst `{bars}`/`{beats}` › sonst 2 Takte.
- **Akkorde ohne Länge** teilen sich, was übrig bleibt, gleichmäßig. Ohne jede Angabe: 2 Akkorde in 2 Takten = je 1 Takt.
- **Auftakt:** Steht Text vor dem ersten Akkord (`und [C]steigt …`), wird er in den letzten Schlägen der
  vorigen Zeile gesungen – die Zeile erscheint auf dem Beamer entsprechend früher, der Akkord kommt pünktlich auf die 1.
- `{bars}`, `{beats}`, `{strum}` und `{pickup}` gelten ab der Stelle, an der sie stehen.

### Songs von Akkord-Webseiten übernehmen

Das übliche Format „Akkorde in einer Zeile über dem Text“ wird automatisch erkannt:

```
[Verse 1]
G                    D
Die Sonne sinkt, der Himmel glüht,
```

Beim **Dateien laden** wird es direkt umgewandelt; eingefügten Text wandelt der Button
**„Akkorde über Text → ChordPro“** im Editor um. Danach nur noch `{tempo: …}` und bei Bedarf Längen ergänzen.

- Abschnitte gehen als `{start_of_…}`, als Überschriftzeile `[Refrain]` oder `{c: Strophe 2}`.
- Deutsche Notation mit `H` wird erkannt (dann ist `B` = B♭).

## Bedienung

| Taste | Funktion |
|---|---|
| Leertaste | Start / Pause (Start an Zeilenanfang mit 1 Takt Einzählen) |
| → / Bild↓ | nächste Zeile (funktioniert mit Presentern) |
| ← / Bild↑ | Zeile zurück |
| ↓ / ↑ | nächster / vorheriger Abschnitt |
| 1 – 9 | Abschnitt direkt anspringen |
| R | Zeile neu · Pos1 = Songanfang |
| + / − / T | Tempo ±1 / Tap-Tempo |
| L | aktuellen Abschnitt wiederholen (z. B. Refrain ad lib.) |
| W | Pausenbild an/aus |
| B | Beamer schwarz |
| E / K | Einzählen / Klick-Ton an/aus |
| N / P | nächstes / voriges Lied im Programm |

Sprünge während des Spielens laufen sofort im Takt weiter – praktisch, wenn die Band umdisponiert.

## DJ-Controller (MIDI)

1. Controller per USB anstecken, **„MIDI aktivieren“** klicken und erlauben.
2. Bei einer Funktion **„Lernen“** klicken, dann das gewünschte Pad/den Button drücken.
3. Zuordnungen werden gespeichert. Funktioniert mit jedem Controller (Noten und CC-Buttons).

## Daten und Sicherung

Liederbuch, Veranstaltungen, Pausenbild-Einstellungen und MIDI-Belegung werden im Browser gespeichert
(pro Browser und Rechner). Unter **Liederbuch → 💾 Sicherung speichern** entsteht eine `.json`-Datei mit allem;
**📂 Sicherung laden** liest sie wieder ein und führt sie mit dem Bestand zusammen. So kommen Lieder und Programme
auf einen anderen Laptop – und gehen nicht verloren, wenn der Browser-Speicher gelöscht wird.

## Lizenz

SingSchmiede ist freie Software unter der [MIT-Lizenz](LICENSE).

Liedtexte sind davon nicht erfasst: Für eigene Songs gilt das Urheberrecht der jeweiligen Autoren.
Gemeinfrei sind in der Regel Lieder, deren Texter und Komponisten seit mehr als 70 Jahren verstorben sind.
