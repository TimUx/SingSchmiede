/* SingSchmiede – gemeinsame Funktionen für Steuerpult und Anzeigen
 * (klassisches Script, damit alles auch per Doppelklick über file:// läuft) */
(function (global) {
  'use strict';

  const mod = (x, m) => ((x % m) + m) % m;
  const num = v => parseFloat(String(v).replace(',', '.'));
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  /* ---------- Akkorde ---------- */
  const BASE = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11, H: 11 };
  const MAJOR = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];
  const MINOR = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'G#', 'A', 'Bb', 'B'];

  // german = deutsche Schreibweise (H = B, B = Bb)
  function parseChord(name, german) {
    const m = /^([A-H])([#b]?)([^/]*)(?:\/([A-H])([#b]?))?$/.exec(String(name).trim());
    if (!m) return null;
    const idx = (l, acc) => {
      if (german && l === 'B') return 10;
      let i = BASE[l];
      if (acc === '#') i++; else if (acc === 'b') i--;
      return mod(i, 12);
    };
    return { root: idx(m[1], m[2]), quality: m[3], bass: m[4] ? idx(m[4], m[5]) : null };
  }

  function isChordName(s) {
    s = String(s).trim();
    if (/^N\.?C\.?$/i.test(s)) return true;
    const c = parseChord(s, true);
    return !!c && /^[majindusg0-9+#b()°øM-]*$/.test(c.quality);
  }

  function noteName(i, minor, german) {
    i = mod(i, 12);
    if (german && i === 11) return 'H';
    if (german && i === 10) return 'B';
    return (minor ? MINOR : MAJOR)[i];
  }

  function transposeChord(name, semi, german) {
    if (!semi) return name;
    const c = parseChord(name, german);
    if (!c) return name;
    const minor = /^m(?!aj)/.test(c.quality);
    return noteName(c.root + semi, minor, german) + c.quality +
      (c.bass != null ? '/' + noteName(c.bass + semi, false, german) : '');
  }

  // Töne eines Akkords: Intervalle (Halbtöne über dem Grundton)
  function chordTones(name, german) {
    const c = parseChord(name, german);
    if (!c) return null;
    let q = c.quality.replace(/[()]/g, '');
    const iv = [0];
    const dim = /dim|°/.test(q), half = /m7b5|ø/.test(q), aug = /aug|\+/.test(q);
    const minor = !dim && /^(m(?!aj)|min)/.test(q) || half;
    if (/sus2/.test(q)) iv.push(2); else if (/sus/.test(q)) iv.push(5); else iv.push(minor || dim ? 3 : 4);
    iv.push(dim || half ? 6 : aug ? 8 : 7);
    const q7 = q.replace(/add\d+/, '');   // add9 ist keine Septime
    if (/maj7|M7|j7|maj9|Δ/.test(q7)) iv.push(11);
    else if (/dim7|°7/.test(q7)) iv.push(9);
    else if (/7|9|11|13/.test(q7)) iv.push(10);
    else if (/6/.test(q7)) iv.push(9);
    if (/9|add9|add2/.test(q)) iv.push(14);
    return { root: c.root, bass: c.bass != null ? c.bass : c.root, iv };
  }

  // Klavier-Lage: rechte Hand um das eingestrichene C, linke Hand Basston (MIDI-Nummern)
  function chordVoicing(name, german) {
    const t = chordTones(name, german);
    if (!t) return null;
    let base = 60 + t.root;
    if (base > 65) base -= 12;          // Grundton zwischen F3 und F4 halten
    const notes = t.iv.map(i => base + (i >= 12 ? i - 12 : i)).sort((a, b) => a - b);
    let bass = 36 + t.bass;              // C2 …
    if (bass < 40) bass += 12;           // … nicht tiefer als E2
    return { bass, notes, fifth: bass + 7 > 55 ? bass - 5 : bass + 7 };
  }

  // Klaviatur C2 … A5 mit markierten Tasten: rechte Hand (Akkord) + Basston der linken Hand
  function pianoSVG(name, german, opts) {
    const v = chordVoicing(name, german);
    if (!v) return '';
    const lo = 36, hi = 81;              // C2 … A5
    const showBass = !opts || opts.bass !== false;
    const blackOf = n => [1, 3, 6, 8, 10].includes(mod(n, 12));
    const whites = [];
    for (let n = lo; n <= hi; n++) if (!blackOf(n)) whites.push(n);
    const W = 12, H = 52, BW = 8, BH = 32;
    const xOf = n => whites.indexOf(n) * W;
    const on = new Set(v.notes);
    let s = `<svg viewBox="-1 -1 ${whites.length * W + 2} ${H + 2}" class="piano-svg">`;
    for (const n of whites) {
      const cls = on.has(n) ? 'k w on' : showBass && n === v.bass ? 'k w bass' : 'k w';
      s += `<rect x="${xOf(n)}" y="0" width="${W}" height="${H}" rx="1.5" class="${cls}" data-n="${n}"/>`;
    }
    for (let n = lo; n <= hi; n++) {
      if (!blackOf(n)) continue;
      const x = xOf(n - 1) + W - BW / 2;
      const cls = on.has(n) ? 'k b on' : showBass && n === v.bass ? 'k b bass' : 'k b';
      s += `<rect x="${x}" y="0" width="${BW}" height="${BH}" rx="1" class="${cls}" data-n="${n}"/>`;
    }
    if (whites.includes(60)) s += `<circle cx="${xOf(60) + W / 2}" cy="${H - 6}" r="1.6" class="mid-c"/>`;
    return s + '</svg>';
  }

  // Griffbilder (internationale Namen, tiefe E-Saite links)
  const SHAPES = {
    C: 'x32010', Cm: 'x35543', C7: 'x32310', Cmaj7: 'x32000', Cadd9: 'x32033', Csus4: 'x33010',
    'C#': 'x46664', 'C#m': 'x46654',
    D: 'xx0232', Dm: 'xx0231', D7: 'xx0212', Dmaj7: 'xx0222', Dm7: 'xx0211', Dsus2: 'xx0230', Dsus4: 'xx0233',
    Eb: 'x68886',
    E: '022100', Em: '022000', E7: '020100', Em7: '022030', Emaj7: '021100', Esus4: '022200',
    F: '133211', Fm: '133111', F7: '131211', Fmaj7: 'xx3210',
    'F#': '244322', 'F#m': '244222', 'F#7': '242322',
    G: '320003', Gm: '355333', G7: '320001', Gmaj7: '320002', Gsus4: '330013',
    Ab: '466544', 'G#m': '466444',
    A: 'x02220', Am: 'x02210', A7: 'x02020', Am7: 'x02010', Amaj7: 'x02120', Asus2: 'x02200', Asus4: 'x02230',
    Bb: 'x13331', Bbm: 'x13321',
    B: 'x24442', Bm: 'x24432', B7: 'x21202', Bm7: 'x20202'
  };
  const SHAPE_IDX = {};
  for (const [n, f] of Object.entries(SHAPES)) {
    const c = parseChord(n, false);
    SHAPE_IDX[c.root + '|' + c.quality] = f;
  }

  function chordShape(name, german) {
    const c = parseChord(name, german);
    if (!c) return null;
    const q = c.quality.replace(/^min/, 'm').replace(/^M7/, 'maj7');
    return SHAPE_IDX[c.root + '|' + q] || null;
  }

  function chordSVG(shape) {
    const f = shape.split('').map(ch => (ch === 'x' ? -1 : parseInt(ch, 10)));
    const played = f.filter(v => v > 0);
    const max = played.length ? Math.max(...played) : 0;
    const min = played.length ? Math.min(...played) : 0;
    const base = max > 4 ? min : 1;
    const X = i => 16 + i * 14;
    const Y0 = 24, FH = 19;
    const yOf = fr => Y0 + (fr - base + 0.5) * FH;
    let s = '<svg viewBox="0 0 100 106" class="chord-svg">';
    if (base === 1) s += `<rect x="${X(0)}" y="${Y0 - 4}" width="${X(5) - X(0)}" height="4" class="nut"/>`;
    else s += `<text x="1" y="${Y0 + FH * 0.7}" class="basefret">${base}</text>`;
    for (let r = 0; r <= 4; r++) s += `<line x1="${X(0)}" x2="${X(5)}" y1="${Y0 + r * FH}" y2="${Y0 + r * FH}" class="fret"/>`;
    for (let i = 0; i < 6; i++) s += `<line x1="${X(i)}" x2="${X(i)}" y1="${Y0}" y2="${Y0 + 4 * FH}" class="string"/>`;
    const first = f.findIndex(v => v >= 0);
    let barre = 0;
    if (min > 0 && first >= 0 && first < 4 && f[first] === min && f[5] === min) {
      barre = min;
      s += `<rect x="${X(first) - 6}" y="${yOf(min) - 6}" width="${X(5) - X(first) + 12}" height="12" rx="6" class="barre"/>`;
    }
    f.forEach((v, i) => {
      if (v < 0) s += `<text x="${X(i)}" y="${Y0 - 9}" class="mute" text-anchor="middle">×</text>`;
      else if (v === 0) s += `<circle cx="${X(i)}" cy="${Y0 - 12}" r="4" class="open"/>`;
      else if (v !== barre) s += `<circle cx="${X(i)}" cy="${yOf(v)}" r="6" class="dot"/>`;
    });
    return s + '</svg>';
  }

  function chordDiagram(name, german) {
    const sh = chordShape(name, german);
    return sh ? chordSVG(sh) : '';
  }

  /* ---------- Song-Parser (ChordPro + Erweiterungen) ---------- */
  const SECTION_NAMES = { verse: 'Strophe', chorus: 'Refrain', bridge: 'Bridge', intro: 'Intro', outro: 'Outro', solo: 'Solo', part: '' };
  const cap = s => s.charAt(0).toUpperCase() + s.slice(1);

  function kindFromLabel(l) {
    l = String(l || '').toLowerCase();
    if (/refrain|chorus/.test(l)) return 'chorus';
    if (/strophe|verse|vers\b/.test(l)) return 'verse';
    if (/bridge/.test(l)) return 'bridge';
    if (/intro|vorspiel/.test(l)) return 'intro';
    if (/outro|schluss|ende|nachspiel/.test(l)) return 'outro';
    if (/solo/.test(l)) return 'solo';
    return 'part';
  }

  // Text vereinheitlichen: BOM weg, Umlaute als ein Zeichen (NFC) – sonst verrutschen
  // Akkordpositionen und das Mitlauf-Highlighting bei zerlegten Umlauten (u + ¨).
  function cleanText(src) {
    return String(src || '').replace(/^\uFEFF/, '').normalize('NFC');
  }

  // Datei-Inhalt (ArrayBuffer) als Text lesen: UTF-8, sonst Windows-1252 (ältere Windows-Editoren).
  function decodeText(buf) {
    const bytes = new Uint8Array(buf);
    if (bytes[0] === 0xFF && bytes[1] === 0xFE) return cleanText(new TextDecoder('utf-16le').decode(bytes));
    if (bytes[0] === 0xFE && bytes[1] === 0xFF) return cleanText(new TextDecoder('utf-16be').decode(bytes));
    try { return cleanText(new TextDecoder('utf-8', { fatal: true }).decode(bytes)); }
    catch (e) { return cleanText(new TextDecoder('windows-1252').decode(bytes)); }
  }

  function parseSong(src) {
    src = cleanText(src);
    const song = {
      title: 'Ohne Titel', artist: '', bpm: 100, bpb: 4, den: 4, time: '4/4', capo: 0, key: '', strum: '',
      german: /\[H/.test(src) || /\{\s*notation\s*:\s*(de|deutsch|german)/i.test(src),
      sections: [], lines: [], chordEvents: [], melody: [], totalBeats: 0, warnings: []
    };
    src = convertChordsOverLyrics(src);
    let defBeats = null, defBars = null, pickup = 1, strum = '', sec = null, verseNo = 0, inTab = false;
    const defaultBeats = () => (defBars ? defBars * song.bpb : defBeats || song.bpb * 2);

    const newSec = (kind, label, explicit) => {
      if (kind === 'verse') verseNo++;
      if (!label) label = kind === 'verse' ? 'Strophe ' + verseNo : (SECTION_NAMES[kind] ?? cap(kind));
      sec = { kind, label, explicit, lines: [] };
      song.sections.push(sec);
      return sec;
    };

    const addLine = (t, forced) => {
      let beats = forced || null;
      // @8 = 8 Schläge, @2T = 2 Takte
      const bm = /\s*@(\d+(?:[.,]\d+)?)\s*([tT])?\s*$/.exec(t);
      if (bm) { beats = num(bm[1]) * (bm[2] ? song.bpb : 1); t = t.slice(0, bm.index); }
      const chords = [];
      let text = '', last = 0, m;
      const re = /\[([^\]]*)\]/g;
      while ((m = re.exec(t))) {
        text += t.slice(last, m.index);
        // [G:6] = G für 6 Schläge, [G:1T] = G für 1 Takt
        const cm = /^(.*?)(?::\s*(\d+(?:[.,]\d+)?)\s*([tT])?)?$/.exec(m[1].trim());
        const name = cm[1].trim();
        if (name) chords.push({ pos: text.length, name, dur: cm[2] ? num(cm[2]) * (cm[3] ? song.bpb : 1) : null });
        last = re.lastIndex;
      }
      text += t.slice(last);
      const instrumental = text.trim() === '';
      if (instrumental) text = '';
      const durSum = chords.reduce((s, c) => s + (c.dur || 0), 0);
      if (!beats || beats <= 0) {
        beats = chords.length && chords.every(c => c.dur) ? durSum : defaultBeats();
      }
      if (durSum > beats) beats = durSum;
      // Text vor dem ersten Akkord = Auftakt (wird vor dem Zeilenbeginn gesungen)
      const pk = !instrumental && chords.length && chords[0].pos > 0 && text.slice(0, chords[0].pos).trim() ? pickup : 0;
      if (!sec) newSec(instrumental && !song.sections.length ? 'intro' : 'part', '', false);
      lastLine = { text: text.trim() ? text.replace(/\s+$/, '') : text, chords, beats, instrumental, strum, pickup: pk };
      sec.lines.push(lastLine);
    };
    let lastLine = null;

    for (const raw of src.replace(/\r/g, '').split('\n')) {
      const t = raw.trim();
      if (!t || t.startsWith('#')) continue;
      const dm = /^\{\s*([\w-]+)\s*(?::\s*(.*?))?\s*\}$/.exec(t);
      if (dm) {
        const name = dm[1].toLowerCase();
        let val = (dm[2] || '').trim();
        const lab = /label\s*=\s*"([^"]*)"/.exec(val);
        if (lab) val = lab[1];
        switch (name) {
          case 'title': case 't': song.title = val || song.title; break;
          case 'subtitle': case 'st': case 'artist': song.artist = val; break;
          case 'tempo': song.bpm = parseFloat(val) || song.bpm; break;
          case 'time': {
            const tm = /(\d+)\s*\/\s*(\d+)/.exec(val);
            if (tm) { song.time = tm[1] + '/' + tm[2]; song.bpb = Math.max(1, +tm[1]); song.den = +tm[2] || 4; }
            break;
          }
          case 'capo': song.capo = parseInt(val, 10) || 0; break;
          case 'key': song.key = val; break;
          case 'beats': defBeats = num(val) || null; defBars = null; break;
          case 'bars': defBars = num(val) || null; defBeats = null; break;
          case 'pickup': case 'auftakt': pickup = Math.max(0, num(val) || 0); break;
          case 'strum': strum = val.replace(/\s+/g, ''); if (!song.strum) song.strum = strum; break;
          case 'notation': break;
          case 'pause': case 'instrumental': addLine('', parseFloat(val) || song.bpb * 2); break;
          case 'comment': case 'c': case 'ci': case 'highlight':
            if (!sec || !sec.explicit) newSec(kindFromLabel(val), val, false);
            break;
          case 'chorus': {
            const lastC = [...song.sections].reverse().find(s => s.kind === 'chorus' && s.lines.length);
            if (lastC) {
              const s = newSec('chorus', val || lastC.label, false);
              s.repeat = true;  // Wiederholung – im Liedheft „wie oben“
              s.lines =lastC.lines.map(l => ({ ...l, chords: l.chords.map(c => ({ ...c })) }));
              sec = null;
            } else song.warnings.push('{chorus} ohne vorherigen Refrain');
            break;
          }
          default: {
            let mm;
            if ((mm = /^(?:start_of_|so)(\w+)$/.exec(name))) {
              const kind = { v: 'verse', c: 'chorus', b: 'bridge', t: 'tab', g: 'grid', p: 'part' }[mm[1]] || mm[1];
              if (kind === 'tab' || kind === 'grid') { inTab = true; break; }
              newSec(kind === 'part' ? kindFromLabel(val) : kind, val, true);
            } else if (/^(?:end_of_|eo)\w+$/.test(name)) {
              if (inTab) inTab = false; else sec = null;
            }
          }
        }
        continue;
      }
      if (inTab) continue;
      // Melodie zur vorigen Textzeile:  > fis'4. g'8 a'2
      if (t.startsWith('>')) {
        if (lastLine) lastLine.melodyRaw = (lastLine.melodyRaw ? lastLine.melodyRaw + ' ' : '') + t.slice(1).trim();
        else song.warnings.push('Melodiezeile ohne Textzeile davor');
        continue;
      }
      const hm = /^\[([^\]]+)\]$/.exec(t);
      if (hm && !isChordName(hm[1])) { newSec(kindFromLabel(hm[1]), hm[1].trim(), false); continue; }
      addLine(t);
    }

    // Zeiten berechnen
    // l.start  = ab hier wird die Zeile angezeigt/gesungen (inkl. Auftakt)
    // l.mstart = Schlag 1 der Zeile (erster Akkord)
    let beat = 0, prev = null;
    song.sections = song.sections.filter(s => s.lines.length);
    song.sections.forEach((s, si) => {
      s.firstLine = song.lines.length;
      for (const l of s.lines) {
        l.section = si;
        let p = l.pickup || 0;
        if (p && prev) p = Math.max(0, Math.min(p, beat - prev.start - 0.5));
        if (p && !prev) { l.start = beat; beat += p; } else l.start = beat - p;
        l.mstart = beat;
        l.pickup = p;
        assignChordBeats(l);
        for (const c of l.chords) song.chordEvents.push({ beat: l.mstart + c.beat, name: c.name, line: song.lines.length });
        song.lines.push(l);
        beat = l.mstart + l.beats;
        prev = l;
      }
      s.start = song.lines[s.firstLine].start;
      s.end = beat;
      s.lineCount = s.lines.length;
      delete s.lines;
    });
    song.lines.forEach((l, i) => {
      const next = song.lines[i + 1];
      computeAnchors(l, song.bpb, (next ? next.start : l.mstart + l.beats) - l.start);
      // Melodie: beginnt mit der Zeile (inkl. Auftakt), Töne dürfen in die nächste Zeile hineinklingen
      if (l.melodyRaw) {
        const r = parseMelody(l.melodyRaw, song.den);
        r.errors.forEach(e => song.warnings.push(`Zeile ${i + 1}: ${e}`));
        let b = l.start;
        l.melody = [];
        for (const n of r.notes) {
          if (n.n != null) { const o = { b, d: n.d, n: n.n, line: i, i: song.melody.length }; l.melody.push(o); song.melody.push(o); }
          else l.melody.push({ b, d: n.d, rest: true, line: i });
          b += n.d;
        }
        const span = (next ? next.start : l.mstart + l.beats) - l.start, len = b - l.start;
        if (next && Math.abs(len - span) > 1e-6 && !(len > span && l.melody.length && l.melody[l.melody.length - 1].b < l.start + span))
          song.warnings.push(`Zeile ${i + 1}: Melodie dauert ${+len.toFixed(2)} Schläge, die Zeile ${+span.toFixed(2)}`);
      }
    });
    song.totalBeats = beat;
    return song;
  }

  /* ---------- Melodie-Notation (deutsche Notennamen, Notenwerte wie LilyPond) ----------
   * c d e f g a h · cis fis gis … (Kreuz) · es as b des ges … (Be) · c' = eingestrichenes C (C4),
   * c'' = C5, c = C3, C = C2 · Dauer: 1 2 4 8 16, Punkt = punktiert, gilt weiter bis zur nächsten Angabe
   * r = Pause · ~ = Haltebogen · | = Taktstrich (nur zur Übersicht)                                     */
  const LETTER = { c: 0, d: 2, e: 4, f: 5, g: 7, a: 9, h: 11, b: 10 };
  function parseNote(tok) {
    const m = /^([a-hA-H])((?:is)+|(?:es)+|s|#+)?([',]*)(\d+\.{0,2})?$/.exec(tok);
    if (!m) return null;
    const low = m[1].toLowerCase();
    let pc = LETTER[low];
    const acc = m[2] || '';
    if (acc.startsWith('is')) pc += acc.length / 2;
    else if (acc.startsWith('#')) pc += acc.length;
    else if (acc === 's' && (low === 'a' || low === 'e')) pc -= 1;
    else if (acc.startsWith('es')) pc -= acc.length / 2;
    else if (acc) return null;
    let midi = (m[1] === low ? 48 : 36) + pc;
    for (const ch of m[3]) midi += ch === "'" ? 12 : -12;
    return { n: midi, dur: m[4] || null };
  }
  function durBeats(v, den) {
    const mm = /^(\d+)(\.{0,2})$/.exec(v);
    if (!mm) return null;
    let d = (den || 4) / +mm[1];
    if (mm[2] === '.') d *= 1.5; else if (mm[2] === '..') d *= 1.75;
    return d;
  }
  function parseMelody(str, den) {
    const notes = [], errors = [];
    let cur = '4', tie = false;
    for (const tok of String(str).split(/\s+/)) {
      if (!tok || tok === '|' || tok === '||') continue;
      if (tok === '~') { tie = true; continue; }
      let t = tok, tieAfter = false;
      if (t.endsWith('~')) { tieAfter = true; t = t.slice(0, -1); }
      let n = null, dur = null;
      const rm = /^r(\d+\.{0,2})?$/.exec(t);
      if (rm) dur = rm[1] || null;
      else {
        const p = parseNote(t);
        if (!p) { errors.push(`unbekannte Note „${tok}“`); continue; }
        n = p.n; dur = p.dur;
      }
      if (dur) cur = dur;
      const d = durBeats(cur, den);
      const prev = notes[notes.length - 1];
      if (tie && prev && prev.n === n) prev.d += d;
      else notes.push({ n, d });
      tie = tieAfter;
    }
    return { notes, errors };
  }

  /* ---------- Notenzeile (Violinschlüssel) für Klaviermonitor und Klavierheft ---------- */
  const SHARP_ORDER = [3, 0, 4, 1, 5, 2, 6];   // f c g d a e h (Buchstaben-Index c=0 … h=6)
  const FLAT_ORDER = [6, 2, 5, 1, 4, 0, 3];    // h e a d g c f
  const MAJ_ACC = { 0: 0, 7: 1, 2: 2, 9: 3, 4: 4, 11: 5, 6: 6, 5: -1, 10: -2, 3: -3, 8: -4, 1: -5 };
  function keyAccidentals(key, german) {
    const c = key ? parseChord(key, german) : null;
    if (!c) return 0;
    const minor = /^m(?!aj)/.test(c.quality);
    return MAJ_ACC[mod(c.root + (minor ? 3 : 0), 12)];
  }
  // Tonhöhe → Notenlinien-Schritt + Vorzeichen, passend zur Tonart geschrieben
  function spell(midi, acc) {
    const pc = mod(midi, 12), oct = Math.floor(midi / 12) - 1;
    const NAT = [0, 2, 4, 5, 7, 9, 11];
    let letter = NAT.indexOf(pc), alt = 0;
    if (letter < 0) {
      if (acc < 0) { letter = NAT.indexOf(pc + 1); alt = -1; } else { letter = NAT.indexOf(pc - 1); alt = 1; }
    }
    let o = oct;
    if (letter < 0) { letter = 0; alt = 0; }
    return { step: letter + 7 * o, letter, alt };
  }
  function staffSVG(line, song, opts) {
    const mel = line.melody || [];
    if (!mel.length) return '';
    const o = opts || {};
    const den = song.den || 4, bpb = song.bpb;
    const acc = keyAccidentals(song.key, song.german);
    const keyAlt = [0, 0, 0, 0, 0, 0, 0];
    (acc > 0 ? SHARP_ORDER : FLAT_ORDER).slice(0, Math.abs(acc)).forEach(l => { keyAlt[l] = acc > 0 ? 1 : -1; });
    const U = o.unit || (mel.some(n => !n.rest && n.d * 4 / den < 0.99) ? 34 : 26), LS = 8;                       // Breite pro Schlag, Linienabstand
    const top = 22, yOf = st => top + 4 * LS - (st - 30) * (LS / 2);   // e' (Schritt 30) = unterste Linie
    const start = mel[0].b;
    const endB = Math.max(...mel.map(n => n.b + n.d));
    const CL = 20, keyW = CL + 10 + Math.abs(acc) * 7;   // Schlüssel + Vorzeichen
    const W = keyW + (endB - start) * U + 8, H = top + 4 * LS + 26;
    const X = b => keyW + (b - start) * U + 7;
    let s = `<svg viewBox="0 0 ${W.toFixed(1)} ${H}" class="staff-svg" preserveAspectRatio="xMinYMid meet">`;
    for (let i = 0; i < 5; i++) s += `<line x1="0" x2="${W.toFixed(1)}" y1="${top + i * LS}" y2="${top + i * LS}" class="sl"/>`;
    s += `<text x="1" y="${yOf(30) + 7}" class="clef">𝄞</text>`;
    // Vorzeichen
    const sharpSteps = [38, 35, 39, 36, 33, 37, 34], flatSteps = [34, 37, 33, 36, 32, 35, 31];
    for (let i = 0; i < Math.abs(acc); i++) {
      const y = yOf((acc > 0 ? sharpSteps : flatSteps)[i]);
      s += `<text x="${CL + 4 + i * 7}" y="${y + 4}" class="acc">${acc > 0 ? '♯' : '♭'}</text>`;
    }
    // Taktstriche
    const m0 = line.mstart;
    for (let b = Math.ceil((start - m0) / bpb) * bpb + m0; b < endB - EPS0; b += bpb) {
      if (b <= start + EPS0) continue;
      const x = X(b) - 5;
      s += `<line x1="${x.toFixed(1)}" x2="${x.toFixed(1)}" y1="${top}" y2="${top + 4 * LS}" class="bar"/>`;
    }
    for (const n of mel) {
      const x = X(n.b), q = n.d * 4 / den;                 // Länge in Vierteln
      if (n.rest) {
        const w = q >= 2 ? 7 : 4, h = q >= 4 ? 3 : q >= 2 ? 3 : 9, y = q >= 4 ? top + LS : q >= 2 ? top + 2 * LS - 3 : top + LS * 1.5;
        s += `<rect x="${x - 2}" y="${y}" width="${w}" height="${h}" class="rest"/>`;
        continue;
      }
      const sp = spell(n.n, acc);
      const y = yOf(sp.step);
      let g = `<g class="mn" data-i="${n.i}">`;
      // Hilfslinien
      for (let st = 28; st >= sp.step; st -= 2) g += `<line x1="${x - 7}" x2="${x + 7}" y1="${yOf(st)}" y2="${yOf(st)}" class="sl"/>`;
      for (let st = 40; st <= sp.step; st += 2) g += `<line x1="${x - 7}" x2="${x + 7}" y1="${yOf(st)}" y2="${yOf(st)}" class="sl"/>`;
      // Vorzeichen, wenn von der Tonart abweichend
      if (sp.alt !== keyAlt[sp.letter]) g += `<text x="${x - 13}" y="${y + 4}" class="acc">${sp.alt > 0 ? '♯' : sp.alt < 0 ? '♭' : '♮'}</text>`;
      const hollow = q >= 2 - EPS0;
      g += `<ellipse cx="${x}" cy="${y}" rx="4.6" ry="3.4" transform="rotate(-20 ${x} ${y})" class="nh${hollow ? ' hollow' : ''}"/>`;
      if (q < 4 - EPS0) {
        const up = sp.step < 34;
        const sx = up ? x + 4.2 : x - 4.2, sy2 = up ? y - 24 : y + 24;
        g += `<line x1="${sx}" x2="${sx}" y1="${y}" y2="${sy2}" class="stem"/>`;
        const flags = q < 0.5 - EPS0 ? 2 : q < 1 - EPS0 ? 1 : 0;
        for (let f = 0; f < flags; f++) {
          const fy = sy2 + (up ? f * 6 : -f * 6);
          g += `<path d="M${sx} ${fy} q 7 ${up ? 5 : -5} 6 ${up ? 13 : -13}" class="flag"/>`;
        }
      }
      if ([0.75, 1.5, 3, 6].some(v => Math.abs(q - v) < EPS0)) g += `<circle cx="${x + 8}" cy="${y - (sp.step % 2 === 0 ? 2 : 0)}" r="1.5" class="dot"/>`;
      s += g + '</g>';
    }
    return s + '</svg>';
  }
  const EPS0 = 1e-6;

  // Akkorde ohne Längenangabe teilen sich die restlichen Schläge der Zeile gleichmäßig
  function assignChordBeats(l) {
    const n = l.chords.length;
    if (!n) return;
    const fixed = l.chords.filter(c => c.dur != null);
    if (!fixed.length) {
      l.chords.forEach((c, i) => { c.beat = Math.floor(i * l.beats / n); });
      return;
    }
    const free = n - fixed.length;
    const each = free ? Math.max(0, l.beats - fixed.reduce((s, c) => s + c.dur, 0)) / free : 0;
    let acc = 0;
    l.chords.forEach(c => { c.beat = acc; acc += c.dur != null ? c.dur : each; });
  }

  // Stützpunkte für die Markierung: Silbe unter einem Akkord wird genau beim Akkordwechsel erreicht
  function computeAnchors(l, bpb, span) {
    if (l.instrumental) { l.anchors = null; return; }
    const len = l.text.length, p = l.pickup || 0;
    const a = [[0, 0]];
    for (const c of l.chords) {
      const last = a[a.length - 1], cb = p + c.beat;
      if (c.pos > last[0] && c.pos < len && cb > last[1]) a.push([c.pos, cb]);
    }
    const last = a[a.length - 1];
    let end = Math.min(Math.max(last[1] + 1, p + l.beats - bpb / 2), span);
    if (end <= last[1]) end = last[1] + 0.25;
    a.push([len, end]);
    l.anchors = a;
  }

  /* ---------- „Akkorde über dem Text“ (Format vieler Akkord-Webseiten) → ChordPro ---------- */
  function isChordLine(l) {
    if (!l.trim() || /[[\]{}]/.test(l)) return false;
    const toks = l.trim().split(/\s+/).filter(t => !/^[|/:%-]+$/.test(t) && !/^\(?x\s?\d+\)?$/i.test(t));
    return toks.length > 0 && toks.every(isChordName);
  }
  function convertChordsOverLyrics(src) {
    const lines = cleanText(src).replace(/\r/g, '').replace(/\[\/?ch\]/g, '').replace(/\[\/?tab\]/g, '')
      .split('\n').map(l => l.replace(/\t/g, '    '));
    if (!lines.some(isChordLine)) return lines.join('\n');
    const out = [];
    for (let i = 0; i < lines.length; i++) {
      const l = lines[i];
      if (!isChordLine(l)) { out.push(l); continue; }
      const chords = [];
      const re = /\S+/g;
      let m;
      while ((m = re.exec(l))) if (isChordName(m[0])) chords.push([m.index, m[0]]);
      const nx = lines[i + 1];
      if (nx !== undefined && nx.trim() && !isChordLine(nx) && !/^\s*[[{#]/.test(nx)) {
        let t = nx;
        for (let k = chords.length - 1; k >= 0; k--) {
          const [c, name] = chords[k];
          if (c > t.length) t = t.padEnd(c);
          t = t.slice(0, c) + '[' + name + ']' + t.slice(c);
        }
        out.push(t);
        i++;
      } else {
        out.push(chords.map(c => '[' + c[1] + ']').join(' '));
      }
    }
    return out.join('\n');
  }

  function charPosAt(l, off) {
    const a = l.anchors;
    if (!a || !a.length) return 0;
    if (off <= a[0][1]) return a[0][0];
    for (let i = 1; i < a.length; i++) {
      const [p1, b1] = a[i];
      if (off <= b1) {
        const [p0, b0] = a[i - 1];
        return p0 + (p1 - p0) * (off - b0) / (b1 - b0);
      }
    }
    return a[a.length - 1][0];
  }

  function transposeSong(base, semi) {
    const s = JSON.parse(JSON.stringify(base));
    s.transpose = semi || 0;
    if (!semi) return s;
    const tr = n => transposeChord(n, semi, s.german);
    s.lines.forEach(l => l.chords.forEach(c => { c.name = tr(c.name); }));
    s.chordEvents.forEach(e => { e.name = tr(e.name); });
    if (s.key) s.key = tr(s.key);
    // Melodie mitnehmen – in die nähere Richtung, damit sie singbar bleibt
    const shift = semi > 6 ? semi - 12 : semi < -6 ? semi + 12 : semi;
    s.melody = [];
    s.lines.forEach(l => (l.melody || []).forEach(n => { if (!n.rest) { n.n += shift; s.melody.push(n); } }));
    return s;
  }

  // Klingende Tonhöhe für Klavier/Begleitung: Gitarren-Kapo herausrechnen
  function concertSong(song) {
    if (!song || !song.capo) return song;
    const s = transposeSong(song, song.capo);
    s.transpose = song.transpose || 0;
    s.capoShift = song.capo;
    s.capo = 0;
    return s;
  }

  /* ---------- Zeit / Position ---------- */
  function beatNow(st) {
    return st.playing ? st.anchorBeat + (Date.now() - st.anchorTime) * st.bpm / 60000 : st.anchorBeat;
  }
  function lastAtOrBefore(arr, b, key) {
    let lo = 0, hi = arr.length - 1, r = -1;
    while (lo <= hi) {
      const m = (lo + hi) >> 1;
      if (arr[m][key] <= b + 1e-6) { r = m; lo = m + 1; } else hi = m - 1;
    }
    return r;
  }
  const lineIndexAt = (song, b) => (b >= song.totalBeats - 1e-6 ? song.lines.length : lastAtOrBefore(song.lines, b, 'start'));
  const sectionIndexAt = (song, b) => (b >= song.totalBeats - 1e-6 ? song.sections.length : lastAtOrBefore(song.sections, b, 'start'));
  const chordIndexAt = (song, b) => lastAtOrBefore(song.chordEvents, b, 'beat');

  function fmtTime(sec) {
    sec = Math.max(0, Math.round(sec));
    return Math.floor(sec / 60) + ':' + String(sec % 60).padStart(2, '0');
  }
  function songTitle(src) {
    const m = /\{\s*(?:title|t)\s*:\s*([^}]*)\}/i.exec(src || '');
    return (m && m[1].trim()) || 'Ohne Titel';
  }
  function songArtist(src) {
    const m = /\{\s*(?:artist|subtitle|st)\s*:\s*([^}]*)\}/i.exec(src || '');
    return (m && m[1].trim()) || '';
  }

  // Wie viele Adventskerzen brennen an diesem Tag? (dateStr: JJJJ-MM-TT oder leer = heute)
  function adventCandles(dateStr) {
    let d = new Date();
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr || '');
    if (m) d = new Date(+m[1], +m[2] - 1, +m[3]);
    if (d.getMonth() === 0 && d.getDate() <= 6) return 4;          // bis Heilige Drei Könige
    const day = new Date(d.getFullYear(), d.getMonth(), d.getDate(), 23);
    const xmasEve = new Date(d.getFullYear(), 11, 24);
    const fourth = new Date(d.getFullYear(), 11, 24 - xmasEve.getDay());  // Sonntag am/vor dem 24.12.
    let n = 0;
    for (let k = 0; k < 4; k++) {
      const a = new Date(fourth);
      a.setDate(fourth.getDate() - 7 * (3 - k));
      if (day >= a) n = k + 1;
    }
    return n;
  }

  const EXAMPLE_SONG = `{title: Am Lagerfeuer}
{artist: Beispielsong}
{tempo: 92}
{time: 4/4}
{key: G}
{strum: D-DU-UDU}
{beats: 8}

{start_of_part: Intro}
[G] [D] [Em] [C] @4T
{end_of_part}

{start_of_verse}
[G]Die Sonne sinkt, der [D]Himmel glüht,
[Em]wir rücken eng zu[C]sammen,
[G]ein Funke springt, ein [D]Lied erblüht
und [C]steigt mit in die [D]Flammen.
{end_of_verse}

{start_of_chorus}
[C]Sing mit, sing [G]laut,
[D]bis der Morgen [Em]graut,
[C]jede Stimme [G]zählt heut [D]Nacht,
[C]das Feuer hält uns [D]wach.
{end_of_chorus}

{start_of_verse}
[G]Die Gitarre klingt nach [D]Holz und Rauch,
[Em]die Sterne hören [C]zu,
[G]und wer nicht singt, der [D]summt es auch,
[C]ganz leise, so wie [D]du.
{end_of_verse}

{chorus}

{start_of_part: Zwischenspiel}
{strum: D-D-D-D-}
[Em] [C] [G] [D] @16
{end_of_part}

{start_of_bridge}
{strum: D-DU-UDU}
[Em:6]Und wenn die Glut ver[C:2]geht,
[G:4]bleibt, was wir ge[D:4]sungen haben.
{end_of_bridge}

{chorus}

{start_of_part: Schluss}
[C] [D] [G] @12
{end_of_part}
`;

  const TEMPLATE_SONG = `{title: Neuer Song}
{artist: }
{tempo: 100}
{time: 4/4}
{strum: D-DU-UDU}
{beats: 8}

{start_of_verse}
[G]Erste Zeile mit [D]Akkorden
[Em]zweite Zeile [C]hier
{end_of_verse}

{start_of_chorus}
[C]Refrain-[G]Zeile
[D]noch eine Zeile @4
{end_of_chorus}
`;

  global.BT = {
    cleanText, decodeText,
    mod, esc, parseChord, isChordName, transposeChord, chordShape, chordSVG, chordDiagram,
    chordTones, chordVoicing, pianoSVG, concertSong, parseMelody, staffSVG,
    parseSong, charPosAt, transposeSong, beatNow, lineIndexAt, sectionIndexAt, chordIndexAt,
    fmtTime, songTitle, songArtist, adventCandles, convertChordsOverLyrics, EXAMPLE_SONG, TEMPLATE_SONG
  };
})(window);
