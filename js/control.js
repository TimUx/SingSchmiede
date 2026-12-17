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
  // Jede Änderung: im Browser speichern und (falls verbunden) gleich auch im Datenordner
  const saveLib = () => { const ok = LS.set('lib', LIB); dataChanged(); return ok; };
  const saveEvents = () => { const ok = LS.set('events', EVENTS); dataChanged(); return ok; };
  const PAUSE_DEFAULT = { theme: 'advent', candles: 'auto', message: 'Gleich geht\'s weiter …', showProgram: true, logo: null };
  const pauseCfg = Object.assign({}, PAUSE_DEFAULT, LS.get('pause', {}));
  const savePause = () => { const ok = LS.set('pause', pauseCfg); dataChanged(); return ok; };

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
  const seen = {};   // letzte Rückmeldung je Anzeige (sing/guitar/piano) – für die Anzeige „verbunden“
  const saveOpts = () => { LS.set('opts', { countIn: S.opts.countIn, click: S.opts.click }); dataChanged(); };

  /* ---------- Datenordner (z. B. SingSchmiede-Ordner auf dem USB-Stick) ----------
     Liederbuch, Veranstaltungen und Einstellungen liegen in daten/singschmiede.json, Lieder aus
     lieder-privat/ werden automatisch übernommen und beim Bearbeiten dorthin zurückgeschrieben.
     Der Browser-Speicher bleibt als Zwischenspeicher, falls der Ordner gerade nicht verbunden ist. */
  const FD = BT.createFolder();
  const DATA_FILE = 'daten/singschmiede.json', BACKUP_DIR = 'daten/sicherungen', PRIV_DIR = 'lieder-privat';
  const SONG_EXT = /\.(cho|chopro|chordpro|crd|pro|txt)$/i;
  let fdState = 'none', fdTimer = null, fdBusy = false, fdErr = '', fdSavedAt = null, backupDay = '';
  const two = n => String(n).padStart(2, '0');
  const localDay = (d = new Date()) => `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`;
  const hhmm = (d = new Date()) => `${two(d.getHours())}:${two(d.getMinutes())}`;

  function snapshot() {
    return {
      app: 'SingSchmiede', version: 1, saved: new Date().toISOString(), lib: LIB, events: EVENTS, pause: pauseCfg,
      settings: { opts: { countIn: S.opts.countIn, click: S.opts.click }, backing: { style: bkCfg.style, sound: bkCfg.sound, volume: bkCfg.volume } }
    };
  }
  function dataChanged() {
    LS.set('dirty', true);
    if (fdState === 'ready') { clearTimeout(fdTimer); fdTimer = setTimeout(fdSave, 800); }
    setStat();
  }
  async function fdSave() {
    if (fdState !== 'ready') return;
    if (fdBusy) { clearTimeout(fdTimer); fdTimer = setTimeout(fdSave, 400); return; }
    fdBusy = true;
    setStat();
    try {
      await dailyBackup();
      const d = snapshot();
      await FD.write(DATA_FILE, JSON.stringify(d, null, 1));
      LS.set('fileStamp', d.saved);
      LS.set('dirty', false);
      fdErr = '';
      fdSavedAt = new Date();
    } catch (e) { fdErr = (e && e.message) || String(e); }
    fdBusy = false;
    setStat();
  }
  // Einmal am Tag den bisherigen Stand nach daten/sicherungen/ kopieren; die letzten 14 bleiben
  async function dailyBackup() {
    const day = localDay();
    if (backupDay === day) return;
    const p = `${BACKUP_DIR}/singschmiede-${day}.json`;
    if (!(await FD.read(p))) {
      const cur = await FD.read(DATA_FILE);
      if (cur) await FD.write(p, BT.decodeText(cur.buf));
    }
    const all = (await FD.list(BACKUP_DIR)).filter(f => /^singschmiede-\d{4}-\d\d-\d\d.*\.json$/.test(f.name));
    for (const f of all.slice(0, Math.max(0, all.length - 14))) await FD.remove(f.path);
    backupDay = day;
  }
  const backupWrite = (tag, data) =>
    FD.write(`${BACKUP_DIR}/singschmiede-${localDay()}-${tag}-${hhmm().replace(':', '')}.json`, JSON.stringify(data, null, 1));

  // Stand aus der Datei übernehmen (ersetzt den Stand im Browser)
  function adopt(d) {
    const lib = d.lib.filter(x => x && x.id && typeof x.src === 'string');
    LIB = lib.length ? lib : [{ id: uid(), src: BT.EXAMPLE_SONG }];
    EVENTS = (d.events || []).filter(ev => ev && ev.id && Array.isArray(ev.items)).map(ev => ({
      id: ev.id, name: String(ev.name || ''), date: String(ev.date || ''), items: ev.items.filter(id => typeof id === 'string')
    }));
    if (!EVENTS.length) EVENTS = [{ id: uid(), name: 'Meine Veranstaltung', date: '', items: [] }];
    cleanEvents();
    if (d.pause && typeof d.pause === 'object') Object.assign(pauseCfg, PAUSE_DEFAULT, d.pause);
    const st = d.settings || {};
    if (st.opts) { S.opts.countIn = st.opts.countIn !== false; S.opts.click = !!st.opts.click; }
    if (st.backing) {
      Object.assign(bkCfg, st.backing);
      bk.setSound(bkCfg.sound); bk.setVolume(bkCfg.volume / 100);
      $('#bkStyle').value = bkCfg.style; $('#bkSound').value = bkCfg.sound; $('#bkVol').value = bkCfg.volume;
    }
    LS.set('lib', LIB); LS.set('events', EVENTS); LS.set('pause', pauseCfg);
    LS.set('opts', { countIn: S.opts.countIn, click: S.opts.click }); LS.set('backing', bkCfg);
    if (!EVENTS.some(e => e.id === S.eventId)) { S.eventId = EVENTS[0].id; LS.set('eventId', S.eventId); }
    const items = curEvent().items;
    if (libGet(S.songId)) loadSong(S.songId, false, items.indexOf(S.songId));
    else loadSong(items[0] || LIB[0].id, false, items.length ? 0 : -1);
  }

  async function fdSync() {
    fdBusy = true;
    setStat();
    try {
      const f = await FD.read(DATA_FILE);
      let d = null;
      if (f) { try { d = JSON.parse(BT.decodeText(f.buf)); } catch (e) { d = null; } }
      const valid = !!d && d.app === 'SingSchmiede' && Array.isArray(d.lib);
      if (f && !valid) await backupWrite('defekt', { raw: BT.decodeText(f.buf) });
      if (valid && d.saved !== LS.get('fileStamp', null)) {
        let take = true;
        const dirty = LS.get('dirty', false);
        if (dirty) {
          take = confirm(`Im Datenordner liegt ein anderer Stand (gespeichert ${new Date(d.saved).toLocaleString('de-DE')}), ` +
            'und auch hier im Browser gibt es Änderungen, die noch nicht dort gespeichert sind.\n\n' +
            'OK = Stand aus dem Datenordner übernehmen\nAbbrechen = Stand aus diesem Browser in den Datenordner schreiben\n\n' +
            'Der andere Stand wird in daten/sicherungen/ aufgehoben.');
        }
        const here = snapshot();
        // Nur bei echtem Konflikt aufheben – ohne Änderungen entspricht der Browser-Stand einem früheren Stand der Datei
        if (dirty && JSON.stringify({ l: here.lib, e: here.events }) !== JSON.stringify({ l: d.lib, e: d.events }))
          await backupWrite(take ? 'browser' : 'ordner', take ? here : d);
        if (take) { adopt(d); LS.set('fileStamp', d.saved); LS.set('dirty', false); }
      }
      fdBusy = false;
      await syncPrivate();
      if (!valid || LS.get('dirty', false)) await fdSave();
      else fdSavedAt = fdSavedAt || new Date(d.saved);
    } catch (e) { fdErr = (e && e.message) || String(e); }
    fdBusy = false;
    setStat();
  }

  // Lieder aus lieder-privat/ übernehmen: neue Dateien hinzufügen, geänderte Dateien aktualisieren
  function prepText(name, buf) {
    let txt = BT.convertChordsOverLyrics(BT.decodeText(buf));
    if (!/\{\s*(title|t)\s*:/i.test(txt)) txt = `{title: ${name.replace(/\.[^.]+$/, '')}}\n` + txt;
    return txt;
  }
  const titleKey = src => BT.songTitle(src).trim().toLowerCase();
  async function syncPrivate() {
    if (fdState !== 'ready') return;
    const files = (await FD.list(PRIV_DIR)).filter(f => SONG_EXT.test(f.name));
    let n = 0, cur = false;
    for (const f of files) {
      let x = LIB.find(o => o.file === f.path);
      if (x && x.fileMod === f.lastModified) continue;
      const txt = prepText(f.name, await f.file.arrayBuffer());
      if (!x) x = LIB.find(o => !o.file && titleKey(o.src) === titleKey(txt));
      if (!x) { x = { id: uid(), src: txt }; LIB.push(x); }
      else x.src = txt;
      x.file = f.path;
      x.fileMod = f.lastModified;
      n++;
      if (x.id === S.songId) cur = true;
    }
    if (!n) return;
    saveLib();
    renderLibrary();
    renderProgram();
    if (cur) { loadSong(S.songId, true); if (document.activeElement !== $('#editor')) $('#editor').value = libGet(S.songId).src; }
  }
  // Bearbeitete Lieder aus lieder-privat/ dorthin zurückschreiben
  async function writeSongFile(x) {
    if (!x.file || fdState !== 'ready') return;
    try { x.fileMod = await FD.write(x.file, x.src); LS.set('lib', LIB); } catch (e) { fdErr = (e && e.message) || String(e); setStat(); }
  }
  let lastFocusSync = 0;
  window.addEventListener('focus', () => {
    if (fdState !== 'ready' || Date.now() - lastFocusSync < 2000) return;
    lastFocusSync = Date.now();
    syncPrivate().catch(() => {});
  });

  function setStat() {
    const el = $('#dataStat');
    if (!el) return;
    let cls = 'ok', txt, tip;
    if (!FD.supported) {
      cls = 'warn'; txt = '⚠ Nur im Browser';
      tip = 'Dieser Browser kann nicht in einen Ordner speichern. Chrome oder Edge verwenden – oder regelmäßig „Sicherung speichern“.';
    } else if (fdState === 'none') {
      cls = 'warn'; txt = '💾 Datenordner wählen';
      tip = 'Die Daten liegen bisher nur im Browser dieses Rechners. Klicken und den SingSchmiede-Ordner wählen (z. B. auf dem USB-Stick).';
    } else if (fdState === 'prompt') {
      cls = 'warn'; txt = '💾 Datenordner verbinden';
      tip = `Ordner „${FD.name}“ – klicken, um ihn wieder zu verbinden (der Browser fragt einmal nach).`;
    } else if (fdErr) {
      cls = 'err'; txt = '⚠ Nicht gespeichert';
      tip = `Speichern im Ordner „${FD.name}“ ist fehlgeschlagen: ${fdErr}\nKlicken für einen neuen Versuch.`;
    } else if (fdBusy || LS.get('dirty', false)) {
      txt = '💾 speichert …'; tip = `Ordner „${FD.name}“`;
    } else {
      txt = '✓ Gespeichert' + (fdSavedAt ? ' ' + hhmm(fdSavedAt) : '');
      tip = `Alles wird automatisch im Ordner „${FD.name}/daten“ gespeichert; Lieder aus „${PRIV_DIR}“ werden übernommen.\nKlicken, um einen anderen Ordner zu wählen.`;
    }
    el.className = 'stat ' + cls;
    el.textContent = txt;
    el.title = tip;
  }
  async function fdChoose() {
    try { await FD.choose(); } catch (e) {
      if (!e || e.name !== 'AbortError') alert('Der Ordner konnte nicht geöffnet werden: ' + ((e && e.message) || e));
      return;
    }
    if (!(await FD.has('index.html')) && !(await FD.has('daten')) &&
      !confirm(`Im Ordner „${FD.name}“ liegt keine SingSchmiede.\nTrotzdem als Datenordner verwenden?\n\n(Gedacht ist der SingSchmiede-Ordner selbst – darin entstehen „daten“ und „lieder-privat“.)`)) {
      await FD.forget(); fdState = 'none'; setStat(); return;
    }
    fdState = 'ready';
    fdErr = '';
    await fdSync();
  }
  async function fdReconnect() {
    if (await FD.reconnect()) { fdState = 'ready'; fdErr = ''; await fdSync(); } else setStat();
  }
  $('#dataStat').onclick = () => {
    if (!FD.supported) return alert($('#dataStat').title);
    if (fdState === 'none') return fdChoose();
    if (fdState === 'prompt') return fdReconnect();
    if (fdErr) { fdErr = ''; return fdSync(); }
    if (confirm(`Datenordner: „${FD.name}“.\n\nEinen anderen Ordner wählen?`)) fdChoose();
  };
  // Beim Start: gemerkten Ordner wieder verbinden – oder einmal fragen
  function startFolder() {
    setStat();
    if (!FD.supported) return;
    FD.restore().then(s => {
      fdState = s;
      setStat();
      if (s === 'ready') return fdSync();
      const dlg = $('#dlgFolder');
      if (s === 'prompt') {
        $('#dlgFolderText').textContent = `Der Datenordner „${FD.name}“ ist noch nicht verbunden. Der Browser fragt einmal nach, ob SingSchmiede ihn verwenden darf.`;
        $('#dlgFolderOk').textContent = 'Verbinden';
      } else if (LS.get('folderAsked', false)) return;
      LS.set('folderAsked', true);
      dlg.showModal();
    }).catch(() => {});
  }
  $('#dlgFolderOk').onclick = () => { $('#dlgFolder').close(); fdState === 'prompt' ? fdReconnect() : fdChoose(); };
  $('#dlgFolderLater').onclick = () => $('#dlgFolder').close();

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
      if (m.mode && !m.preview) { seen[m.mode] = Date.now(); updateScreenPills(); }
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
    updateSongNav();
    $('#progInfo').textContent = ev.items.length ? `${ev.items.length} Lieder · ca. ${Math.max(1, Math.round(total / 60))} Minuten Musik` : '';
    renderPauseCfg();
  }
  function programChanged() { saveEvents(); saveCur(); renderProgram(); renderLibrary(); sendEvent(); }

  $('#progList').addEventListener('click', e => {
    const ev = curEvent();
    const rm = e.target.closest('[data-rm]');
    if (rm) {
      const i = +rm.dataset.rm, id = ev.items[i], wasCur = S.plPos === i;
      ev.items.splice(i, 1);
      if (wasCur) S.plPos = -1; else if (S.plPos > i) S.plPos--;
      programChanged();
      return toast(`„${BT.songTitle(libGet(id).src)}“ aus dem Programm entfernt.`, () => {
        if (!EVENTS.includes(ev) || !libGet(id)) return;
        ev.items.splice(Math.min(i, ev.items.length), 0, id);
        if (ev === curEvent()) { if (wasCur) S.plPos = i; else if (S.plPos >= i) S.plPos++; }
        programChanged();
      });
    }
    const li = e.target.closest('li[data-i]');
    if (li && +li.dataset.i !== S.plPos && okToSwitch(ev.items[+li.dataset.i])) loadSong(ev.items[+li.dataset.i], false, +li.dataset.i);
  });
  let dragFrom = null;
  const progLis = () => document.querySelectorAll('#progList li');
  $('#progList').addEventListener('dragstart', e => {
    if (document.body.classList.contains('live')) { e.preventDefault(); return; }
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
  function renameEvent(def) {
    const ev = curEvent();
    const n = prompt('Name der Veranstaltung:', def != null ? def : ev.name || '');
    if (n == null) return;
    ev.name = n.trim() || ev.name;
    saveEvents(); renderEvents(); sendEvent();
  }
  $('#evRename').onclick = () => renameEvent();
  $('#evDate').addEventListener('change', e => { curEvent().date = e.target.value; saveEvents(); renderEvents(); renderPauseCfg(); sendEvent(); });
  $('#evNew').onclick = () => {
    const ev = { id: uid(), name: 'Neue Veranstaltung', date: '', items: [] };
    EVENTS.push(ev);
    switchEvent(ev.id);
    renameEvent('');
  };
  $('#evCopy').onclick = () => {
    const src = curEvent();
    const ev = { id: uid(), name: (src.name || 'Veranstaltung') + ' (Kopie)', date: '', items: [...src.items] };
    EVENTS.push(ev);
    switchEvent(ev.id);
    renameEvent();
  };
  $('#evDel').onclick = () => {
    if (EVENTS.length < 2) { alert('Die letzte Veranstaltung kann nicht gelöscht werden.'); return; }
    const ev = curEvent(), at = EVENTS.indexOf(ev);
    EVENTS = EVENTS.filter(e => e !== ev);
    switchEvent(EVENTS[0].id);
    toast(`Veranstaltung „${ev.name || 'Ohne Namen'}“ gelöscht. Die Lieder bleiben im Liederbuch.`, () => {
      EVENTS.splice(Math.min(at, EVENTS.length), 0, ev);
      cleanEvents();
      switchEvent(ev.id);
    });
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
    if (li && li.dataset.id !== S.songId && okToSwitch(li.dataset.id)) loadSong(li.dataset.id);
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
    const libAt = LIB.indexOf(x);
    const uses = EVENTS.map(ev => [ev, ev.items.map((id, i) => (id === x.id ? i : -1)).filter(i => i >= 0)]).filter(u => u[1].length);
    LIB = LIB.filter(o => o.id !== x.id);
    if (x.file && fdState === 'ready') FD.remove(x.file).catch(() => {});
    toast(`„${BT.songTitle(x.src)}“ gelöscht` + (uses.length ? ` – auch aus ${uses.length} Programm${uses.length > 1 ? 'en' : ''}` : '') +
      (x.file ? ` und die Datei ${x.file}` : '') + '.', () => {
      LIB.splice(Math.min(libAt, LIB.length), 0, x);
      for (const [ev, idx] of uses) if (EVENTS.includes(ev)) for (const i of idx) ev.items.splice(Math.min(i, ev.items.length), 0, x.id);
      saveLib(); saveEvents();
      writeSongFile(x);
      loadSong(x.id);
    });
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
        texts[i] = prepText(f.name, r.result);
        if (--left === 0) mergeFiles(texts.filter(Boolean));
      };
      r.readAsArrayBuffer(f);
    });
  }
  // Gleicher Titel schon im Liederbuch → neue Fassung übernimmt den Eintrag (ID bleibt, Programme bleiben gültig)
  function mergeFiles(texts) {
    const key = titleKey;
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
      else if (o && replace) { o.src = t; x = o; writeSongFile(o); }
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
    const data = snapshot();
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
      writeSongFile(item);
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

  /* ---------- Live-Schutz, Liedwechsel, Rückgängig ---------- */
  // Läuft gerade ein Lied, wechselt ein versehentlicher Klick nicht sofort Beamer und Musik
  function okToSwitch(id) {
    if (!S.playing) return true;
    const x = libGet(id);
    return confirm(`„${S.song.title}“ läuft gerade.\n\nWirklich zu „${x ? BT.songTitle(x.src) : 'einem anderen Lied'}“ wechseln?`);
  }
  function updateSongNav() {
    const it = curEvent().items, i = S.plPos;
    const nx = i >= 0 && it[i + 1] ? libGet(it[i + 1]) : null;
    $('#nextInfo').innerHTML = i < 0 ? '<span class="muted">Lied ist nicht im Programm</span>'
      : nx ? `<span class="muted">Als Nächstes:</span> ${esc(BT.songTitle(nx.src))}`
        : '<span class="muted">Letztes Lied im Programm</span>';
    $('#btnPrevSong').disabled = !(i > 0);
    $('#btnNextSong').disabled = !nx;
  }
  let toastTimer = null, toastUndo = null;
  function toast(msg, undo) {
    const el = $('#toast');
    $('#toastMsg').textContent = msg;
    $('#toastUndo').hidden = !undo;
    toastUndo = undo || null;
    el.classList.add('on');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { el.classList.remove('on'); toastUndo = null; }, undo ? 10000 : 4000);
  }
  $('#toastUndo').onclick = () => {
    const f = toastUndo;
    toastUndo = null;
    $('#toast').classList.remove('on');
    if (f) f();
  };

  // Vorbereiten ↔ Live: im Live-Betrieb ist alles ausgeblendet, was das laufende Programm verändern kann
  function setUiMode(m) {
    const live = m === 'live';
    document.body.classList.toggle('live', live);
    $('#modePrep').classList.toggle('on', !live);
    $('#modeLive').classList.toggle('on', live);
    LS.set('ui', live ? 'live' : 'prep');
    if (live && document.activeElement && document.activeElement.blur) document.activeElement.blur();
    if (live) showTab('prog');
  }
  $('#modePrep').onclick = () => setUiMode('prep');
  $('#modeLive').onclick = () => setUiMode('live');

  // Anzeigen in der Kopfzeile: grün = Fenster offen und verbunden, Klick öffnet es
  const SCR_NAMES = { sing: 'Beamer', guitar: 'Gitarre', piano: 'Klavier' };
  function updateScreenPills() {
    document.querySelectorAll('#scrPills [data-scr]').forEach(b => {
      const m = b.dataset.scr, on = Date.now() - (seen[m] || 0) < 5000;
      b.classList.toggle('on', on);
      b.title = on ? `${SCR_NAMES[m]}-Anzeige ist offen und verbunden` : `${SCR_NAMES[m]}-Anzeige ist nicht offen – klicken zum Öffnen`;
    });
  }
  setInterval(updateScreenPills, 1000);
  $('#scrPills').addEventListener('click', e => {
    const b = e.target.closest('[data-scr]');
    if (b && !b.classList.contains('on')) openView(b.dataset.scr);
  });

  // „Mehr“-Menüs schließen, sobald etwas darin gewählt wurde oder woanders geklickt wird
  document.addEventListener('click', e => {
    document.querySelectorAll('details.menu[open]').forEach(d => {
      if (!d.contains(e.target) || e.target.closest('.menu-pop button, .menu-pop label')) d.open = false;
    });
  });
  const showHelp = () => { if (!$('#dlgHelp').open) $('#dlgHelp').showModal(); };
  $('#btnHelp').onclick = showHelp;
  // Menü über der linken Spalte öffnen (die Spalte scrollt und würde es sonst abschneiden)
  document.querySelectorAll('details.menu').forEach(d => d.addEventListener('toggle', () => {
    if (!d.open) return;
    const r = d.querySelector('summary').getBoundingClientRect(), pop = d.querySelector('.menu-pop');
    pop.style.left = Math.min(r.left, innerWidth - pop.offsetWidth - 8) + 'px';
    pop.style.top = Math.max(8, r.top - pop.offsetHeight - 4) + 'px';
  }));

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
    if (key === 'F1' || key === '?') { showHelp(); return true; }
    if (/^[1-9]$/.test(key)) { doAction('section' + (+key - 1)); return true; }
    if (KEYMAP[key]) { doAction(KEYMAP[key]); return true; }
    return false;
  }
  document.addEventListener('keydown', e => {
    const t = e.target, tag = t.tagName;
    if (tag === 'TEXTAREA' || tag === 'SELECT' || (tag === 'INPUT' && t.type !== 'checkbox')) return;
    if (document.querySelector('dialog[open]')) return;
    if (handleKey({ key: e.key, ctrl: e.ctrlKey, alt: e.altKey, meta: e.metaKey })) e.preventDefault();
  });
  $('#keyTable').innerHTML = [
    ['Leertaste', 'Start / Pause'], ['→ / Bild↓', 'Nächste Zeile'], ['← / Bild↑', 'Zeile zurück'],
    ['↓ / ↑', 'Abschnitt vor / zurück'], ['1 – 9', 'Abschnitt direkt'], ['R', 'Zeile neu'], ['Pos1', 'Zum Anfang'],
    ['+ / −', 'Tempo'], ['T', 'Tap-Tempo'], ['L', 'Abschnitt wiederholen'], ['B', 'Beamer schwarz'],
    ['W', 'Pausenbild'], ['E / K', 'Einzählen / Klick beim Einzählen'], ['I', 'Begleitung an/aus'], ['M', 'Musik an/aus'],
    ['N / P', 'Nächstes / voriges Lied'], ['F1 / ?', 'Diese Hilfe']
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
  setUiMode(LS.get('ui', 'prep'));
  loadSong(lastCur.songId, false, S.plPos);
  startFolder();
})();
