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
| B | Beamer schwarz |
| E / K | Einzählen / Klick-Ton an/aus |
| N / P | nächster / vorheriger Song |

Sprünge während des Spielens laufen sofort im Takt weiter – praktisch, wenn die Band umdisponiert.

## DJ-Controller (MIDI)

1. Controller per USB anstecken, **„MIDI aktivieren“** klicken und erlauben.
2. Bei einer Funktion **„Lernen“** klicken, dann das gewünschte Pad/den Button drücken.
3. Zuordnungen werden gespeichert. Funktioniert mit jedem Controller (Noten und CC-Buttons).

## Daten

Setlist, Songs und MIDI-Belegung werden im Browser gespeichert. Mit **Export** einzelne Songs als `.cho`
sichern, mit **Dateien laden** (oder Drag & Drop) wieder einlesen – so kommen die Songs auch auf einen anderen Laptop.

## Lizenz

SingSchmiede ist freie Software unter der [MIT-Lizenz](LICENSE).

Liedtexte sind davon nicht erfasst: Für eigene Songs gilt das Urheberrecht der jeweiligen Autoren.
Gemeinfrei sind in der Regel Lieder, deren Texter und Komponisten seit mehr als 70 Jahren verstorben sind.
