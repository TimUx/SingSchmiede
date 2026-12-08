/* SingSchmiede – Steuerpult: hält Song, Uhr und Position und verteilt sie an alle Anzeigen */
(function () {
  'use strict';
  const $ = s => document.querySelector(s);
  const esc = BT.esc;

  const LS = {
    get(k, d) { try { const v = localStorage.getItem('bt.' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem('bt.' + k, JSON.stringify(v)); } catch (e) { /* voll / gesperrt */ } }
  };

  const S = {
    songs: LS.get('songs', null) || [BT.EXAMPLE_SONG],
    cur: LS.get('cur', 0),
    base: null, song: null, transpose: 0,
    bpm: 100, playing: false, anchorBeat: 0, anchorTime: Date.now(), countInUntil: null,
    loopSec: -1,
    opts: Object.assign({ countIn: true, click: false }, LS.get('opts', {}), { loop: false, blackout: false })
  };
  const saveSongs = () => LS.set('songs', S.songs);
  const saveOpts = () => LS.set('opts', { countIn: S.opts.countIn, click: S.opts.click });

  /* ---------- Verteilung an Anzeigen ---------- */
  const targets = new Set();
  function post(msg) {
    for (const w of [...targets]) {
      try {
        if (!w || w.closed) { targets.delete(w); continue; }
        w.postMessage(msg, '*');
      } catch (e) { targets.delete(w); }
    }
  }
  function stateMsg() {
    return {
      type: 'state',
      state: {
        playing: S.playing, anchorBeat: S.anchorBeat, anchorTime: S.anchorTime, bpm: S.bpm,
        countInUntil: S.countInUntil, blackout: S.opts.blackout, loop: S.opts.loop, transpose: S.transpose
      }
    };
  }
  function broadcast() { post(stateMsg()); resetClick(); updateUI(); }
  function sendSong() { post({ type: 'song', song: S.song }); }

  window.addEventListener('message', e => {
    const m = e.data || {};
    if (m.type === 'hello' || m.type === 'ping') {
      if (!e.source) return;
      const known = targets.has(e.source);
      targets.add(e.source);
      if (!known || m.type === 'hello') {
        e.source.postMessage({ type: 'song', song: S.song }, '*');
        e.source.postMessage(stateMsg(), '*');
      }
    } else if (m.type === 'key') {
      handleKey(m);
    }
  });

  /* ---------- Song laden ---------- */
  function loadSong(i, keepPos) {
    S.cur = Math.max(0, Math.min(i, S.songs.length - 1));
    LS.set('cur', S.cur);
    const prevBeat = beat();
    S.base = BT.parseSong(S.songs[S.cur] || '');
    if (!keepPos) {
      S.transpose = 0; S.bpm = S.base.bpm; S.playing = false;
      S.anchorBeat = 0; S.countInUntil = null; S.opts.loop = false;
      $('#editor').value = S.songs[S.cur] || '';
    } else {
      S.anchorBeat = Math.min(prevBeat, S.base.totalBeats);
    }
    S.anchorTime = Date.now();
    S.song = BT.transposeSong(S.base, S.transpose);
    sendSong();
    broadcast();
    renderSetlist();
    renderSections();
    updateParseInfo();
  }

  /* ---------- Uhr & Transport ---------- */
  const beat = () => (S.song ? BT.beatNow(S) : 0);
  const displayBeat = () => {
    const b = beat();
    return S.countInUntil != null && b < S.countInUntil ? S.countInUntil : b;
  };
  const curLine = () => BT.lineIndexAt(S.song, displayBeat());

  function setPos(b) {
    S.anchorBeat = Math.max(0, Math.min(b, S.song.totalBeats));
    S.anchorTime = Date.now();
    S.countInUntil = null;
    if (S.opts.loop) S.loopSec = BT.sectionIndexAt(S.song, S.anchorBeat);
    broadcast();
  }
  const isLineStart = b => b <= 0.001 || S.song.lines.some(l => Math.abs(l.start - b) < 0.001);

  function play() {
    if (S.playing || !S.song.lines.length) return;
    let b = S.anchorBeat;
    if (b >= S.song.totalBeats - 1e-6) b = 0;
    S.countInUntil = null;
    if (S.opts.countIn && isLineStart(b)) { S.countInUntil = b; b -= S.song.bpb; }
    S.anchorBeat = b;
    S.anchorTime = Date.now();
    S.playing = true;
    if (S.opts.click) ensureAudio();
    broadcast();
  }
  function pause() {
    if (!S.playing) return;
    let b = beat();
    if (S.countInUntil != null && b < S.countInUntil) b = S.countInUntil;
    S.anchorBeat = b;
    S.anchorTime = Date.now();
    S.playing = false;
    S.countInUntil = null;
    broadcast();
  }
  function setBpm(n) {
    n = Math.round(Math.max(30, Math.min(300, n || S.bpm)));
    S.anchorBeat = beat();
    S.anchorTime = Date.now();
    S.bpm = n;
    broadcast();
  }

  let taps = [];
  function tap() {
    const t = performance.now();
    if (taps.length && t - taps[taps.length - 1] > 2000) taps = [];
    taps.push(t);
    if (taps.length > 6) taps.shift();
    if (taps.length >= 2) setBpm(60000 / ((taps[taps.length - 1] - taps[0]) / (taps.length - 1)));
    const btn = $('#btnTap');
    btn.classList.add('flash');
    setTimeout(() => btn.classList.remove('flash'), 90);
  }

  const A = {
    playPause() { S.playing ? pause() : play(); },
    nextLine() { const n = S.song.lines[curLine() + 1]; setPos(n ? n.start : S.song.totalBeats); },
    prevLine() {
      const L = S.song.lines;
      let i = Math.min(curLine(), L.length - 1);
      if (i < 0) return setPos(0);
      setPos(displayBeat() - L[i].start > 1 || i === 0 ? L[i].start : L[i - 1].start);
    },
    restartLine() {
      const L = S.song.lines;
      const i = Math.min(curLine(), L.length - 1);
      setPos(i < 0 ? 0 : L[i].start);
    },
    nextSection() {
      const n = S.song.sections[BT.sectionIndexAt(S.song, displayBeat()) + 1];
      setPos(n ? n.start : S.song.totalBeats);
    },
    prevSection() {
      const secs = S.song.sections;
      const s = Math.min(BT.sectionIndexAt(S.song, displayBeat()), secs.length - 1);
      if (s < 0) return setPos(0);
      setPos(displayBeat() - secs[s].start > 2 || s === 0 ? secs[s].start : secs[s - 1].start);
    },
    songStart() { pause(); setPos(0); },
    tempoUp() { setBpm(S.bpm + 1); },
    tempoDown() { setBpm(S.bpm - 1); },
    tap,
    loop() {
      S.opts.loop = !S.opts.loop;
      S.loopSec = BT.sectionIndexAt(S.song, displayBeat());
      broadcast();
    },
    blackout() { S.opts.blackout = !S.opts.blackout; broadcast(); },
    countIn() { S.opts.countIn = !S.opts.countIn; saveOpts(); updateUI(); },
    click() { S.opts.click = !S.opts.click; if (S.opts.click) ensureAudio(); saveOpts(); resetClick(); updateUI(); },
    nextSong() { if (S.cur < S.songs.length - 1) loadSong(S.cur + 1); },
    prevSong() { if (S.cur > 0) loadSong(S.cur - 1); },
    section(n) { const s = S.song.sections[n]; if (s) setPos(s.start); }
  };
  const ACTIONS = [
    ['playPause', 'Start / Pause'], ['nextLine', 'Nächste Zeile'], ['prevLine', 'Zeile zurück'],
    ['restartLine', 'Zeile neu'], ['nextSection', 'Nächster Abschnitt'], ['prevSection', 'Abschnitt zurück'],
    ['songStart', 'Zum Anfang'], ['tempoUp', 'Tempo +1'], ['tempoDown', 'Tempo −1'], ['tap', 'Tap-Tempo'],
    ['loop', 'Abschnitt wiederholen'], ['blackout', 'Beamer schwarz'], ['countIn', 'Einzählen an/aus'],
    ['click', 'Klick an/aus'], ['nextSong', 'Nächster Song'], ['prevSong', 'Vorheriger Song']
  ];
  function doAction(name) {
    if (!S.song) return;
    const m = /^section(\d+)$/.exec(name);
    if (m) return A.section(+m[1]);
    if (A[name]) A[name]();
  }

  /* ---------- Taktgeber (Logik + Klick) ---------- */
  setInterval(() => {
    if (!S.song) return;
    if (S.playing) {
      const b = beat();
      const sec = S.song.sections[S.loopSec];
      if (S.opts.loop && sec && b >= sec.end - 1e-6) {
        S.anchorBeat = sec.start + (b - sec.end);
        S.anchorTime = Date.now();
        S.countInUntil = null;
        broadcast();
      } else if (b >= S.song.totalBeats) {
        S.playing = false;
        S.anchorBeat = S.song.totalBeats;
        S.anchorTime = Date.now();
        broadcast();
      }
      scheduleClicks();
    }
    updatePos();
  }, 25);

  let actx = null, nextClick = null;
  function ensureAudio() {
    try {
      if (!actx) actx = new (window.AudioContext || window.webkitAudioContext)();
      if (actx.state === 'suspended') actx.resume();
    } catch (e) { /* kein Audio */ }
  }
  function resetClick() { nextClick = null; }
  function scheduleClicks() {
    if (!S.opts.click || !actx) return;
    const now = Date.now();
    const b = beat();
    if (nextClick == null) nextClick = Math.ceil(b - 0.02);
    const ahead = b + 0.15 * S.bpm / 60;
    while (nextClick <= ahead) {
      const tMs = S.anchorTime + (nextClick - S.anchorBeat) * 60000 / S.bpm;
      const d = (tMs - now) / 1000;
      if (d > -0.03) beep(actx.currentTime + Math.max(0, d), BT.mod(nextClick, S.song.bpb) === 0);
      nextClick++;
    }
  }
  function beep(t, accent) {
    const o = actx.createOscillator(), g = actx.createGain();
    o.frequency.value = accent ? 1600 : 1000;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(accent ? 0.6 : 0.35, t + 0.002);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.06);
    o.connect(g).connect(actx.destination);
    o.start(t);
    o.stop(t + 0.08);
  }

  /* ---------- Oberfläche ---------- */
  function updatePos() {
    const raw = beat(), b = displayBeat(), song = S.song;
    let txt;
    if (S.countInUntil != null && raw < S.countInUntil) {
      txt = 'Einzählen … ' + (Math.floor(raw - (S.countInUntil - song.bpb)) + 1);
    } else if (b >= song.totalBeats - 1e-6 && song.totalBeats > 0) {
      txt = 'Ende';
    } else {
      const li = BT.lineIndexAt(song, b), si = BT.sectionIndexAt(song, b);
      const sec = song.sections[si];
      txt = `Zeile ${li + 1}/${song.lines.length} · Takt ${Math.floor(b / song.bpb) + 1}.${Math.floor(BT.mod(b, song.bpb)) + 1}` +
        (sec ? ' · ' + (sec.label || 'Teil ' + (si + 1)) : '') +
        ` · ${BT.fmtTime(b * 60 / S.bpm)} / ${BT.fmtTime(song.totalBeats * 60 / S.bpm)}`;
      document.querySelectorAll('#sections button').forEach((el, i) => el.classList.toggle('on', i === si));
    }
    const p = $('#posText');
    if (p.textContent !== txt) p.textContent = txt;
  }

  function updateUI() {
    if (!S.song) return;
    $('#btnPlay').textContent = S.playing ? '⏸ Pause' : '▶ Start';
    $('#btnPlay').classList.toggle('playing', S.playing);
    if (document.activeElement !== $('#bpmIn')) $('#bpmIn').value = S.bpm;
    $('#trVal').textContent = (S.transpose > 0 ? '+' : '') + S.transpose;
    $('#optCountIn').checked = S.opts.countIn;
    $('#optClick').checked = S.opts.click;
    $('#optLoop').checked = S.opts.loop;
    $('#optBlack').checked = S.opts.blackout;
    document.body.classList.toggle('blackout', S.opts.blackout);
    $('#songTitle').textContent = S.song.title;
    const meta = [S.song.artist, S.song.key && 'Tonart ' + S.song.key, S.song.time, S.song.capo ? 'Capo ' + S.song.capo : '']
      .filter(Boolean).join(' · ');
    $('#songMeta').textContent = meta;
  }

  function renderSections() {
    $('#sections').innerHTML = S.song.sections.map((s, i) =>
      `<button data-sec="${i}" class="k-${s.kind}">${i < 9 ? '<kbd>' + (i + 1) + '</kbd> ' : ''}${esc(s.label || 'Teil ' + (i + 1))}</button>`
    ).join('');
  }

  function renderSetlist() {
    $('#setlist').innerHTML = S.songs.map((src, i) =>
      `<li data-i="${i}" class="${i === S.cur ? 'on' : ''}">${esc(BT.songTitle(src))}</li>`
    ).join('');
  }

  function updateParseInfo() {
    const s = S.base;
    $('#parseInfo').textContent =
      `${s.lines.length} Zeilen · ${s.sections.length} Abschnitte · ${s.totalBeats} Schläge ≈ ${BT.fmtTime(s.totalBeats * 60 / s.bpm)} bei ${s.bpm} BPM` +
      (s.warnings.length ? ' · ⚠ ' + s.warnings.join(', ') : '');
  }

  /* ---------- Setlist / Editor ---------- */
  $('#setlist').addEventListener('click', e => {
    const li = e.target.closest('li');
    if (li) loadSong(+li.dataset.i);
  });
  $('#btnNew').onclick = () => { S.songs.push(BT.TEMPLATE_SONG); saveSongs(); loadSong(S.songs.length - 1); $('#editor').focus(); };
  $('#btnDel').onclick = () => {
    if (!confirm(`„${BT.songTitle(S.songs[S.cur])}“ aus der Setlist löschen?`)) return;
    S.songs.splice(S.cur, 1);
    if (!S.songs.length) S.songs.push(BT.EXAMPLE_SONG);
    saveSongs();
    loadSong(Math.min(S.cur, S.songs.length - 1));
  };
  function move(d) {
    const j = S.cur + d;
    if (j < 0 || j >= S.songs.length) return;
    [S.songs[S.cur], S.songs[j]] = [S.songs[j], S.songs[S.cur]];
    S.cur = j;
    LS.set('cur', j);
    saveSongs();
    renderSetlist();
  }
  $('#btnUp').onclick = () => move(-1);
  $('#btnDown').onclick = () => move(1);
  $('#btnExport').onclick = () => {
    const blob = new Blob([S.songs[S.cur]], { type: 'text/plain;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = BT.songTitle(S.songs[S.cur]).replace(/[\\/:*?"<>|]+/g, '_') + '.cho';
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };
  function addFiles(files) {
    const list = [...files].filter(f => /\.(cho|chopro|chordpro|crd|pro|txt)$/i.test(f.name) || f.type.startsWith('text'));
    if (!list.length) return;
    const first = S.songs.length;
    let left = list.length;
    list.forEach(f => {
      const r = new FileReader();
      r.onload = () => {
        let txt = BT.convertChordsOverLyrics(String(r.result));
        if (!/\{\s*(title|t)\s*:/i.test(txt)) txt = `{title: ${f.name.replace(/\.[^.]+$/, '')}}\n` + txt;
        S.songs.push(txt);
        if (--left === 0) { saveSongs(); loadSong(first); }
      };
      r.readAsText(f, 'utf-8');
    });
  }
  $('#fileIn').onchange = e => { addFiles(e.target.files); e.target.value = ''; };
  const left = $('#leftCol');
  left.addEventListener('dragover', e => { e.preventDefault(); left.classList.add('drop'); });
  left.addEventListener('dragleave', () => left.classList.remove('drop'));
  left.addEventListener('drop', e => { e.preventDefault(); left.classList.remove('drop'); addFiles(e.dataTransfer.files); });

  $('#btnConvert').onclick = () => {
    const ed = $('#editor'), conv = BT.convertChordsOverLyrics(ed.value);
    if (conv === ed.value) { alert('Keine Akkordzeilen über dem Text gefunden.'); return; }
    ed.value = conv;
    ed.dispatchEvent(new Event('input'));
  };

  let edTimer = null;
  $('#editor').addEventListener('input', () => {
    clearTimeout(edTimer);
    edTimer = setTimeout(() => {
      S.songs[S.cur] = $('#editor').value;
      saveSongs();
      loadSong(S.cur, true);
    }, 400);
  });

  /* ---------- Bedienelemente ---------- */
  document.addEventListener('click', e => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.act) doAction(b.dataset.act);
    if (b.dataset.sec != null) A.section(+b.dataset.sec);
    b.blur();
  });
  $('#bpmIn').addEventListener('change', e => setBpm(+e.target.value));
  $('#btnOrigTempo').onclick = () => setBpm(S.base.bpm);
  function setTranspose(n) {
    S.transpose = Math.max(-11, Math.min(11, n));
    S.song = BT.transposeSong(S.base, S.transpose);
    sendSong();
    broadcast();
  }
  $('#trUp').onclick = () => setTranspose(S.transpose + 1);
  $('#trDown').onclick = () => setTranspose(S.transpose - 1);
  $('#optCountIn').onchange = e => { S.opts.countIn = e.target.checked; saveOpts(); };
  $('#optClick').onchange = e => { if (e.target.checked !== S.opts.click) A.click(); };
  $('#optLoop').onchange = e => { if (e.target.checked !== S.opts.loop) A.loop(); };
  $('#optBlack').onchange = e => { if (e.target.checked !== S.opts.blackout) A.blackout(); };

  /* ---------- Tastatur ---------- */
  const KEYMAP = {
    ' ': 'playPause', ArrowRight: 'nextLine', PageDown: 'nextLine', ArrowLeft: 'prevLine', PageUp: 'prevLine',
    ArrowDown: 'nextSection', ArrowUp: 'prevSection', Home: 'songStart', r: 'restartLine',
    '+': 'tempoUp', '=': 'tempoUp', '-': 'tempoDown', t: 'tap', l: 'loop', b: 'blackout',
    e: 'countIn', k: 'click', n: 'nextSong', p: 'prevSong'
  };
  function handleKey(k) {
    if (k.ctrl || k.alt || k.meta) return false;
    const key = k.key.length === 1 ? k.key.toLowerCase() : k.key;
    if (/^[1-9]$/.test(key)) { doAction('section' + (+key - 1)); return true; }
    if (KEYMAP[key]) { doAction(KEYMAP[key]); return true; }
    return false;
  }
  document.addEventListener('keydown', e => {
    const t = e.target, tag = t.tagName;
    if (tag === 'TEXTAREA' || tag === 'SELECT' || (tag === 'INPUT' && t.type !== 'checkbox')) return;
    if (handleKey({ key: e.key, ctrl: e.ctrlKey, alt: e.altKey, meta: e.metaKey })) e.preventDefault();
  });
  $('#keyTable').innerHTML = [
    ['Leertaste', 'Start / Pause'], ['→ / Bild↓', 'Nächste Zeile'], ['← / Bild↑', 'Zeile zurück'],
    ['↓ / ↑', 'Abschnitt vor / zurück'], ['1 – 9', 'Abschnitt direkt'], ['R', 'Zeile neu'], ['Pos1', 'Zum Anfang'],
    ['+ / −', 'Tempo'], ['T', 'Tap-Tempo'], ['L', 'Abschnitt wiederholen'], ['B', 'Beamer schwarz'],
    ['E / K', 'Einzählen / Klick'], ['N / P', 'Nächster / vorheriger Song']
  ].map(([k, v]) => `<tr><td><kbd>${k}</kbd></td><td>${v}</td></tr>`).join('');

  /* ---------- Bildschirme ---------- */
  let screenList = null;
  const wins = {};
  function fillScreens() {
    const opts = '<option value="">Normales Fenster</option>' + (screenList || []).map((s, i) =>
      `<option value="${i}">${esc(s.label || 'Bildschirm ' + (i + 1))} – ${s.width}×${s.height}${s.isPrimary ? ' (Haupt)' : ''}</option>`
    ).join('');
    const others = (screenList || []).map((s, i) => (s.isPrimary ? -1 : i)).filter(i => i >= 0);
    [['#scrSing', 0], ['#scrGuitar', 1]].forEach(([id, n]) => {
      const sel = $(id), prev = sel.value;
      sel.innerHTML = opts;
      sel.value = prev && screenList && screenList[+prev] ? prev : (others[n] != null ? String(others[n]) : '');
    });
  }
  fillScreens();
  $('#btnScreens').onclick = async () => {
    if (!('getScreenDetails' in window)) {
      alert('Dieser Browser kann Bildschirme nicht automatisch zuordnen (Chrome oder Edge nötig).\nFenster einfach auf den Bildschirm ziehen und dort klicken → Vollbild.');
      return;
    }
    try {
      const d = await window.getScreenDetails();
      screenList = d.screens;
      d.addEventListener('screenschange', () => { screenList = d.screens; fillScreens(); });
      fillScreens();
    } catch (e) {
      alert('Zugriff auf die Bildschirm-Anordnung wurde nicht erlaubt.');
    }
  };
  function openView(mode) {
    const sel = $(mode === 'sing' ? '#scrSing' : '#scrGuitar').value;
    let f = 'popup=yes';
    if (sel !== '' && screenList && screenList[+sel]) {
      const s = screenList[+sel];
      f += `,left=${s.availLeft},top=${s.availTop},width=${s.availWidth},height=${s.availHeight}`;
    } else f += ',width=1280,height=720';
    if (wins[mode] && !wins[mode].closed) wins[mode].close();
    const w = window.open('view.html?mode=' + mode, 'bt_' + mode, f);
    if (!w) { alert('Das Fenster wurde blockiert – bitte Popups für diese Seite erlauben.'); return; }
    wins[mode] = w;
    targets.add(w);
  }
  $('#openSing').onclick = () => openView('sing');
  $('#openGuitar').onclick = () => openView('guitar');

  /* ---------- Vorschau-Skalierung ---------- */
  const ro = new ResizeObserver(entries => {
    for (const en of entries) {
      const f = en.target.querySelector('iframe');
      f.style.transform = `scale(${en.contentRect.width / 1280})`;
    }
  });
  document.querySelectorAll('.pvbox').forEach(b => ro.observe(b));

  /* ---------- MIDI ---------- */
  let midi = null, learning = null;
  let midiMap = LS.get('midimap', {});
  const keyLabel = k => {
    const m = /^([nc])(\d+):(\d+)$/.exec(k);
    return m ? `${m[1] === 'n' ? 'Note' : 'CC'} ${m[3]} · K${+m[2] + 1}` : k;
  };
  function renderMidiMap() {
    const rev = {};
    for (const [k, a] of Object.entries(midiMap)) (rev[a] = rev[a] || []).push(k);
    $('#midiMap').innerHTML = ACTIONS.map(([a, label]) =>
      `<tr class="${learning === a ? 'learning' : ''}"><td>${label}</td>` +
      `<td class="mk">${(rev[a] || []).map(keyLabel).join(', ') || '<span class="muted">–</span>'}</td>` +
      `<td><button data-learn="${a}">${learning === a ? 'Taste drücken …' : 'Lernen'}</button>` +
      `${rev[a] ? `<button data-unlearn="${a}" title="Zuordnung löschen">×</button>` : ''}</td></tr>`
    ).join('');
  }
  $('#midiMap').addEventListener('click', e => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.learn) { learning = learning === b.dataset.learn ? null : b.dataset.learn; renderMidiMap(); }
    if (b.dataset.unlearn) {
      for (const k of Object.keys(midiMap)) if (midiMap[k] === b.dataset.unlearn) delete midiMap[k];
      LS.set('midimap', midiMap);
      renderMidiMap();
    }
  });
  function attachMidi() {
    const names = [];
    for (const inp of midi.inputs.values()) { inp.onmidimessage = onMidi; names.push(inp.name); }
    $('#midiDevs').textContent = names.length ? 'Geräte: ' + names.join(', ') : 'Kein MIDI-Gerät gefunden – Controller anstecken.';
  }
  function onMidi(e) {
    const [st, d1, d2] = e.data;
    const type = st & 0xf0, ch = st & 0x0f;
    let key;
    if (type === 0x90 && d2 > 0) key = `n${ch}:${d1}`;
    else if (type === 0xb0 && d2 > 0) key = `c${ch}:${d1}`;
    else return;
    $('#midiLast').textContent = 'Zuletzt: ' + keyLabel(key) + (midiMap[key] && !learning ? ' → ' + (ACTIONS.find(a => a[0] === midiMap[key]) || [, ''])[1] : '');
    if (learning) {
      midiMap[key] = learning;
      learning = null;
      LS.set('midimap', midiMap);
      renderMidiMap();
      return;
    }
    if (midiMap[key]) doAction(midiMap[key]);
  }
  $('#btnMidi').onclick = async () => {
    if (!navigator.requestMIDIAccess) { alert('Web-MIDI wird von diesem Browser nicht unterstützt (Chrome oder Edge nötig).'); return; }
    try {
      midi = await navigator.requestMIDIAccess();
      midi.onstatechange = attachMidi;
      attachMidi();
      $('#btnMidi').textContent = 'MIDI aktiv ✓';
      LS.set('midiOn', true);
    } catch (err) {
      $('#midiDevs').textContent = 'MIDI-Zugriff nicht erlaubt: ' + err.message;
    }
  };
  renderMidiMap();
  if (LS.get('midiOn', false) && navigator.requestMIDIAccess) $('#btnMidi').click();

  /* ---------- Start ---------- */
  ['#pvSing', '#pvGuitar'].forEach(id => {
    const f = $(id);
    f.addEventListener('load', () => targets.add(f.contentWindow));
  });
  window.BT_STATE = S; // zur Fehlersuche in der Konsole
  loadSong(S.cur);
})();
