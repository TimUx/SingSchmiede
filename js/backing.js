/* SingSchmiede – Instrumental-Begleitung und Arrangement
 *
 * Spielt ein Lied im Takt der Steuerung. Stile:
 *   chords   – Klavierbegleitung: Bass auf der 1 (4/4: Quinte auf der 3), Akkorde im Anschlagmuster
 *   melody   – Klavier mit Melodie: wie oben, dazu die Melodie in der rechten Hand
 *   festive  – Festlich: Melodie (Flöte + Glockenspiel), Streicher, Bass, leises Klavier,
 *              bei flotten Liedern Schellen
 * Ausgabe über eingebaute Klänge (WebAudio, mit Hall) oder einen MIDI-Ausgang
 * (General MIDI, jede Stimme auf eigenem Kanal).
 *
 * const bk = BT.createBacking(() => audioContext)
 * bk.setSong(song)  bk.sync(state)  bk.tick(state)  bk.stop()
 * bk.setStyle('chords'|'melody'|'festive')  bk.setSound('piano'|'epiano'|'organ')
 * bk.setVolume(0…1)  bk.setOutput(null | MIDIOutput)
 */
(function (global) {
  'use strict';
  const BT = global.BT;
  const EPS = 1e-6;

  /* ---------- Noten aus dem Lied ---------- */
  function buildEvents(song, style) {
    const ev = [];
    const E = song.chordEvents || [];
    const bpb = song.bpb;
    const festive = style === 'festive', withMel = style !== 'chords' && song.melody && song.melody.length;
    const add = (part, beat, notes, vel, len) => ev.push({ part, beat, notes, vel, len });
    const voice = {};
    const vo = name => (name in voice ? voice[name] : (voice[name] = /^N\.?C/i.test(name) ? null : BT.chordVoicing(name, song.german)));

    // Melodie über die Akkorde legen: liegt sie zu tief, eine Oktave höher
    let melShift = 0;
    if (withMel) {
      const lo = Math.min(...song.melody.map(n => n.n));
      if (lo < (festive ? 62 : 64)) melShift = 12;
    }

    let ei = -1;
    const chordAt = b => {
      while (ei + 1 < E.length && E[ei + 1].beat <= b + EPS) ei++;
      return ei >= 0 ? E[ei].name : null;
    };
    let lastName = null;
    const compVel = festive ? 0.42 : withMel ? 0.5 : 1;
    for (const l of song.lines) {
      const pat = (l.strum || song.strum || 'D-'.repeat(bpb)).replace(/\s+/g, '');
      const slot = bpb / pat.length;
      const n = Math.round(l.beats / slot);
      for (let k = 0; k < n; k++) {
        const t = k * slot, b = l.mstart + t;
        const name = chordAt(b);
        const v = name && vo(name);
        if (!v) { lastName = name; continue; }
        const inBar = BT.mod(t, bpb);
        const c = pat[Math.round(inBar / slot) % pat.length];
        const changed = name !== lastName;
        lastName = name;
        const one = inBar < EPS;
        // Bass
        if (one || changed) add('bass', b, [v.bass], 0.95);
        else if (bpb === 4 && Math.abs(inBar - 2) < EPS) add('bass', b, [v.fifth], 0.75);
        // Streicherfläche: bei Akkordwechsel und zu jedem Taktanfang
        if (festive && (one || changed)) add('pad', b, v.notes, 0.55);
        // Klavier-Begleitung
        const hit = /[DdXx]/.test(c), up = /[Uu]/.test(c);
        if (hit || up || changed) {
          let vel = up && !hit ? 0.5 : one ? 0.8 : 0.68;
          if (bpb === 3 && one) vel = 0.5;          // Walzer: Bass auf 1, Akkorde auf 2 und 3
          add('piano', b, up && !hit ? v.notes.slice(1) : v.notes, vel * compVel);
        }
      }
    }
    // Melodie
    if (withMel) {
      for (const m of song.melody) {
        add(festive ? 'mel' : 'piano', m.b, [m.n + melShift], festive ? 0.8 : 0.95, m.d);
        if (festive && m.d >= 0.75) add('glock', m.b, [m.n + melShift + 12], 0.32, Math.min(m.d, 1));
      }
    }
    // Schellen bei flotten Liedern im geraden Takt
    if (festive && song.bpm >= 100 && bpb % 2 === 0) {
      const first = E.length ? E[0].beat : 0;
      for (let b = Math.ceil(first); b < song.totalBeats - EPS; b++) {
        const inBar = BT.mod(b, bpb);
        add('bells', b, [83], inBar % 2 === 1 ? 0.75 : 0.35, 0.5);
      }
    }
    // Schlussakkord
    const lastEv = E[E.length - 1];
    if (lastEv) {
      const v = vo(lastEv.name);
      if (v) {
        add('bass', song.totalBeats, [v.bass], 0.9, bpb);
        add(festive ? 'pad' : 'piano', song.totalBeats, v.notes, 0.7, bpb * (festive ? 1.5 : 1));
      }
    }
    ev.sort((a, b) => a.beat - b.beat);
    // Längen: bis zum nächsten Einsatz derselben Stimme (höchstens 2 Takte)
    for (const part of ['bass', 'piano', 'pad']) {
      const hs = ev.filter(e => e.part === part && e.len == null);
      const all = ev.filter(e => e.part === part);
      hs.forEach(e => {
        const nx = all.find(x => x.beat > e.beat + EPS);
        e.len = Math.min((nx ? nx.beat : e.beat + bpb) - e.beat, bpb * 2);
        if (part === 'bass' && festive) e.len = Math.min(e.len, 1.5);
      });
    }
    return ev;
  }

  /* ---------- Klangerzeugung (WebAudio) ---------- */
  const mtof = n => 440 * Math.pow(2, (n - 69) / 12);
  const PATCH = {
    piano:  { parts: [['triangle', 1, 1], ['sine', 2, 0.28], ['sine', 3, 0.06]], attack: 0.004, decay: 0.35, sustain: 0.3, release: 0.07, gain: 0.15 },
    epiano: { parts: [['sine', 1, 1], ['sine', 4, 0.12], ['sine', 1.003, 0.4]], attack: 0.003, decay: 0.6, sustain: 0.4, release: 0.12, gain: 0.15, bell: 0.18 },
    organ:  { parts: [['sine', 1, 1], ['sine', 2, 0.5], ['sine', 3, 0.25], ['sine', 0.5, 0.3]], attack: 0.015, decay: 0, sustain: 1, release: 0.05, gain: 0.11 },
    flute:  { parts: [['sine', 1, 1], ['triangle', 1, 0.25], ['sine', 2, 0.08]], attack: 0.06, decay: 0.8, sustain: 0.85, release: 0.12, gain: 0.2, vibrato: 5.2 },
    glock:  { parts: [['sine', 1, 1], ['sine', 2.76, 0.35], ['sine', 5.4, 0.12]], attack: 0.002, decay: 0.45, sustain: 0, release: 0.4, gain: 0.12, ring: true },
    strings:{ parts: [['sawtooth', 1, 0.5], ['sawtooth', 1.006, 0.5], ['sawtooth', 0.997, 0.4]], attack: 0.28, decay: 0, sustain: 1, release: 0.45, gain: 0.045, cut: 1700 },
    bass:   { parts: [['triangle', 1, 1], ['sine', 1, 0.6], ['sine', 2, 0.15]], attack: 0.006, decay: 0.5, sustain: 0.35, release: 0.08, gain: 0.32, cut: 900 }
  };
  // Stimme → eingebauter Klang (Klavier folgt der Klang-Auswahl)
  const PART_PATCH = { mel: 'flute', glock: 'glock', pad: 'strings', bass: 'bass' };
  // Stimme → MIDI-Kanal (0-basiert) und General-MIDI-Programm
  const PART_MIDI = { piano: [0, null], bass: [1, 32], mel: [2, 73], glock: [3, 9], pad: [4, 48], bells: [9, null] };
  const PIANO_PROGRAM = { piano: 0, epiano: 4, organ: 16 };

  function impulse(ctx, sec) {
    const len = Math.floor(ctx.sampleRate * sec), buf = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let c = 0; c < 2; c++) {
      const d = buf.getChannelData(c);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.6);
    }
    return buf;
  }

  function createBacking(getCtx) {
    let song = null, events = [], idx = 0, lastBeat = -Infinity, sig = null;
    let style = 'chords', sound = 'piano', volume = 0.7, out = null, bus = null, voices = [], noise = null;

    function busFor(ctx) {
      if (bus && bus.ctx === ctx) return bus;
      const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 4;
      const g = ctx.createGain(); g.gain.value = volume;
      const dry = ctx.createGain(), wet = ctx.createGain(), rev = ctx.createConvolver();
      rev.buffer = impulse(ctx, 2.4);
      dry.connect(comp); wet.connect(rev).connect(comp);
      comp.connect(g).connect(ctx.destination);
      const input = ctx.createGain();
      input.connect(dry); input.connect(wet);
      bus = { ctx, g, wet, input };
      setWet();
      return bus;
    }
    const setWet = () => { if (bus) bus.wet.gain.value = style === 'festive' ? 0.32 : 0.16; };

    function synthNote(ctx, patchName, note, t, dur, vel, part) {
      const p = PATCH[patchName], b = busFor(ctx);
      const env = ctx.createGain();
      const peak = p.gain * vel * (part === 'bass' && patchName !== 'bass' ? 2.1 : 1);
      env.gain.setValueAtTime(0, t);
      env.gain.linearRampToValueAtTime(peak, t + p.attack);
      if (p.decay) env.gain.setTargetAtTime(peak * p.sustain, t + p.attack, p.decay);
      const end = p.ring ? t + 1.6 : t + Math.max(0.08, dur);
      env.gain.setTargetAtTime(0, end, p.release);
      let dest = b.input;
      if (p.cut) { const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = p.cut; f.connect(b.input); dest = f; }
      env.connect(dest);
      const stopAt = end + p.release * 6;
      const nodes = p.parts.map(([type, mul, amp]) => {
        const o = ctx.createOscillator(), g = ctx.createGain();
        o.type = type; o.frequency.value = mtof(note) * mul; g.gain.value = amp;
        o.connect(g).connect(env);
        o.start(t); o.stop(stopAt);
        return o;
      });
      if (p.vibrato) {
        const lfo = ctx.createOscillator(), lg = ctx.createGain();
        lfo.frequency.value = p.vibrato; lg.gain.setValueAtTime(0, t); lg.gain.linearRampToValueAtTime(mtof(note) * 0.006, t + 0.35);
        lfo.connect(lg); nodes.forEach(o => lg.connect(o.frequency));
        lfo.start(t); lfo.stop(stopAt); nodes.push(lfo);
      }
      if (p.bell) {
        const o = ctx.createOscillator(), g = ctx.createGain();
        o.frequency.value = mtof(note) * 7; g.gain.setValueAtTime(p.bell * peak, t); g.gain.setTargetAtTime(0, t, 0.05);
        o.connect(g).connect(b.input); o.start(t); o.stop(t + 0.4);
        nodes.push(o);
      }
      voices.push({ env, nodes, end: stopAt });
      if (voices.length > 96) voices = voices.filter(x => x.end > ctx.currentTime);
    }

    function bellsHit(ctx, t, vel) {
      const b = busFor(ctx);
      if (!noise || noise.sampleRate !== ctx.sampleRate) {
        noise = ctx.createBuffer(1, ctx.sampleRate * 0.3, ctx.sampleRate);
        const d = noise.getChannelData(0);
        for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      }
      for (let k = 0; k < 3; k++) {             // mehrere Schellen kurz hintereinander
        const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
        s.buffer = noise; f.type = 'bandpass'; f.frequency.value = 7200 + k * 900; f.Q.value = 3;
        const tk = t + k * 0.018;
        g.gain.setValueAtTime(0, tk); g.gain.linearRampToValueAtTime(0.22 * vel, tk + 0.003); g.gain.setTargetAtTime(0, tk + 0.004, 0.045);
        s.connect(f).connect(g).connect(b.input);
        s.start(tk); s.stop(tk + 0.3);
        voices.push({ env: g, nodes: [s], end: tk + 0.3 });
      }
    }

    function midiSend(data, tPerf) { try { out.send(data, tPerf); } catch (e) { /* Gerät weg */ } }
    function midiNote(part, note, tMs, durMs, vel) {
      const [ch] = PART_MIDI[part];
      const now = performance.now(), at = now + (tMs - Date.now());
      midiSend([0x90 | ch, note, Math.max(1, Math.round(vel * 110))], Math.max(now, at));
      midiSend([0x80 | ch, note, 0], Math.max(now, at + Math.max(60, durMs - 15)));
    }
    function midiPrograms() {
      if (!out) return;
      for (const [part, [ch, prog]] of Object.entries(PART_MIDI)) {
        if (ch === 9) continue;
        midiSend([0xC0 | ch, part === 'piano' ? PIANO_PROGRAM[sound] : prog]);
        midiSend([0xB0 | ch, 7, Math.round(volume * (part === 'pad' ? 80 : part === 'glock' ? 70 : 110))]);
        midiSend([0xB0 | ch, 91, style === 'festive' ? 60 : 30]);   // Hall
      }
    }

    function play(e, st) {
      const tMs = st.anchorTime + (e.beat - st.anchorBeat) * 60000 / st.bpm;
      const durS = Math.min(e.len * 60 / st.bpm, e.part === 'pad' ? 6 : 4);
      if (out) { for (const n of e.notes) midiNote(e.part, n, tMs, durS * 1000, e.vel); return; }
      const ctx = getCtx();
      if (!ctx) return;
      const t = ctx.currentTime + (tMs - Date.now()) / 1000;
      if (t < ctx.currentTime - 0.03) return;
      const t0 = Math.max(t, ctx.currentTime);
      if (e.part === 'bells') { bellsHit(ctx, t0, e.vel); return; }
      const patch = PART_PATCH[e.part] || sound;
      e.notes.forEach((n, i) => synthNote(ctx, patch, n, t0 + (e.part === 'piano' && e.notes.length > 1 ? i * 0.006 : 0), durS, e.vel, e.part));
    }

    function silence() {
      const ctx = bus && bus.ctx;
      if (ctx) {
        const t = ctx.currentTime;
        for (const v of voices) {
          try { v.env.gain.cancelScheduledValues(t); v.env.gain.setTargetAtTime(0, t, 0.03); v.nodes.forEach(o => o.stop(t + 0.2)); } catch (e) { /* schon aus */ }
        }
      }
      voices = [];
      if (out) for (const [ch] of Object.values(PART_MIDI)) { midiSend([0xB0 | ch, 123, 0]); midiSend([0xB0 | ch, 64, 0]); }
    }

    const seek = b => { idx = 0; while (idx < events.length && events[idx].beat < b - 0.02) idx++; lastBeat = b; };
    const rebuild = () => { events = song ? buildEvents(BT.concertSong(song), style) : []; silence(); sig = null; };

    return {
      setSong(s) { song = s; rebuild(); },
      // Nach jeder Änderung der Steuerung: bei Sprung oder Pause verstummen, sonst nahtlos weiter
      sync(st) {
        const s = `${st.playing}|${st.anchorBeat}|${st.anchorTime}|${st.bpm}`;
        if (s === sig) return;
        sig = s;
        if (!st.playing) { silence(); seek(st.anchorBeat); return; }
        const b = BT.beatNow(st);
        if (Math.abs(b - lastBeat) > 0.6 || b < lastBeat - 0.05) silence();
        seek(Math.max(b, st.countInUntil != null ? st.countInUntil : -Infinity));
      },
      tick(st) {
        if (!st.playing || !events.length) return;
        const b = BT.beatNow(st);
        const from = st.countInUntil != null ? st.countInUntil : -Infinity;
        const horizon = b + 0.25 * st.bpm / 60;
        while (idx < events.length && events[idx].beat <= horizon) {
          const e = events[idx++];
          if (e.beat >= from - EPS && e.beat >= b - 0.05) play(e, st);
        }
        lastBeat = b;
      },
      stop: silence,
      setStyle(s) { if (s === style) return; style = s; setWet(); midiPrograms(); rebuild(); },
      setSound(s) { if (!PATCH[s]) return; sound = s; midiPrograms(); },
      setVolume(v) {
        volume = Math.max(0, Math.min(1, v));
        if (bus) bus.g.gain.setTargetAtTime(volume, bus.ctx.currentTime, 0.05);
        midiPrograms();
      },
      setOutput(o) { silence(); out = o || null; midiPrograms(); },
      hasMelody: () => !!(song && song.melody && song.melody.length),
      events: () => events
    };
  }

  BT.createBacking = createBacking;
  BT.buildBackingEvents = buildEvents;
})(window);
