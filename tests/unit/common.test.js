/* Tests für js/common.js – nur Node-Bordmittel: node --test tests/unit/*.test.js */
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.join(__dirname, '..', '..');
global.window = {};   // common.js ist ein klassisches Browser-Script und hängt BT an window
require(path.join(ROOT, 'js', 'common.js'));
const BT = global.window.BT;

const count = (s, re) => (s.match(re) || []).length;
const notes = str => BT.parseMelody(str, 4);

/* ---------- Mitgelieferte Lieder ---------- */
const SONG_DIR = path.join(ROOT, 'lieder');
const files = fs.readdirSync(SONG_DIR).filter(f => f.endsWith('.cho')).sort();

test('lieder/ enthält Lieder', () => assert.ok(files.length > 0));

for (const file of files) {
  test(`Lied ${file} wird fehlerfrei gelesen`, () => {
    const src = BT.decodeText(fs.readFileSync(path.join(SONG_DIR, file)));
    const song = BT.parseSong(src);
    assert.deepEqual(song.warnings, []);
    assert.notEqual(song.title, 'Ohne Titel');
    assert.ok(song.bpm >= 30 && song.bpm <= 300, `Tempo ${song.bpm}`);
    assert.ok(song.sections.length > 0 && song.lines.length > 0 && song.chordEvents.length > 0);
    assert.ok(song.melody.length > 0, 'keine Melodie');
    assert.ok(Number.isFinite(song.totalBeats) && song.totalBeats > 0);
    let prev = -1;
    for (const l of song.lines) {
      assert.ok(l.start > prev, `Zeile „${l.text}“ beginnt nicht nach der vorigen`);
      prev = l.start;
      assert.doesNotMatch(l.text, /[[\]{}]/, 'Steuerzeichen im Liedtext');
      if (l.melody) assert.doesNotMatch(BT.staffSVG(l, song), /NaN|undefined/);
    }
    for (const { name } of song.chordEvents) {
      assert.ok(BT.chordDiagram(name, song.german), `kein Griffbild für ${name}`);
      assert.ok(BT.pianoSVG(name, song.german), `kein Tastenbild für ${name}`);
    }
  });
}

/* ---------- Maskierung ---------- */
test('esc maskiert HTML', () => {
  assert.equal(BT.esc('<img src="x" onerror="a&b">'), '&lt;img src=&quot;x&quot; onerror=&quot;a&amp;b&quot;&gt;');
  assert.equal(BT.esc('&lt;'), '&amp;lt;');
  assert.equal(BT.esc(42), '42');
});

/* ---------- Parser ---------- */
test('parseSong liest Kopfdaten, Abschnitte und Akkorddauern', () => {
  const s = BT.parseSong('{title: Test}\n{artist: Wer}\n{tempo: 90}\n{time: 3/4}\n{capo: 2}\n{key: G}\n' +
    '{start_of_verse}\n[G:3]Hallo [D:3]Welt\n{end_of_verse}\n{start_of_chorus}\n[C]La la @6\n{end_of_chorus}\n{chorus}');
  assert.deepEqual([s.title, s.artist, s.bpm, s.time, s.bpb, s.capo, s.key], ['Test', 'Wer', 90, '3/4', 3, 2, 'G']);
  assert.deepEqual(s.sections.map(x => x.kind), ['verse', 'chorus', 'chorus']);
  assert.deepEqual(s.lines.map(l => l.text), ['Hallo Welt', 'La la', 'La la']);
  assert.deepEqual(s.chordEvents.map(c => [c.beat, c.name]), [[0, 'G'], [3, 'D'], [6, 'C'], [12, 'C']]);
  assert.equal(s.totalBeats, 18);
  assert.deepEqual(s.warnings, []);
});

test('parseSong meldet unbekannte Noten und falsche Melodielängen', () => {
  assert.match(BT.parseSong("[C:4]La\n>c'4 x9 c'2.").warnings.join(), /unbekannte Note „x9“/);
  assert.match(BT.parseSong("[C:4]La\n>c'4\n[C:4]La").warnings.join(), /Melodie dauert 1 Schläge, die Zeile 4/);
});

test('Akkorde über dem Text werden umgewandelt', () => {
  assert.equal(BT.convertChordsOverLyrics('C     G\nHallo Welt'), '[C]Hallo [G]Welt');
});

test('decodeText liest UTF-8 mit BOM, Windows-1252 und zerlegte Umlaute', () => {
  assert.equal(BT.decodeText(Buffer.from('\uFEFFSüß')), 'Süß');
  assert.equal(BT.decodeText(Buffer.from('Süß', 'latin1')), 'Süß');
  assert.equal(BT.decodeText(Buffer.from('Su\u0308ß')), 'Süß');
});

/* ---------- Akkorde, Griff- und Tastenbilder ---------- */
test('Griffe stimmen, auch in deutscher Schreibweise', () => {
  assert.equal(BT.chordShape('C'), 'x32010');
  assert.equal(BT.chordShape('Em'), '022000');
  assert.equal(BT.chordShape('H', true), 'x24442');
  assert.equal(BT.chordShape('B', true), 'x13331');   // deutsches B = Bb
  assert.equal(BT.chordShape('B', false), 'x24442');
  assert.equal(BT.chordShape('Quatsch'), null);
  assert.equal(BT.chordDiagram('Quatsch'), '');
});

test('Griffbild zeigt Punkte, Leersaiten, gedämpfte Saiten und Barré', () => {
  const c = BT.chordDiagram('C');
  assert.deepEqual([count(c, /class="dot"/g), count(c, /class="open"/g), count(c, /class="mute"/g), count(c, /class="barre"/g)], [3, 2, 1, 0]);
  const f = BT.chordDiagram('F');
  assert.deepEqual([count(f, /class="dot"/g), count(f, /class="barre"/g)], [3, 1]);
  assert.match(BT.chordDiagram('Eb'), /class="basefret">6</);
});

test('Transponieren', () => {
  assert.equal(BT.transposeChord('G', 2), 'A');
  assert.equal(BT.transposeChord('Am7', 3), 'Cm7');
  assert.equal(BT.transposeChord('C/G', 2), 'D/A');
  assert.equal(BT.transposeChord('A', 2, true), 'H');
  assert.equal(BT.transposeChord('A', 1, true), 'B');
});

test('Tastenbild markiert Akkordtöne und Basston', () => {
  const keys = (svg, cls) => [...svg.matchAll(/class="k [wb] (\w+)" data-n="(\d+)"/g)].filter(m => m[1] === cls).map(m => +m[2]).sort((a, b) => a - b);
  const c = BT.pianoSVG('C');
  assert.deepEqual(keys(c, 'on'), [60, 64, 67]);
  assert.deepEqual(keys(c, 'bass'), [48]);
  assert.deepEqual(keys(BT.pianoSVG('Dm'), 'on'), [62, 65, 69]);
  assert.equal(BT.pianoSVG('Quatsch'), '');
});

/* ---------- Noten ---------- */
test('Melodie: Tonhöhen in deutscher Schreibweise', () => {
  const r = notes("c' a' h' b' fis' es' as' c'' c C");
  assert.deepEqual(r.errors, []);
  assert.deepEqual(r.notes.map(n => n.n), [60, 69, 71, 70, 66, 63, 68, 72, 48, 36]);
});

test('Melodie: Notenwerte, Punktierung, Pausen und Haltebogen', () => {
  const r = notes("c'4. d'8 e' | r2 f'2 ~ f'4");
  assert.deepEqual(r.errors, []);
  assert.deepEqual(r.notes, [{ n: 60, d: 1.5 }, { n: 62, d: 0.5 }, { n: 64, d: 0.5 }, { n: null, d: 2 }, { n: 65, d: 3 }]);
  assert.deepEqual(notes("c'4 quak").errors, ['unbekannte Note „quak“']);
});

test('Notenzeile: Vorzeichen, Notenköpfe und Pausen', () => {
  const s = BT.parseSong("{key: D}\n[D:4]La la\n>d'4 fis'4 g'4 r4");
  const svg = BT.staffSVG(s.lines[0], s);
  assert.equal(count(svg, /class="acc">♯</g), 2);   // D-Dur: fis, cis – fis' bekommt kein eigenes Kreuz
  assert.equal(count(svg, /class="mn"/g), 3);
  assert.equal(count(svg, /class="rest"/g), 1);
  assert.doesNotMatch(svg, /NaN|undefined/);
});
