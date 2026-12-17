# SingSchmiede – Benutzerhandbuch

Dieses Handbuch erklärt alle Funktionen von SingSchmiede – von der Vorbereitung eines Liederabends
bis zur Bedienung live auf der Bühne. Für den schnellen Einstieg reicht der
[Quickstart in der README](../README.md#quickstart).

## Inhalt

1. [Überblick: die Fenster](#1-überblick-die-fenster)
2. [Das Steuerpult](#2-das-steuerpult)
3. [Einen Liederabend vorbereiten](#3-einen-liederabend-vorbereiten)
4. [Bildschirme einrichten](#4-bildschirme-einrichten)
5. [Live bedienen](#5-live-bedienen)
6. [Die Ansichten: Beamer, Gitarre, Klavier](#6-die-ansichten-beamer-gitarre-klavier)
7. [Begleitung und Musik](#7-begleitung-und-musik)
8. [Pausenbildschirm](#8-pausenbildschirm)
9. [Liedhefte als PDF](#9-liedhefte-als-pdf)
10. [Lieder schreiben (ChordPro-Format)](#10-lieder-schreiben-chordpro-format)
11. [Mitgelieferte und geschützte Lieder](#11-mitgelieferte-und-geschützte-lieder)
12. [Daten und Sicherung](#12-daten-und-sicherung)
13. [Tastenkürzel](#13-tastenkürzel)
14. [Fragen und Probleme](#14-fragen-und-probleme)

---

## 1. Überblick: die Fenster

SingSchmiede besteht aus einem **Steuerpult** und bis zu drei **Anzeigefenstern**. Alle laufen im selben
Browser auf einem Laptop und sind miteinander verbunden – ein Server oder Internet ist nicht nötig.

| Fenster | Wer sieht es? | Inhalt |
|---|---|---|
| **Steuerpult** | Bediener (Laptop) | Liederbuch, Programm, Start/Stopp, Tempo, Sprünge, Einstellungen |
| **Gesang** | Publikum (Beamer) | Liedtext groß, mit mitlaufender Markierung |
| **Gitarre** | Gitarrist (Bühnenmonitor) | Akkorde mit Griffbild, Countdown zum Wechsel, Anschlagmuster, Text mit Akkorden |
| **Klavier** | Pianist (Bühnenmonitor) | Akkorde als Tasten-Bild, Rhythmus, Notenzeile der Melodie |

Das Steuerpult ist der **Taktgeber**: Es läuft im eingestellten Tempo, alle Anzeigen folgen ihm,
die Band passt sich an. Der Bediener korrigiert live per Presenter oder Tastatur.

> Das Steuerpult-Fenster muss sichtbar bleiben (nicht minimieren) – es ist die Uhr für alle anderen.

## 2. Das Steuerpult

![Steuerpult](screenshots/steuerpult.png)

- **Kopfzeile:** links der Schalter **✎ Vorbereiten / ● Live** (siehe [Kapitel 5](#5-live-bedienen)), dann Titel,
  Tonart und Takt des Liedes; Zeile, Takt, Abschnitt und Zeit. Rechts:
  - **Beamer · Gitarre · Klavier** – grün, wenn die Anzeige offen und verbunden ist; ein Klick auf eine graue öffnet sie.
  - **Datenordner** – ✓ grün, wenn alles im Datenordner gespeichert ist (siehe [Kapitel 12](#12-daten-und-sicherung)).
  - **?** – Tasten und Hilfe (auch mit `F1`).
- **Links – Programm / Liederbuch:** Veranstaltung wählen, Programm ordnen, Lieder suchen und laden.
  Seltener Gebrauchtes (PDF des Liedes, Export, Löschen, Sicherung) steckt im Menü **⋯** unter dem Liederbuch.
  Darunter der **Editor** für das gewählte Lied (Änderungen wirken sofort).
- **Mitte – Transport:** Start/Pause, Zeile vor/zurück, *Zeile* (neu beginnen), *Anfang*.
  Darunter Tempo (± / Tap / Original), Transponieren, Schalter für Einzählen, Klick, Abschnitt wiederholen
  und Beamer schwarz, die Wahl **🎹 Begleitung** / **🎶 Musik** und Knöpfe für jeden Abschnitt des Liedes.
  Ganz unten **◀ Voriges Lied** / **Nächstes Lied ▶** mit dem Titel, der als Nächstes kommt.
- **Vorschau:** zeigt verkleinert, was gerade auf dem Beamer und auf dem Monitor zu sehen ist
  (der Monitor lässt sich zwischen Gitarre und Klavier umschalten).
- **Rechts – Karten:** Pausenbildschirm, Begleitung und Musik (Keyboard/MIDI aufklappbar), Bildschirme.

## 3. Einen Liederabend vorbereiten

### Lieder ins Liederbuch holen

- **Liederbuch:** alle Lieder an einem Ort. Suche nach Titel, Interpret oder Textstelle.
  Neue Lieder anlegen, `.cho`/`.txt`-Dateien laden (auch per Drag & Drop), über **⋯** exportieren oder löschen.
- **Veranstaltungen:** beliebig viele, z. B. „Adventssingen 2026“ oder „Mitsingabend Sommerfest“ –
  jede mit Name, Datum und eigenem **Programm**. Lieder im Liederbuch mit **+** ins Programm setzen,
  Reihenfolge per Ziehen ändern, mit **✕** entfernen. **✎** benennt um, **+** legt eine neue an,
  **⧉** kopiert die aktuelle als Vorlage, **🗑** löscht sie.
- **Versehen?** Nach dem Löschen eines Liedes, einer Veranstaltung oder einem ✕ im Programm erscheint unten
  10 Sekunden lang **Rückgängig**.
- **N / P** springt zum nächsten / vorigen Lied im Programm.
- Am Liedende zeigt der Beamer **„Als Nächstes: …“**, der Gitarrenmonitor ebenfalls.

Neue Lieder entstehen auf drei Wegen:

1. **+ Neues Lied** im Liederbuch und den Text im Editor schreiben (Format siehe [Kapitel 10](#10-lieder-schreiben-chordpro-format)).
2. **Dateien laden** (oder `.cho`/`.txt` auf die linke Spalte ziehen). Ein Lied mit gleichem Titel wird nach
   Rückfrage ersetzt – Programme, die das Lied enthalten, bleiben dabei erhalten.
3. Text von einer Akkord-Webseite in den Editor einfügen und **„Akkorde über Text → ChordPro“** klicken.

### Lieder prüfen

Vor dem ersten Einsatz jedes Lied einmal mit dem Musiker durchspielen: Stimmen **Tempo**,
**Zeilenlängen** und **Akkordwechsel**? Unter dem Editor zeigt SingSchmiede Zeilen, Abschnitte, Schläge
und Dauer an – und warnt, wenn eine Melodie nicht zur Zeilenlänge passt.

### Hefte drucken

Für Sänger und Musiker gibt es fertige PDF-Hefte – siehe [Kapitel 9](#9-liedhefte-als-pdf).

## 4. Bildschirme einrichten

1. Beamer per HDMI, Monitor per USB-C/DisplayPort anschließen, in Windows/Linux als **erweiterten** Desktop einrichten.
2. Im Steuerpult **„Bildschirme erkennen“** klicken und Zugriff erlauben.
3. Bei *Gesang* den Beamer, bei *Gitarre* bzw. *Klavier* den Monitor wählen → **Öffnen**
   (mit einem dritten Bildschirm auch Gitarre und Klavier gleichzeitig).
4. Im neuen Fenster einmal klicken (oder `F`) → Vollbild.

Ohne Bildschirmerkennung: Fenster öffnen, auf den Bildschirm ziehen, klicken.
Das Steuerpult-Fenster sichtbar lassen (nicht minimieren), es ist die Uhr.

Die Wahl der Bildschirme merkt sich SingSchmiede. Wurde der Zugriff einmal erlaubt, erkennt das Steuerpult die
Bildschirme beim nächsten Start von selbst.

Ein Fenster auf einem gewählten Bildschirm öffnet sich über den ganzen Bildschirm und schaltet – wo der Browser es
zulässt – direkt in den Vollbildmodus. Lässt der Browser das nicht zu, steht groß „Klicken oder F → Vollbild“ auf
der Anzeige: ein Klick, ein Tastendruck oder ein Druck auf den Presenter genügt. Wer auch diesen Schritt sparen will,
erlaubt in Chrome bzw. Edge unter *Einstellungen → Datenschutz und Sicherheit → Website-Einstellungen →
Zusätzliche Berechtigungen → Automatischer Vollbildmodus* die Seite von SingSchmiede.

**Tipps**

- Ein **Presenter** (Funk-Fernbedienung für Präsentationen) schaltet mit *Weiter/Zurück* die Zeilen –
  er sendet Bild↓/Bild↑ bzw. Pfeiltasten.
- Alle Fenster kommen vom selben Laptop – ein Tablet oder Notebook der Band lässt sich nicht verbinden.
  Für den Bühnenmonitor einen zweiten Bildschirm per USB-C/DisplayPort oder HDMI anschließen.

## 5. Live bedienen

![Steuerpult im Live-Modus](screenshots/steuerpult-live.png)

Vor Beginn oben links auf **● Live** schalten. Dann ist alles ausgeblendet, was das Programm verändern kann
(Editor, Löschen, Umsortieren, Einstellungen) – übrig bleiben Programm, Transport, Pausenbild und Lautstärke.
Mit **✎ Vorbereiten** kommt alles zurück. Läuft gerade ein Lied, fragt SingSchmiede nach, bevor ein Klick ins
Programm oder Liederbuch zu einem anderen Lied wechselt.

1. Lied im Programm wählen (oder **Nächstes Lied ▶**, **N** / **P**).
2. **Leertaste** – es wird ein Takt eingezählt (groß auf allen Anzeigen), dann läuft das Lied.
3. Singt die Gruppe schneller oder langsamer: Tempo mit **+ / −** anpassen oder **T** im Takt tippen.
4. Verpasst jemand den Einsatz: **R** startet die aktuelle Zeile neu, **← / →** springen zeilenweise,
   **1 – 9** direkt zu einem Abschnitt.
5. Refrain noch einmal? **L** wiederholt den aktuellen Abschnitt, bis du **L** erneut drückst.
6. Zwischen den Liedern: **W** zeigt das Pausenbild, **B** macht den Beamer schwarz.

Sprünge während des Spielens laufen sofort im Takt weiter – praktisch, wenn die Band umdisponiert.
Am Liedende zeigen Beamer und Monitor **„Als Nächstes: …“**.

## 6. Die Ansichten: Beamer, Gitarre, Klavier

### Gesang (Beamer)

![Beamer-Ansicht](screenshots/beamer.png)

Vorige Zeile, aktuelle Zeile mit mitlaufender Markierung (bereits gesungene Silben gelb), die nächsten
zwei Zeilen zum Vorauslesen. In Instrumentalteilen ein Fortschrittsbalken. Abschnittsname oben, Einzählen groß.

### Gitarre (Monitor)

![Gitarren-Monitor](screenshots/gitarre.png)

Aktueller und nächster Akkord mit Griffbild und Countdown („in 2 Schlägen“, gelb kurz vor dem Wechsel),
Anschlagmuster mit laufender Zählzeit, BPM, Takt, Schlag-Punkte, kompletter Text mit Akkorden (mitscrollend)
und unten die Ablaufleiste des Songs.

### Klavier (Monitor)

![Klavier-Monitor](screenshots/klavier.png)

Wie der Gitarrenmonitor, aber mit Tasten-Bildern statt Griffbildern: grün die Akkordtöne der rechten Hand,
orange der Basston der linken Hand. Statt Anschlagpfeilen zeigt „Rhythmus“ die Anschläge als Punkte.
Hat ein Lied einen Kapo, zeigt der Klaviermonitor die **klingenden** Akkorde (Gitarre in G mit Kapo 1 →
Klavier in As), damit beide zusammenpassen.

Hat ein Lied eine Melodie, steht über jeder Textzeile eine **Notenzeile**; die gerade gesungene Note leuchtet
grün, ihre Taste auf der Klaviatur blau – so lässt sich die Melodie mitspielen.

Läuft Begleitung oder Musik, zeigen Gitarren- und Klaviermonitor oben **„🎹 Begleitung läuft“** bzw. **„🎶 Musik läuft“**.

## 7. Begleitung und Musik

SingSchmiede kann selbst spielen – im eingestellten Tempo, und es folgt allem, was das Steuerpult macht:
Tempo, Sprünge, Abschnitt wiederholen, Transponieren. Beim Einzählen schweigt es. Oben im Steuerpult und in der
Karte **Begleitung und Musik** sind die beiden Arten klar getrennt; es läuft immer höchstens eine:

- **🎹 Begleitung** (Taste `I`) – **nur Akkorde**: Basston auf der 1 (in 4/4 die Quinte auf der 3),
  Akkorde im Rhythmus des Anschlagmusters, im 3/4-Takt als Walzer. Die Melodie singen alle selbst –
  gedacht für den Fall, dass die Gitarre Pause macht oder eine Saite reißt.
- **🎶 Musik** (Taste `M`) – **das ganze Lied mit Melodie**, zum Mitsingen ohne Musiker oder als Musik im Hintergrund.
  Besetzung:
  - **Festlich** – Melodie (Flöte), Glockenspiel auf den langen Melodietönen, Streicher-Teppich,
    Bass, Klavier im Rhythmus des Anschlagmusters, bei flotten Liedern Schlittenglöckchen. Mit mehr Hall.
  - **Klavier** – wie man es am Klavier spielt: rechts die Melodie, dazu Akkorde und Bass.

  Alle mitgelieferten Lieder haben eine Melodie. Bei eigenen Liedern ohne Melodie (`>`-Zeilen, siehe Song-Format)
  spielt auch „Musik“ nur die Akkorde; das Steuerpult zeigt das unter der Besetzung an.

- **Klang** der Begleitung: Klavier, E-Piano oder Orgel (eingebaut, funktioniert offline). Bei „Musik“ bestimmt er die Klavierstimme.
- **Ausgabe:** Lautsprecher des Laptops – oder nach „MIDI aktivieren“ ein MIDI-Ausgang
  (Keyboard, Digitalpiano, Synthesizer) für einen besseren Klang über die PA.
- **Lautstärke** per Regler.

Über MIDI spielt jede Stimme auf einem eigenen Kanal mit General-MIDI-Klang:

| Kanal | Stimme | Klang |
|---|---|---|
| 1 | Klavier (Akkorde, bei Musik „Klavier“ auch die Melodie) | Klavier / E-Piano / Orgel |
| 2 | Bass | Akustikbass |
| 3 | Melodie (Musik „Festlich“) | Flöte |
| 4 | Glockenspiel | Glockenspiel |
| 5 | Streicher | Streicher |
| 10 | Schlittenglöckchen | Schlagzeug |

## 8. Pausenbildschirm

![Pausenbildschirm](screenshots/pause.png)

Mit **W** (oder dem Button) erscheint auf dem Beamer statt des Textes ein Pausenbild:

- **Motiv:** *Advent* (Adventskranz mit flackernden Kerzen und Schneefall), *Winter* (nur Schnee) oder *Schlicht*
- **Kerzen:** automatisch nach dem Datum der Veranstaltung (1. bis 4. Advent) oder fest 0–4
- **Text**, z. B. „Gleich geht's weiter …“ oder „Glühwein gibt's am Stand“
- **Programm:** „Als Nächstes“ groß und die Liste der Lieder (schon gesungene ausgegraut)
- **Logo** des Vereins (wird automatisch verkleinert)

**B** (Beamer schwarz) hat Vorrang vor dem Pausenbild.

## 9. Liedhefte als PDF

![Liedheft, Gitarrenheft und Klavierheft](screenshots/hefte.png)

Im Tab **Programm** gibt es unter **PDF** drei Hefte für die ganze Veranstaltung:

- **📄 Text** (Liedheft) – für alle, die singen: Titelseite mit Inhaltsverzeichnis, dann alle Lieder
  nur mit Text, groß gesetzt. Refrains sind eingerückt, Wiederholungen stehen als „wie oben“ da.
- **🎸 Gitarre** / **🎹 Klavier** (Gitarren- bzw. Klavierheft) – für die Begleitung: Übersicht mit Tonart, Kapo, Tempo, Takt und Dauer,
  dann ein Lied pro Seite mit Akkorden über den Silben, Griffbildern aller Akkorde,
  Anschlagmuster und der Zeilenlänge in Takten (lange Lieder automatisch zweispaltig).

Das Klavierheft zeigt Tasten-Bilder statt Griffbildern und klingende Akkorde (Kapo herausgerechnet),
bei Liedern mit Melodie zusätzlich eine Notenzeile über jeder Textzeile.

Im **Liederbuch** gibt es im Menü **⋯** dasselbe für das gewählte Lied (**Textblatt** / **Gitarrenblatt** /
**Klavierblatt**); Gitarren- und Klavierblatt nehmen die aktuelle Transposition mit.

Es öffnet sich der Druckdialog des Browsers: als Ziel **„Als PDF speichern“** wählen
(oder direkt drucken). Tipp: „Kopf- und Fußzeilen“ ausschalten – die Seitenzahlen setzt
SingSchmiede selbst.

## 10. Lieder schreiben (ChordPro-Format)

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

[D:4]Alle Jahre [A7:2]wie[D:2]der            Melodie: Zeile mit > direkt unter der Textzeile
>a'4 a' h' a' g'2 fis'2

{chorus}                                  wiederholt den letzten Refrain
{pause: 8}                                8 Schläge Pause
```

#### Melodie

Eine Zeile, die mit `>` beginnt, gibt die Melodie der Textzeile darüber an. Sie ist optional –
ohne Melodie funktioniert alles wie bisher, nur das Arrangement bleibt bei den Akkorden.

- **Tonnamen** deutsch: `c d e f g a h`, erhöht `cis dis fis gis ais`, erniedrigt `es as b des ges`.
- **Oktave:** `c'` = eingestrichenes C (das C in der Mitte der Klaviatur), `c''` eine Oktave höher,
  `c` eine tiefer, `C` noch eine tiefer.
- **Dauer** dahinter: `1` ganze, `2` halbe, `4` Viertel, `8` Achtel, `16` Sechzehntel, Punkt = punktiert
  (`a'4.`). Die Dauer gilt weiter, bis eine neue kommt (`a'4 a' h'` = drei Viertel).
- `r` = Pause (`r8`), `~` = Haltebogen (`d'2.~ d'2.`), `|` = Taktstrich (nur zur Übersicht).
- Die Melodie beginnt mit der Zeile, also beim Auftakt, falls es einen gibt. Der letzte Ton darf in die
  nächste Zeile hineinklingen. Passt die Länge nicht zur Zeile, warnt das Steuerpult beim Einlesen.
- Beim Transponieren wandert die Melodie mit; bei Kapo klingt sie für das Klavier in der klingenden Tonart.

Alle mitgelieferten Lieder haben eine Melodie – sie sind gute Beispiele für die Schreibweise.

#### Wie lange dauert was?

- **Zeilenlänge:** `@N` / `@NT` an der Zeile › sonst Summe der Akkord-Längen (wenn alle angegeben) › sonst `{bars}`/`{beats}` › sonst 2 Takte.
- **Akkorde ohne Länge** teilen sich, was übrig bleibt, gleichmäßig. Ohne jede Angabe: 2 Akkorde in 2 Takten = je 1 Takt.
- **Auftakt:** Steht Text vor dem ersten Akkord (`und [C]steigt …`), wird er in den letzten Schlägen der
  vorigen Zeile gesungen – die Zeile erscheint auf dem Beamer entsprechend früher, der Akkord kommt pünktlich auf die 1.
- `{bars}`, `{beats}`, `{strum}` und `{pickup}` gelten ab der Stelle, an der sie stehen.

#### Songs von Akkord-Webseiten übernehmen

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

## 11. Mitgelieferte und geschützte Lieder

Im Ordner [`lieder/`](lieder/) liegen gemeinfreie Advents- und Weihnachtslieder (Texter und Komponisten
seit über 70 Jahren verstorben). Beim ersten Start landen sie automatisch im Liederbuch, später holt
**Liederbuch → 🎄 Mitgelieferte Lieder** fehlende wieder hinein.

Alle Jahre wieder · Leise rieselt der Schnee · Schneeflöckchen, Weißröckchen · Lasst uns froh und munter sein ·
Kling, Glöckchen, klingelingeling · Jingle Bells (englisch) · O Tannenbaum · Süßer die Glocken nie klingen ·
Fröhliche Weihnacht überall · Macht hoch die Tür · Tochter Zion · Es ist ein Ros entsprungen · Kommet, ihr Hirten ·
Ihr Kinderlein, kommet · O du fröhliche · Stille Nacht, heilige Nacht

Alle Lieder enthalten die **Melodie**. Sie stammt aus gemeinfreien Notenquellen: den Notenbeispielen der
deutschsprachigen Wikipedia-Artikel der Lieder (dort als LilyPond-Noten), für *Jingle Bells* den Originalnoten von James Lord Pierpont (mit allen vier Strophen)
und für *Fröhliche Weihnacht überall* der Fassung aus „Liederlust und Psalter“ (Cincinnati 1882). Sie wurden in die
Gitarren-Tonart des Liedes transponiert; Takt und Zeilenlängen sind an die Melodie angepasst
(z. B. *Leise rieselt der Schnee* 6/8 → 3/4 mit doppelten Notenwerten). *Stille Nacht* folgt der heute
gesungenen Fassung („Al-les schläft“ ohne Verzierung).

> **Akkorde, Tempo und Zeilenlängen sind ein Vorschlag** (Gitarre in D bzw. G). Vor dem ersten Einsatz
> mit dem Gitarristen einmal durchspielen und im Editor anpassen – Tonart notfalls per *Transponieren*.

Nach Änderungen an `lieder/*.cho` die eingebaute Liste neu erzeugen: `python3 tools/lieder-bundle.py`

#### Geschützte Lieder (z. B. Rolf Zuckowski)

Die GEMA-Lizenz einer Veranstaltung erlaubt das **Aufführen**, aber nicht das Veröffentlichen der Liedtexte.
Geschützte Texte deshalb nur lokal im Ordner `lieder-privat/` ablegen – er ist per `.gitignore` vom Repo
ausgeschlossen. Ist der SingSchmiede-Ordner als **Datenordner** verbunden ([Kapitel 12](#12-daten-und-sicherung)),
übernimmt SingSchmiede die Lieder daraus **automatisch** – neue Dateien beim Start oder sobald das Steuerpult wieder
in den Vordergrund kommt, geänderte Dateien ebenso. Umgekehrt schreibt der Editor Änderungen an diesen Liedern
direkt in die Datei zurück. Ohne Datenordner: über **Dateien laden** holen; ein Lied mit gleichem Titel wird
(nach Rückfrage) ersetzt, Programme mit diesem Lied bleiben erhalten. Für die Projektion der Texte
auf eine Leinwand beim Verlag bzw. über die üblichen Liedtext-Lizenzen klären, was nötig ist.

## 12. Daten und Sicherung

### Datenordner (empfohlen)

Beim ersten Start fragt SingSchmiede nach einem **Datenordner**. Wähle den **SingSchmiede-Ordner selbst** – also den
Ordner mit `index.html`, z. B. auf dem USB-Stick. Ab dann speichert SingSchmiede alles automatisch dort:

| Ordner / Datei | Inhalt |
|---|---|
| `daten/singschmiede.json` | Liederbuch, Veranstaltungen, Pausenbild und Einstellungen |
| `daten/sicherungen/` | jeden Tag eine Sicherung des vorigen Standes (die letzten 14 bleiben) |
| `lieder-privat/` | eigene Lieder als `.cho` – werden automatisch übernommen und beim Bearbeiten zurückgeschrieben |

So wandern Lieder und Programme mit dem Stick von Rechner zu Rechner. Der Knopf oben rechts zeigt den Stand:

- **✓ Gespeichert 19:42** – alles liegt im Datenordner. Ein Klick wählt einen anderen Ordner.
- **💾 Datenordner verbinden** – der Browser fragt nach jedem Neustart einmal nach, ob SingSchmiede den Ordner
  verwenden darf: klicken und erlauben. Mit *„Bei jedem Besuch zulassen“* entfällt das künftig.
- **💾 Datenordner wählen** – auf diesem Rechner ist noch kein Ordner gewählt.
- **⚠ Nicht gespeichert** – Speichern ist fehlgeschlagen (z. B. Stick abgezogen). Klicken versucht es erneut.

Auf einem anderen Rechner übernimmt SingSchmiede den Stand vom Stick. Wurde auf beiden Seiten etwas geändert,
fragt es, welcher Stand gelten soll; der andere landet in `daten/sicherungen/`.

Der Datenordner braucht Chrome oder Edge. Bis er verbunden ist, speichert SingSchmiede im Browser und schreibt die
Änderungen nach dem Verbinden in den Ordner. Der Ordner `daten/` ist per `.gitignore` vom Repo ausgeschlossen.

### Sicherung als Datei

Im Liederbuch unter **⋯ → 💾 Sicherung speichern** entsteht eine `.json`-Datei mit allem;
**📂 Sicherung laden** liest sie wieder ein und führt sie mit dem Bestand zusammen – z. B. für Firefox oder als
zusätzliche Kopie.

## 13. Tastenkürzel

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
| E / K | Einzählen / Klick beim Einzählen an/aus |
| I | Begleitung (nur Akkorde) an/aus |
| M | Musik mit Melodie an/aus |
| N / P | nächstes / voriges Lied im Programm |
| F1 / ? | Tasten und Hilfe |

Sprünge während des Spielens laufen sofort im Takt weiter – praktisch, wenn die Band umdisponiert.

## 14. Fragen und Probleme

**Die Anzeigefenster bleiben stehen oder ruckeln.**
Das Steuerpult ist die Uhr. Fenster nicht minimieren und nicht komplett verdecken – sonst bremst der Browser es aus.

**„Bildschirme erkennen“ fehlt oder findet nichts.**
Die Bildschirmzuordnung gibt es nur in Chrome, Chromium und Edge. Den Beamer in den Anzeige-Einstellungen
als *erweiterten* Desktop einrichten (nicht duplizieren). Notfalls Fenster per Hand auf den Bildschirm ziehen
und mit `F` auf Vollbild schalten.

**Die Veranstaltung ist nach dem Neustart leer.**
Das war ein Fehler bis Dezember 2026: Beim allerersten Start wurde das Liederbuch nicht gespeichert, die Lieder
bekamen bei jedem Start neue IDs. Behoben – die Lieder einmal neu ins Programm setzen, danach bleiben sie.

**Es kommt kein Ton.**
Browser brauchen einen Klick oder Tastendruck, bevor sie Ton abspielen dürfen – einmal ins Steuerpult klicken.
Lautstärke-Regler und Ausgabe in der Karte *Begleitung und Musik* prüfen.

**„Musik“ spielt nur Akkorde.**
Das Lied hat keine Melodie (`>`-Zeilen). Bei mitgelieferten Liedern: **Liederbuch → 🎄 Mitgelieferte Lieder**
bietet an, ältere Kopien ohne Melodie durch die aktuelle Fassung zu ersetzen.
Bei eigenen Dateien die Datei erneut über **Dateien laden** holen und das Ersetzen bestätigen.

**MIDI-Ausgang wird nicht angezeigt.**
Web-MIDI gibt es nur in Chrome, Chromium und Edge. Gerät vor dem Klick auf **MIDI aktivieren** anschließen
und den Zugriff erlauben.

**Die Lieder sind auf einem anderen Laptop nicht da.**
Oben rechts auf **💾 Datenordner wählen** klicken und den SingSchmiede-Ordner auf dem Stick wählen – dann übernimmt
SingSchmiede den Stand vom Stick (siehe [Kapitel 12](#12-daten-und-sicherung)).

**Oben rechts steht nach jedem Start „Datenordner verbinden“.**
Der Browser fragt aus Sicherheitsgründen nach jedem Neustart nach. Klicken und *„Bei jedem Besuch zulassen“* wählen.

**Ich habe versehentlich etwas gelöscht.**
Direkt danach unten auf **Rückgängig** klicken (10 Sekunden lang). Später: In `daten/sicherungen/` liegt für jeden
Tag der vorige Stand – über **⋯ → 📂 Sicherung laden** einlesen.

**Das Steuerpult meldet „Melodie dauert … Schläge, die Zeile …“.**
Die Notenwerte einer `>`-Zeile ergeben nicht die Länge der Textzeile. Zeilenlänge (`@N`, Akkord-Längen)
oder Notenwerte anpassen – siehe [Wie lange dauert was?](#wie-lange-dauert-was)
