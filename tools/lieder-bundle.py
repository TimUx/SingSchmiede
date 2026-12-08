#!/usr/bin/env python3
"""Packt alle Lieder aus lieder/*.cho in js/lieder.js, damit die App sie auch
ohne Webserver (per Doppelklick über file://) mitliefern kann.

Aufruf nach jeder Änderung an lieder/:  python3 tools/lieder-bundle.py
"""
import json
import pathlib

root = pathlib.Path(__file__).resolve().parent.parent
songs = [p.read_text(encoding='utf-8') for p in sorted((root / 'lieder').glob('*.cho'))]
out = root / 'js' / 'lieder.js'
out.write_text(
    '/* Automatisch erzeugt aus lieder/*.cho – nicht von Hand bearbeiten.\n'
    ' * Neu erzeugen mit: python3 tools/lieder-bundle.py */\n'
    'window.BT_LIEDER = ' + json.dumps(songs, ensure_ascii=False, indent=1) + ';\n',
    encoding='utf-8')
print(f'{len(songs)} Lieder -> {out.relative_to(root)}')
