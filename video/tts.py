#!/usr/bin/env python3
"""Sprach-Clips für das Erklärvideo bei ElevenLabs erzeugen.

Liest video/sprechertext.md, erzeugt pro Absatz eine MP3 in video/audio/.
Schon vorhandene Clips werden übersprungen (kostet keine Credits).
API-Key aus der Umgebungsvariable ELEVENLABS_API_KEY.
"""
import json, os, re, sys, urllib.request

VOICE = 'FTNCalFNG5bRnkkaP5Ug'  # Otto – Casual and Normal (de)
MODEL = 'eleven_multilingual_v2'
HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, 'audio')

key = os.environ.get('ELEVENLABS_API_KEY')
if not key:
    sys.exit('ELEVENLABS_API_KEY fehlt')
text = open(os.path.join(HERE, 'sprechertext.md'), encoding='utf-8').read()
segs = re.findall(r'^\d+\. \[.*?\]\n(.+)$', text, re.M)
os.makedirs(OUT, exist_ok=True)
only = set(int(a) for a in sys.argv[1:])  # optional: nur bestimmte Clips neu

for i, s in enumerate(segs, 1):
    path = os.path.join(OUT, f'{i:02d}.mp3')
    if only and i not in only:
        continue
    if os.path.exists(path) and not only:
        print(f'{i:02d} vorhanden'); continue
    body = {
        'text': s, 'model_id': MODEL, 'language_code': 'de',
        'voice_settings': {'stability': 0.5, 'similarity_boost': 0.8, 'style': 0.0, 'use_speaker_boost': True, 'speed': 1.0},
        'previous_text': segs[i - 2] if i > 1 else None,
        'next_text': segs[i] if i < len(segs) else None,
    }
    req = urllib.request.Request(
        f'https://api.elevenlabs.io/v1/text-to-speech/{VOICE}?output_format=mp3_44100_128',
        data=json.dumps(body).encode(), method='POST',
        headers={'xi-api-key': key, 'Content-Type': 'application/json', 'Accept': 'audio/mpeg'})
    try:
        with urllib.request.urlopen(req, timeout=120) as r:
            data = r.read()
    except urllib.error.HTTPError as e:
        sys.exit(f'{i:02d} FEHLER {e.code}: {e.read().decode(errors="replace")[:400]}')
    open(path, 'wb').write(data)
    print(f'{i:02d} ok ({len(s)} Zeichen, {len(data)//1024} KB)')
def
