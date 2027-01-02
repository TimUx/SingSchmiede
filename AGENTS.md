# AGENTS.md

Hinweise für Coding-Agenten in diesem Repo. Funktionen und Bedienung stehen in der [README](README.md)
und im [Benutzerhandbuch](docs/BENUTZERHANDBUCH.md).

## Überblick

- Die App ist reines HTML/CSS/JavaScript ohne Build-Schritt, Paketmanager oder Abhängigkeiten.
- `tests/unit/`: Tests für `js/common.js` und alle `lieder/*.cho`, nur mit Node-Bordmitteln. `tests/browser/`:
  Browser-Smoke-Test mit Playwright; nur dort gibt es eine `package.json`.
- `.github/workflows/ci.yml` führt alle Prüfungen für PRs und Pushes auf `main` aus.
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

Node ab Version 22 und Python 3 genügen, für den Browser-Test zusätzlich Chromium.

```bash
# Syntax aller Skripte (ShellCheck nur, wenn installiert; die CI prüft es immer)
for f in js/*.js video/*.js tests/unit/*.js tests/browser/*.js; do node --check "$f" || echo "FEHLER: $f"; done
bash -n start-linux.sh
shellcheck start-linux.sh
python3 -m py_compile tools/*.py video/*.py

# Nach Änderungen an lieder/*.cho: Bundle neu erzeugen und js/lieder.js mit einchecken
python3 tools/lieder-bundle.py

# Tests für js/common.js und die Lieder
node --test tests/unit/*.test.js

# Browser-Smoke-Test
cd tests/browser
npm ci
npx playwright install --only-shell chromium
npm test
```

Mit einem vorhandenen Browser entfällt der Download: `CHROMIUM=/usr/bin/chromium npm test`.

Der Smoke-Test öffnet Steuerpult und alle drei Anzeigen mit einem Lied und schlägt bei Konsolenfehlern,
Ausnahmen und Internet-Anfragen fehl. Ton, MIDI, Datenordner, PDF-Druck und mehrere Bildschirme prüft er nicht.
Bei sichtbaren Änderungen die betroffenen Ansichten zusätzlich selbst im Browser ansehen: das Steuerpult und,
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
