#!/usr/bin/env python3
"""Bilder + Sprach-Clips zum fertigen Video zusammensetzen.

Aufruf: python3 video/assemble.py <frames-ordner> [ausgabe.mp4]
Legt außerdem Untertitel (.srt) neben das Video und bettet sie als Spur ein.
"""
import json, os, re, subprocess, sys

HERE = os.path.dirname(os.path.abspath(__file__))
frames = os.path.abspath(sys.argv[1])
out = os.path.abspath(sys.argv[2] if len(sys.argv) > 2 else os.path.join(HERE, 'singschmiede-erklaervideo.mp4'))
tl = json.load(open(os.path.join(frames, 'timeline.json')))
texts = re.findall(r'^\d+\. \[.*?\]\n(.+)$', open(os.path.join(HERE, 'sprechertext.md'), encoding='utf-8').read(), re.M)

# Untertitel
def ts(s):
    ms = int(round(s * 1000)); h, ms = divmod(ms, 3600000); m, ms = divmod(ms, 60000); sec, ms = divmod(ms, 1000)
    return f'{h:02d}:{m:02d}:{sec:02d},{ms:03d}'
srt = os.path.splitext(out)[0] + '.srt'
with open(srt, 'w', encoding='utf-8') as f:
    for i, c in enumerate(tl['clips'], 1):
        f.write(f"{i}\n{ts(c['start'])} --> {ts(c['start'] + c['len'])}\n{texts[c['clip'] - 1]}\n\n")

# Audio: jeden Clip an seine Stelle legen
inputs, filt = [], []
for i, c in enumerate(tl['clips']):
    inputs += ['-i', os.path.join(HERE, 'audio', f"{c['clip']:02d}.mp3")]
    d = int(round(c['start'] * 1000))
    filt.append(f'[{i + 1}:a]adelay={d}|{d},aresample=48000[a{i}]')
n = len(tl['clips'])
filt.append(''.join(f'[a{i}]' for i in range(n)) + f'amix=inputs={n}:normalize=0:dropout_transition=0,'
            f'loudnorm=I=-16:TP=-1.5:LRA=11,apad[aout]')

cmd = ['ffmpeg', '-y', '-v', 'error', '-framerate', str(tl['fps']), '-i', os.path.join(frames, '%05d.jpg'), *inputs,
       '-i', srt,
       '-filter_complex', ';'.join(filt), '-map', '0:v', '-map', '[aout]', '-map', f'{n + 1}:s',
       '-c:v', 'libx264', '-preset', 'slow', '-crf', '20', '-pix_fmt', 'yuv420p', '-movflags', '+faststart',
       '-c:a', 'aac', '-b:a', '160k', '-c:s', 'mov_text', '-metadata:s:s:0', 'language=ger',
       '-t', f"{tl['total']:.3f}", out]
subprocess.run(cmd, check=True)
print(out, srt)
