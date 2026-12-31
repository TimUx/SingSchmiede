# AGENTS.md

Hinweise für Coding-Agenten in diesem Repo. Funktionen und Bedienung stehen in der [README](README.md)
und im [Benutzerhandbuch](docs/BENUTZERHANDBUCH.md).

## Überblick

- Reines HTML/CSS/JavaScript ohne Build-Schritt, Paketmanager oder Abhängigkeiten. Es gibt keine automatischen
  Tests und keine CI.
- `index.html` + `js/control.js`: Steuerpult. `view.html` + `js/view.js`: Anzeigefenster
  (`?mode=sing`, `guitar` oder `piano`). Beide nutzen `js/common.js` (Parser, Griffbilder, Noten).
- `js/backing.js`: Begleitung und Musik. `js/print.js`: PDF-Hefte. `js/folder.js`: Datenordner
  (File-System-Access-API).
- `js/lieder.js` wird aus `lieder/*.cho` erzeugt und nicht von Hand bearbeitet.
- `video/`: Hilfsskripte für das Erklärvideo, nicht Teil der App.

## Starten

- Linux: `./start-linux.sh`, Windows: `start-windows.bat`
- Sonst `index.html` in Chrome, Chromium oder Edge öffnen. Ein Webserver ist nicht nötig.

## Prüfen

```bash
# Syntax aller Skripte
for f in js/*.js video/*.js; do node --check "$f" || exit 1; done
bash -n start-linux.sh

# Nach Änderungen an lieder/*.cho: Bundle neu erzeugen und js/lieder.js mit einchecken
python3 tools/lieder-bundle.py
```

Danach die betroffenen Ansichten im Browser öffnen und die Konsole auf Fehler prüfen: das Steuerpult und,
bei Änderungen an `js/common.js` oder `js/view.js`, alle drei Anzeigen.

## Review guidelines

- Alles muss über `file://` laufen: klassische Skripte statt ES-Module, kein `fetch` auf lokale Dateien,
  keine Ressourcen aus dem Internet.
- Texte aus Liedern, Veranstaltungen und Dateinamen müssen mit `BT.esc` maskiert werden, bevor sie in
  `innerHTML` landen.
- Gespeicherte Daten (`localStorage`, `daten/`) dürfen nicht verloren gehen. Ältere Stände müssen lesbar bleiben.
- Änderungen an `lieder/*.cho` brauchen das passend neu erzeugte `js/lieder.js`.
- Nur gemeinfreie Lieder gehören ins Repo, nie Inhalte aus `lieder-privat/` oder `daten/`.
- Chrome, Chromium und Edge sind das Ziel. In Firefox dürfen Web-MIDI und die Bildschirmzuordnung fehlen,
  der Rest soll weiter funktionieren.
