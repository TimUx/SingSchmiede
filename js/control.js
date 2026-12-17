/* SingSchmiede – Steuerpult: hält Song, Uhr und Position und verteilt sie an alle Anzeigen */
(function () {
  'use strict';
  const $ = s => document.querySelector(s);
  const esc = BT.esc;

  const LS = {
    get(k, d) { try { const v = localStorage.getItem('bt.' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem('bt.' + k, JSON.stringify(v)); return true; } catch (e) { return false; } }
  };

  /* ---------- Daten: Liederbuch + Veranstaltungen ---------- */
  const uid = () => 's' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  let LIB = LS.get('lib', null);        // [{ id, src }]
  let EVENTS = LS.get('events', null);  // [{ id, name, date, items: [songId] }]
  if (!Array.isArray(LIB) || !LIB.length) {
    // Daten der ersten Version übernehmen – beim allerersten Start: Beispiel + mitgelieferte Lieder
    const old = LS.get('songs', null) || [BT.EXAMPLE_SONG, ...(window.BT_LIEDER || [])];
    LIB = old.map(src => ({ id: uid(), src }));
    if (!Array.isArray(EVENTS) || !EVENTS.length) EVENTS = [{ id: uid(), name: 'Meine Veranstaltung', date: '', items: LS.get('songs', null) ? LIB.map(x => x.id) : [LIB[0].id] }];
    // sofort speichern – sonst bekämen die Lieder beim nächsten Start neue IDs und Programme verlören ihre Lieder
    LS.set('lib', LIB);
    LS.set('events', EVENTS);
  }
  if (!Array.isArray(EVENTS) || !EVENTS.length) { EVENTS = [{ id: uid(), name: 'Meine Veranstaltung', date: '', items: [] }]; LS.set('events', EVENTS); }
  const libGet = id => LIB.find(x => x.id === id);
  function cleanEvents() {
    for (const ev of EVENTS) ev.items = ev.items.filter(id => libGet(id));
  }
  cleanEvents();
  const saveLib = () => LS.set('lib', LIB);
  const saveEvents = () => LS.set('events', EVENTS);
  const PAUSE_DEFAULT = { theme: 'advent', candles: 'auto', message: 'Gleich geht\'s weiter …', showProgram: true, logo: null };
  const pauseCfg = Object.assign({}, PAUSE_DEFAULT, LS.get('pause', {}));
  const savePause = () => LS.set('pause', pauseCfg);

  const lastCur = LS.get('cur', {});
  const S = {
    eventId: EVENTS.some(e => e.id === LS.get('eventId')) ? LS.get('eventId') : EVENTS[0].id,
    songId: null, plPos: typeof lastCur.plPos === 'number' ? lastCur.plPos : -1,
    base: null, song: null, transpose: 0,
    bpm: 100, playing: false, anchorBeat: 0, anchorTime: Date.now(), countInUntil: null,
    loopSec: -1,
    opts: Object.assign({ countIn: true, click: false }, LS.get('opts', {}), { loop: false, blackout: false, pauseScreen: false, backing: false, music: false })
  };
  const curEvent = () => EVENTS.find(e => e.id === S.eventId) || EVENTS[0];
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
        countInUntil: S.countInUntil, blackout: S.opts.blackout, loop: S.opts.loop, transpose: S.transpose,
        pauseScreen: S.opts.pauseScreen, backing: S.opts.backing, music: S.opts.music
      }
    };
  }
  function broadcast() { post(stateMsg()); resetClick(); bk.sync(S); updateUI(); }
  function sendSong() { post({ type: 'song', song: S.song }); bk.setSong(S.song); bk.sync(S); bkHint(); }
  function bkHint() {
    const el = $('#bkHint');
    if (!el) return;
    el.textContent = !S.song ? '' : bk.hasMelody()
      ? `„${S.song.title}“ hat eine Melodie (${S.song.melody.length} Töne).`
      : `„${S.song.title}“ hat keine Melodie – Musik spielt hier nur die Akkorde.`;
    el.classList.toggle('warn', !!S.song && !bk.hasMelody());
  }
  // Wiedergabe: '' = aus, 'chords' = Begleitung, 'music' = Musik mit Melodie
  function setPlayMode(mode) {
    S.opts.backing = mode === 'chords';
    S.opts.music = mode === 'music';
    if (mode) { ensureAudio(); bk.setStyle(mode === 'music' ? bkCfg.style : 'chords'); bk.setSong(S.song); bk.sync(S); } else bk.stop();
    broadcast();
  }
  function eventMsg() {
    const ev = curEvent();
    return {
      type: 'event',
      event: {
        name: ev.name, date: ev.date, pos: S.plPos,
        items: ev.items.map(id => { const x = libGet(id); return { title: BT.songTitle(x.src), artist: BT.songArtist(x.src) }; }),
        pause: Object.assign({}, pauseCfg, {
          candles: pauseCfg.candles === 'auto' ? BT.adventCandles(ev.date) : +pauseCfg.candles
        })
      }
    };
  }
  function sendEvent() { post(eventMsg()); }

  window.addEventListener('message', e => {
    const m = e.data || {};
    if (m.type === 'hello' || m.type === 'ping') {
      if (!e.source) return;
      const known = targets.has(e.source);
      targets.add(e.source);
      if (!known || m.type === 'hello') {
        e.source.postMessage({ type: 'song', song: S.song }, '*');
        e.source.postMessage(eventMsg(), '*');
        e.source.postMessage(stateMsg(), '*');
      }
    } else if (m.type === 'key') {
      handleKey(m);
    }
  });

  /* ---------- Song laden ---------- */
  // plPos: Position im Programm (-1 = Lied direkt aus dem Liederbuch)
  function loadSong(id, keepPos, plPos) {
    const item = libGet(id) || LIB[0];
    S.songId = item.id;
    if (plPos !== undefined) S.plPos = plPos;
    const items = curEvent().items;
    if (items[S.plPos] !== S.songId) S.plPos = items.indexOf(S.songId);
    LS.set('cur', { songId: S.songId, plPos: S.plPos });
    const prevBeat = beat();
    S.base = BT.parseSong(item.src || '');
    if (!keepPos) {
      S.transpose = 0; S.bpm = S.base.bpm; S.playing = false;
      S.anchorBeat = 0; S.countInUntil = null; S.opts.loop = false;
      $('#editor').value = item.src || '';
    } else {
      S.anchorBeat = Math.min(prevBeat, S.base.totalBeats);
    }
    S.anchorTime = Date.now();
    S.song = BT.transposeSong(S.base, S.transpose);
    sendSong();
    sendEvent();
    broadcast();
    renderProgram();
    renderLibrary();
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
    nextSong() { const it = curEvent().items, i = S.plPos + 1; if (i < it.length) loadSong(it[i], false, i); },
    prevSong() { const it = curEvent().items, i = S.plPos - 1; if (i >= 0 && it[i]) loadSong(it[i], false, i); },
    pauseScreen() { S.opts.pauseScreen = !S.opts.pauseScreen; broadcast(); },
    backing() { setPlayMode(S.opts.backing ? '' : 'chords'); },
    music() { setPlayMode(S.opts.music ? '' : 'music'); },
    section(n) { const s = S.song.sections[n]; if (s) setPos(s.start); }
  };
  const ACTIONS = [
    ['playPause', 'Start / Pause'], ['nextLine', 'Nächste Zeile'], ['prevLine', 'Zeile zurück'],
    ['restartLine', 'Zeile neu'], ['nextSection', 'Nächster Abschnitt'], ['prevSection', 'Abschnitt zurück'],
    ['songStart', 'Zum Anfang'], ['tempoUp', 'Tempo +1'], ['tempoDown', 'Tempo −1'], ['tap', 'Tap-Tempo'],
    ['loop', 'Abschnitt wiederholen'], ['blackout', 'Beamer schwarz'], ['countIn', 'Einzählen an/aus'],
    ['click', 'Klick beim Einzählen an/aus'], ['backing', 'Begleitung (nur Akkorde) an/aus'], ['music', 'Musik mit Melodie an/aus'], ['pauseScreen', 'Pausenbild an/aus'], ['nextSong', 'Nächstes Lied'], ['prevSong', 'Voriges Lied']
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
      if (S.opts.backing || S.opts.music) bk.tick(S);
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

  /* ---------- Begleitung (instrumental) ---------- */
  const bk = BT.createBacking(() => actx);
  const bkCfg = Object.assign({ style: 'festive', sound: 'piano', volume: 70, out: '' }, LS.get('backing', {}));
  if (bkCfg.style !== 'melody') bkCfg.style = 'festive';
  const saveBk = () => LS.set('backing', bkCfg);
  bk.setStyle('chords');
  bk.setSound(bkCfg.sound);
  bk.setVolume(bkCfg.volume / 100);
  function scheduleClicks() {
    if (!S.opts.click || !actx) return;
    const now = Date.now();
    const b = beat();
    if (nextClick == null) nextClick = Math.ceil(b - 0.02);
    const ahead = b + 0.15 * S.bpm / 60;
    while (nextClick <= ahead) {
      // Klick nur beim Einzählen – danach führt die Musik
      if (S.countInUntil == null || nextClick >= S.countInUntil - 1e-6) break;
      const tMs = S.anchorTime + (nextClick - S.anchorBeat) * 60000 / S.bpm;
      const d = (tMs - now) / 1000;
      if (d > -0.03) beep(actx.currentTime + Math.max(0, d), BT.mod(nextClick - S.countInUntil, S.song.bpb) === 0);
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
    $('#optBacking').checked = S.opts.backing;
    $('#optMusic').checked = S.opts.music;
    $('#pmChords').classList.toggle('on', S.opts.backing);
    $('#pmMusic').classList.toggle('on', S.opts.music);
    $('#optLoop').checked = S.opts.loop;
    $('#optBlack').checked = S.opts.blackout;
    document.body.classList.toggle('blackout', S.opts.blackout);
    $('#btnPause').classList.toggle('on', S.opts.pauseScreen);
    $('#btnPause').innerHTML = (S.opts.pauseScreen ? '☕ Pausenbild ausblenden' : '☕ Pausenbild zeigen') + ' <kbd>W</kbd>';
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

  function updateParseInfo() {
    const s = S.base;
    $('#parseInfo').textContent =
      `${s.lines.length} Zeilen · ${s.sections.length} Abschnitte · ${s.totalBeats} Schläge ≈ ${BT.fmtTime(s.totalBeats * 60 / s.bpm)} bei ${s.bpm} BPM` +
      (s.warnings.length ? ' · ⚠ ' + s.warnings.join(', ') : '');
  }

  /* ---------- Hilfen ---------- */
  function download(name, text, type) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([text], { type: (type || 'text/plain') + ';charset=utf-8' }));
    a.download = name.replace(/[\\/:*?"<>|]+/g, '_');
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }
  const fmtDate = d => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(d || ''); return m ? `${m[3]}.${m[2]}.${m[1]}` : ''; };
  const lenCache = new Map();
  function songLen(src) {
    if (!lenCache.has(src)) { const p = BT.parseSong(src); lenCache.set(src, p.totalBeats * 60 / (p.bpm || 100)); }
    return lenCache.get(src);
  }
  function saveCur() { LS.set('cur', { songId: S.songId, plPos: S.plPos }); }

  /* ---------- Tabs ---------- */
  function showTab(t) {
    document.querySelectorAll('.tabs button').forEach(b => b.classList.toggle('on', b.dataset.tab === t));
    $('#tabProg').hidden = t !== 'prog';
    $('#tabLib').hidden = t !== 'lib';
    if (t === 'lib') renderLibrary();
  }
  $('.tabs').addEventListener('click', e => { const b = e.target.closest('[data-tab]'); if (b) showTab(b.dataset.tab); });

  /* ---------- Veranstaltungen & Programm ---------- */
  function renderEvents() {
    $('#evSel').innerHTML = EVENTS.map(e =>
      `<option value="${e.id}">${esc(e.name || 'Ohne Namen')}${e.date ? ' · ' + fmtDate(e.date) : ''}</option>`).join('');
    $('#evSel').value = S.eventId;
    const ev = curEvent();
    if (document.activeElement !== $('#evName')) $('#evName').value = ev.name || '';
    if (document.activeElement !== $('#evDate')) $('#evDate').value = ev.date || '';
  }
  function renderProgram() {
    const ev = curEvent();
    renderEvents();
    let total = 0;
    $('#progList').innerHTML = ev.items.map((id, i) => {
      const x = libGet(id);
      total += songLen(x.src);
      return `<li draggable="true" data-i="${i}" class="${i === S.plPos ? 'on' : ''}">` +
        `<span class="t">${esc(BT.songTitle(x.src))}</span>` +
        `<button class="x" data-rm="${i}" title="Aus dem Programm entfernen">✕</button></li>`;
    }).join('') || '<li class="empty">Noch keine Lieder – im Liederbuch mit + hinzufügen.</li>';
    $('#progInfo').textContent = ev.items.length ? `${ev.items.length} Lieder · ca. ${Math.max(1, Math.round(total / 60))} Minuten Musik` : '';
    renderPauseCfg();
  }
  function programChanged() { saveEvents(); saveCur(); renderProgram(); renderLibrary(); sendEvent(); }

  $('#progList').addEventListener('click', e => {
    const ev = curEvent();
    const rm = e.target.closest('[data-rm]');
    if (rm) {
      const i = +rm.dataset.rm;
      ev.items.splice(i, 1);
      if (S.plPos === i) S.plPos = -1; else if (S.plPos > i) S.plPos--;
      return programChanged();
    }
    const li = e.target.closest('li[data-i]');
    if (li) loadSong(ev.items[+li.dataset.i], false, +li.dataset.i);
  });
  let dragFrom = null;
  const progLis = () => document.querySelectorAll('#progList li');
  $('#progList').addEventListener('dragstart', e => {
    const li = e.target.closest('li[data-i]');
    if (!li) return;
    dragFrom = +li.dataset.i;
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', 'programm');
    li.classList.add('dragging');
  });
  $('#progList').addEventListener('dragend', () => { dragFrom = null; progLis().forEach(l => l.classList.remove('dragging', 'dropTarget')); });
  $('#progList').addEventListener('dragover', e => {
    if (dragFrom == null) return;
    e.preventDefault();
    e.stopPropagation();
    const li = e.target.closest('li[data-i]');
    progLis().forEach(l => l.classList.toggle('dropTarget', l === li));
  });
  $('#progList').addEventListener('drop', e => {
    if (dragFrom == null) return;
    e.preventDefault();
    e.stopPropagation();
    const ev = curEvent(), li = e.target.closest('li[data-i]');
    const from = dragFrom, to = li ? +li.dataset.i : ev.items.length - 1;
    dragFrom = null;
    if (from === to) return renderProgram();
    const [m] = ev.items.splice(from, 1);
    ev.items.splice(to, 0, m);
    if (S.plPos === from) S.plPos = to;
    else if (from < S.plPos && to >= S.plPos) S.plPos--;
    else if (from > S.plPos && to <= S.plPos) S.plPos++;
    programChanged();
  });

  function switchEvent(id) {
    S.eventId = id;
    LS.set('eventId', id);
    S.plPos = curEvent().items.indexOf(S.songId);
    programChanged();
  }
  $('#evSel').onchange = e => switchEvent(e.target.value);
  $('#evName').addEventListener('input', e => { curEvent().name = e.target.value; saveEvents(); renderEvents(); sendEvent(); });
  $('#evDate').addEventListener('change', e => { curEvent().date = e.target.value; saveEvents(); renderEvents(); renderPauseCfg(); sendEvent(); });
  $('#evNew').onclick = () => {
    const ev = { id: uid(), name: 'Neue Veranstaltung', date: '', items: [] };
    EVENTS.push(ev);
    switchEvent(ev.id);
    $('#evName').select();
  };
  $('#evCopy').onclick = () => {
    const src = curEvent();
    const ev = { id: uid(), name: (src.name || 'Veranstaltung') + ' (Kopie)', date: '', items: [...src.items] };
    EVENTS.push(ev);
    switchEvent(ev.id);
    $('#evName').select();
  };
  $('#evDel').onclick = () => {
    if (EVENTS.length < 2) { alert('Die letzte Veranstaltung kann nicht gelöscht werden.'); return; }
    if (!confirm(`Veranstaltung „${curEvent().name || 'Ohne Namen'}“ löschen?\nDie Lieder bleiben im Liederbuch.`)) return;
    EVENTS = EVENTS.filter(e => e.id !== S.eventId);
    switchEvent(EVENTS[0].id);
  };

  /* ---------- Liederbuch ---------- */
  function renderLibrary() {
    const q = $('#libSearch').value.trim().toLowerCase();
    const inProg = new Set(curEvent().items);
    const rows = LIB.map(x => ({ x, t: BT.songTitle(x.src), a: BT.songArtist(x.src) }))
      .filter(r => !q || (r.t + ' ' + r.a).toLowerCase().includes(q) || (q.length > 2 && r.x.src.toLowerCase().includes(q)))
      .sort((p, o) => p.t.localeCompare(o.t, 'de'));
    $('#libList').innerHTML = rows.map(r =>
      `<li data-id="${r.x.id}" class="${r.x.id === S.songId ? 'on' : ''}">` +
      `<span class="t">${esc(r.t)}${r.a ? ` <small>${esc(r.a)}</small>` : ''}</span>` +
      (inProg.has(r.x.id) ? '<span class="inprog" title="Schon im Programm">✓</span>' : '') +
      `<button class="add" data-add="${r.x.id}" title="Ans Ende des Programms setzen">+</button></li>`
    ).join('') || '<li class="empty">Keine Lieder gefunden.</li>';
  }
  $('#libSearch').addEventListener('input', renderLibrary);
  $('#libList').addEventListener('click', e => {
    const add = e.target.closest('[data-add]');
    if (add) { curEvent().items.push(add.dataset.add); return programChanged(); }
    const li = e.target.closest('li[data-id]');
    if (li) loadSong(li.dataset.id);
  });
  $('#btnNew').onclick = () => {
    const x = { id: uid(), src: BT.TEMPLATE_SONG };
    LIB.push(x);
    saveLib();
    showTab('lib');
    loadSong(x.id);
    $('#editor').focus();
  };
  $('#btnDel').onclick = () => {
    const x = libGet(S.songId);
    if (!x) return;
    const used = EVENTS.filter(ev => ev.items.includes(x.id)).map(ev => ev.name || 'Ohne Namen');
    if (!confirm(`„${BT.songTitle(x.src)}“ endgültig aus dem Liederbuch löschen?` +
      (used.length ? `\n\nEs wird auch aus diesen Programmen entfernt:\n• ${used.join('\n• ')}` : ''))) return;
    LIB = LIB.filter(o => o.id !== x.id);
    if (!LIB.length) LIB.push({ id: uid(), src: BT.EXAMPLE_SONG });
    cleanEvents();
    saveLib();
    saveEvents();
    const it = curEvent().items;
    loadSong(it[Math.min(Math.max(S.plPos, 0), it.length - 1)] || LIB[0].id);
  };
  /* ---------- PDF (Liedheft / Gitarrenheft über den Druckdialog) ---------- */
  function printProgram(mode) {
    const ev = curEvent();
    const songs = ev.items.map(libGet).filter(Boolean).map(x => BT.parseSong(x.src));
    if (!songs.length) { alert('Das Programm ist noch leer – Lieder im Liederbuch mit + hinzufügen.'); return; }
    BT.printBook({ mode, title: ev.name || 'Programm', date: ev.date, songs });
  }
  function printCurrent(mode) {
    if (!S.song || !S.song.lines.length) { alert('Kein Lied gewählt.'); return; }
    // Gitarrenblatt in der aktuellen Transposition, Textblatt ohne Akkorde
    BT.printBook({ mode, songs: [mode === 'sing' ? S.base : S.song] });
  }
  $('#pdfProgSing').onclick = () => printProgram('sing');
  $('#pdfProgGuitar').onclick = () => printProgram('guitar');
  $('#pdfSongSing').onclick = () => printCurrent('sing');
  $('#pdfSongGuitar').onclick = () => printCurrent('guitar');
  $('#pdfProgPiano').onclick = () => printProgram('piano');
  $('#pdfSongPiano').onclick = () => printCurrent('piano');

  $('#btnExport').onclick = () => {
    const x = libGet(S.songId);
    if (x) download(BT.songTitle(x.src) + '.cho', x.src);
  };
  function addFiles(files) {
    const list = [...files].filter(f => /\.(cho|chopro|chordpro|crd|pro|txt)$/i.test(f.name) || f.type.startsWith('text'));
    if (!list.length) return;
    const texts = [];
    let left = list.length;
    list.forEach((f, i) => {
      const r = new FileReader();
      r.onload = () => {
        let txt = BT.convertChordsOverLyrics(BT.decodeText(r.result));
        if (!/\{\s*(title|t)\s*:/i.test(txt)) txt = `{title: ${f.name.replace(/\.[^.]+$/, '')}}\n` + txt;
        texts[i] = txt;
        if (--left === 0) mergeFiles(texts.filter(Boolean));
      };
      r.readAsArrayBuffer(f);
    });
  }
  // Gleicher Titel schon im Liederbuch → neue Fassung übernimmt den Eintrag (ID bleibt, Programme bleiben gültig)
  function mergeFiles(texts) {
    const key = src => BT.songTitle(src).trim().toLowerCase();
    const have = new Map(LIB.map(x => [key(x.src), x]));
    const dup = texts.filter(t => have.has(key(t)) && have.get(key(t)).src !== t);
    const replace = dup.length > 0 && confirm(`${dup.length === 1 ? 'Dieses Lied ist' : 'Diese Lieder sind'} schon im Liederbuch:\n\n` +
      dup.map(t => '• ' + BT.songTitle(t)).join('\n') +
      '\n\nDurch die neue Fassung aus der Datei ersetzen?\n(OK = ersetzen, Abbrechen = zusätzlich als Kopie anlegen)');
    let firstId = null;
    for (const t of texts) {
      const o = have.get(key(t));
      let x;
      if (o && o.src === t) x = o;
      else if (o && replace) { o.src = t; x = o; }
      else { x = { id: uid(), src: t }; LIB.push(x); }
      if (!firstId) firstId = x.id;
    }
    saveLib();
    renderLibrary();
    showTab('lib');
    loadSong(firstId);
  }
  $('#fileIn').onchange = e => { addFiles(e.target.files); e.target.value = ''; };
  const left = $('#leftCol');
  const hasFiles = e => [...(e.dataTransfer.types || [])].includes('Files');
  left.addEventListener('dragover', e => { if (!hasFiles(e)) return; e.preventDefault(); left.classList.add('drop'); });
  left.addEventListener('dragleave', () => left.classList.remove('drop'));
  left.addEventListener('drop', e => { if (!hasFiles(e)) return; e.preventDefault(); left.classList.remove('drop'); addFiles(e.dataTransfer.files); });

  $('#btnBundled').onclick = () => {
    const key = src => BT.songTitle(src).toLowerCase();
    const hasMel = src => /^\s*>/m.test(src);
    const have = new Map(LIB.map(x => [key(x.src), x]));
    const bundled = window.BT_LIEDER || [];
    const add = bundled.filter(src => !have.has(key(src)));
    // Lieder, die es inzwischen mit Melodie gibt, deren Kopie im Liederbuch aber noch ohne ist
    const upd = bundled.filter(src => have.has(key(src)) && hasMel(src) && !hasMel(have.get(key(src)).src));
    let n = 0;
    if (upd.length && confirm(`${upd.length} Lieder gibt es jetzt mit Melodie:\n\n${upd.map(s => '• ' + BT.songTitle(s)).join('\n')}\n\n` +
      'Die Fassung im Liederbuch ersetzen? (Eigene Änderungen an diesen Liedern gehen dabei verloren.)')) {
      for (const src of upd) have.get(key(src)).src = src;
      n = upd.length;
    }
    for (const src of add) LIB.push({ id: uid(), src });
    if (!add.length && !n) { alert('Alle mitgelieferten Lieder sind schon im Liederbuch.'); return; }
    saveLib();
    renderLibrary();
    if (S.songId && n) { loadSong(S.songId, true); $("#editor").value = libGet(S.songId).src; }
    alert([add.length ? `${add.length} Lieder ins Liederbuch übernommen.` : '', n ? `${n} Lieder mit Melodie aktualisiert.` : ''].filter(Boolean).join('\n'));
  };

  /* ---------- Sicherung ---------- */
  $('#btnBackup').onclick = () => {
    const data = { app: 'SingSchmiede', version: 1, saved: new Date().toISOString(), lib: LIB, events: EVENTS, pause: pauseCfg };
    download(`SingSchmiede-Sicherung-${new Date().toISOString().slice(0, 10)}.json`, JSON.stringify(data, null, 1), 'application/json');
  };
  $('#backupIn').onchange = e => {
    const f = e.target.files[0];
    e.target.value = '';
    if (!f) return;
    const r = new FileReader();
    r.onload = () => {
      let d;
      try { d = JSON.parse(BT.decodeText(r.result)); } catch (err) { alert('Die Datei ist keine gültige Sicherung.'); return; }
      if (!d || d.app !== 'SingSchmiede' || !Array.isArray(d.lib)) { alert('Die Datei ist keine SingSchmiede-Sicherung.'); return; }
      let nS = 0, nE = 0;
      for (const x of d.lib) {
        if (!x || !x.id || typeof x.src !== 'string') continue;
        const o = libGet(x.id);
        if (o) o.src = x.src; else LIB.push({ id: x.id, src: x.src });
        nS++;
      }
      for (const ev of d.events || []) {
        if (!ev || !ev.id || !Array.isArray(ev.items)) continue;
        const o = EVENTS.find(x => x.id === ev.id);
        const clean = { id: ev.id, name: String(ev.name || ''), date: String(ev.date || ''), items: ev.items.filter(id => typeof id === 'string') };
        if (o) Object.assign(o, clean); else EVENTS.push(clean);
        nE++;
      }
      if (d.pause && typeof d.pause === 'object') Object.assign(pauseCfg, d.pause);
      cleanEvents();
      saveLib();
      saveEvents();
      savePause();
      loadSong(S.songId);
      alert(`Sicherung eingelesen: ${nS} Lieder, ${nE} Veranstaltungen.`);
    };
    r.readAsArrayBuffer(f);
  };

  /* ---------- Pausenbildschirm ---------- */
  function renderPauseCfg() {
    $('#pzTheme').value = pauseCfg.theme;
    $('#pzCandles').value = String(pauseCfg.candles);
    $('#pzCandles').options[0].textContent = `automatisch (${curEvent().date ? fmtDate(curEvent().date) : 'heute'}: ${BT.adventCandles(curEvent().date)})`;
    if (document.activeElement !== $('#pzMsg')) $('#pzMsg').value = pauseCfg.message;
    $('#pzProg').checked = !!pauseCfg.showProgram;
    $('#pzLogoPrev').hidden = !pauseCfg.logo;
    $('#pzLogoDel').hidden = !pauseCfg.logo;
    if (pauseCfg.logo) $('#pzLogoPrev').src = pauseCfg.logo;
  }
  function pauseChanged() {
    if (!savePause()) alert('Der Speicher des Browsers ist voll – bitte ein kleineres Logo wählen.');
    renderPauseCfg();
    sendEvent();
  }
  $('#pzTheme').onchange = e => { pauseCfg.theme = e.target.value; pauseChanged(); };
  $('#pzCandles').onchange = e => { pauseCfg.candles = e.target.value === 'auto' ? 'auto' : +e.target.value; pauseChanged(); };
  $('#pzMsg').addEventListener('input', e => { pauseCfg.message = e.target.value; pauseChanged(); });
  $('#pzProg').onchange = e => { pauseCfg.showProgram = e.target.checked; pauseChanged(); };
  $('#pzLogoDel').onclick = () => { pauseCfg.logo = null; pauseChanged(); };
  $('#pzLogo').onchange = e => {
    const f = e.target.files[0];
    e.target.value = '';
    if (!f) return;
    const url = URL.createObjectURL(f), img = new Image();
    img.onload = () => {
      const sc = Math.min(1, 600 / Math.max(img.width || 600, img.height || 600));
      const c = document.createElement('canvas');
      c.width = Math.max(1, Math.round((img.width || 600) * sc));
      c.height = Math.max(1, Math.round((img.height || 600) * sc));
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      let d = c.toDataURL('image/png');
      if (d.length > 500000) d = c.toDataURL('image/webp', 0.85);
      URL.revokeObjectURL(url);
      pauseCfg.logo = d;
      pauseChanged();
    };
    img.onerror = () => { URL.revokeObjectURL(url); alert('Das Bild konnte nicht gelesen werden.'); };
    img.src = url;
  };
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
      const item = libGet(S.songId);
      if (!item) return;
      item.src = $('#editor').value;
      saveLib();
      loadSong(S.songId, true);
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
  $('#optBacking').onchange = e => { if (e.target.checked !== S.opts.backing) A.backing(); };
  $('#optMusic').onchange = e => { if (e.target.checked !== S.opts.music) A.music(); };
  $('#bkStyle').value = bkCfg.style;
  $('#bkStyle').onchange = e => { bkCfg.style = e.target.value; if (S.opts.music) { bk.setStyle(bkCfg.style); bk.sync(S); } saveBk(); bkHint(); };
  $('#bkSound').value = bkCfg.sound;
  $('#bkVol').value = bkCfg.volume;
  $('#bkSound').onchange = e => { bkCfg.sound = e.target.value; bk.setSound(bkCfg.sound); saveBk(); };
  $('#bkVol').oninput = e => { bkCfg.volume = +e.target.value; bk.setVolume(bkCfg.volume / 100); saveBk(); };
  $('#bkOut').onchange = e => {
    bkCfg.out = e.target.value;
    saveBk();
    bk.setOutput(bkCfg.out && midi ? midi.outputs.get(bkCfg.out) : null);
    bk.setSound(bkCfg.sound);
    bk.setVolume(bkCfg.volume / 100);
  };
  $('#optLoop').onchange = e => { if (e.target.checked !== S.opts.loop) A.loop(); };
  $('#optBlack').onchange = e => { if (e.target.checked !== S.opts.blackout) A.blackout(); };

  /* ---------- Tastatur ---------- */
  const KEYMAP = {
    ' ': 'playPause', ArrowRight: 'nextLine', PageDown: 'nextLine', ArrowLeft: 'prevLine', PageUp: 'prevLine',
    ArrowDown: 'nextSection', ArrowUp: 'prevSection', Home: 'songStart', r: 'restartLine',
    '+': 'tempoUp', '=': 'tempoUp', '-': 'tempoDown', t: 'tap', l: 'loop', b: 'blackout',
    e: 'countIn', k: 'click', w: 'pauseScreen', n: 'nextSong', p: 'prevSong', i: 'backing', m: 'music'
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
    ['W', 'Pausenbild'], ['E / K', 'Einzählen / Klick beim Einzählen'], ['I', 'Begleitung an/aus'], ['M', 'Musik an/aus'],
    ['N / P', 'Nächstes / voriges Lied']
  ].map(([k, v]) => `<tr><td><kbd>${k}</kbd></td><td>${v}</td></tr>`).join('');

  /* ---------- Bildschirme ---------- */
  let screenList = null;
  const wins = {};
  const SCR_SEL = { sing: '#scrSing', guitar: '#scrGuitar', piano: '#scrPiano' };
  const scrKey = s => `${s.label || ''}|${s.left},${s.top},${s.width}x${s.height}`;
  const scrSaved = LS.get('screens', {});   // gewählter Bildschirm je Ansicht, über Neustarts hinweg
  function fillScreens() {
    const opts = '<option value="">Normales Fenster</option>' + (screenList || []).map((s, i) =>
      `<option value="${i}">${esc(s.label || 'Bildschirm ' + (i + 1))} – ${s.width}×${s.height}${s.isPrimary ? ' (Haupt)' : ''}</option>`
    ).join('');
    const others = (screenList || []).map((s, i) => (s.isPrimary ? -1 : i)).filter(i => i >= 0);
    Object.entries(SCR_SEL).forEach(([mode, id], n) => {
      const sel = $(id), prev = sel.value;
      sel.innerHTML = opts;
      if (!screenList) { sel.value = ''; return; }
      const saved = scrSaved[mode];
      const si = saved === '' ? -2 : screenList.findIndex(x => scrKey(x) === saved);
      sel.value = si === -2 ? '' : si >= 0 ? String(si)
        : prev && screenList[+prev] ? prev : (others[n] != null ? String(others[n]) : '');
    });
  }
  Object.entries(SCR_SEL).forEach(([mode, id]) => $(id).addEventListener('change', e => {
    const s = screenList && screenList[+e.target.value];
    scrSaved[mode] = e.target.value === '' || !s ? '' : scrKey(s);
    LS.set('screens', scrSaved);
  }));
  fillScreens();
  async function detectScreens(quiet) {
    if (!('getScreenDetails' in window)) {
      if (!quiet) alert('Dieser Browser kann Bildschirme nicht automatisch zuordnen (Chrome oder Edge nötig).\nFenster einfach auf den Bildschirm ziehen und dort klicken → Vollbild.');
      return;
    }
    try {
      const d = await window.getScreenDetails();
      screenList = d.screens;
      d.addEventListener('screenschange', () => { screenList = d.screens; fillScreens(); });
      fillScreens();
    } catch (e) {
      if (!quiet) alert('Zugriff auf die Bildschirm-Anordnung wurde nicht erlaubt.\nIn der Adresszeile auf das Symbol links klicken und „Fensterverwaltung“ erlauben.');
    }
  }
  $('#btnScreens').onclick = () => detectScreens(false);
  // Wurde der Zugriff schon einmal erlaubt, die Bildschirme beim Start gleich wieder erkennen
  if (navigator.permissions && 'getScreenDetails' in window) {
    navigator.permissions.query({ name: 'window-management' })
      .then(p => { if (p.state === 'granted') detectScreens(true); })
      .catch(() => {});
  }
  function openView(mode) {
    const sel = $(SCR_SEL[mode]).value;
    const s = sel !== '' && screenList ? screenList[+sel] : null;
    // Auf einem gewählten Bildschirm: Fenster über den ganzen Bildschirm und – wo der Browser es kann – direkt
    // im Vollbild öffnen. Sonst schaltet die Anzeige selbst um bzw. beim ersten Klick/Tastendruck.
    const f = s ? `popup,fullscreen,left=${s.left},top=${s.top},width=${s.width},height=${s.height}`
      : 'popup=yes,width=1280,height=720';
    if (wins[mode] && !wins[mode].closed) wins[mode].close();
    const w = window.open('view.html?mode=' + mode + (s ? '&fs=1' : ''), 'bt_' + mode, f);
    if (!w) { alert('Das Fenster wurde blockiert – bitte Popups für diese Seite erlauben.'); return; }
    if (s) { try { w.moveTo(s.left, s.top); w.resizeTo(s.width, s.height); } catch (e) { /* egal */ } }
    wins[mode] = w;
    targets.add(w);
  }
  $('#openSing').onclick = () => openView('sing');
  $('#openGuitar').onclick = () => openView('guitar');
  $('#openPiano').onclick = () => openView('piano');
  $('#pvInstr').value = LS.get('pvInstr', 'guitar');
  const setPvInstr = m => { $('#pvGuitar').src = `view.html?mode=${m}&preview=1`; LS.set('pvInstr', m); };
  if ($('#pvInstr').value !== 'guitar') setPvInstr($('#pvInstr').value);
  $('#pvInstr').onchange = e => setPvInstr(e.target.value);

  /* ---------- Vorschau-Skalierung ---------- */
  const ro = new ResizeObserver(entries => {
    for (const en of entries) {
      const f = en.target.querySelector('iframe');
      f.style.transform = `scale(${en.contentRect.width / 1280})`;
    }
  });
  document.querySelectorAll('.pvbox').forEach(b => ro.observe(b));

  /* ---------- MIDI-Ausgabe (Keyboard / Synthesizer für Begleitung und Musik) ---------- */
  let midi = null;
  function attachMidi() {
    const outs = [...midi.outputs.values()];
    $('#midiDevs').textContent = outs.length ? 'Ausgänge: ' + outs.map(o => o.name).join(', ') : 'Kein MIDI-Ausgang gefunden – Keyboard anstecken.';
    const sel = $('#bkOut');
    sel.innerHTML = '<option value="">Lautsprecher (eingebauter Klang)</option>' +
      outs.map(o => `<option value="${esc(o.id)}">MIDI: ${esc(o.name)}</option>`).join('');
    const o = bkCfg.out && midi.outputs.get(bkCfg.out);
    sel.value = o ? bkCfg.out : '';
    bk.setOutput(o || null);
    bk.setSound(bkCfg.sound);
    bk.setVolume(bkCfg.volume / 100);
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
  if (LS.get('midiOn', false) && navigator.requestMIDIAccess) $('#btnMidi').click();

  /* ---------- Start ---------- */
  ['#pvSing', '#pvGuitar'].forEach(id => {
    const f = $(id);
    f.addEventListener('load', () => targets.add(f.contentWindow));
  });
  window.BT_STATE = S; // zur Fehlersuche in der Konsole
  loadSong(lastCur.songId, false, S.plPos);
})();
