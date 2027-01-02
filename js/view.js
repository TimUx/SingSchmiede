/* SingSchmiede – Anzeige (Gesang für Beamer, Gitarre oder Klavier für Bühnenmonitore) */
(function () {
  'use strict';
  const P = new URLSearchParams(location.search);
  const MODE = ['guitar', 'piano'].includes(P.get('mode')) ? P.get('mode') : 'sing';
  const INSTR = MODE !== 'sing';  // Instrumenten-Monitor (Gitarre oder Klavier)
  const PREVIEW = P.has('preview');
  const $ = id => document.getElementById(id);
  const esc = BT.esc;
  document.body.classList.add('mode-' + MODE);
  if (PREVIEW) document.body.classList.add('preview');
  if (INSTR) document.body.classList.add('mode-instr');
  document.title = { sing: 'Gesang', guitar: 'Gitarre', piano: 'Klavier' }[MODE] + ' – SingSchmiede';

  /* ---------- Verbindung zum Steuerpult ---------- */
  const host = () => window.opener || (window.parent !== window ? window.parent : null);
  const send = m => { try { const h = host(); if (h) h.postMessage(m, '*'); } catch (e) { /* weg */ } };
  let song = null, st = null, ev = null;
  window.addEventListener('message', e => {
    const m = e.data || {};
    if (m.type === 'song' && m.song) { song = MODE === 'piano' ? BT.concertSong(m.song) : m.song; onSong(); }
    else if (m.type === 'state' && m.state) st = m.state;
    else if (m.type === 'event' && m.event) { ev = m.event; curIdx = -99; pauseKey = ''; }
  });

  /* ---------- Programm-Hilfen ---------- */
  // Hat das aktuelle Lied schon angefangen? Dann ist das nächste Lied im Programm das kommende.
  const started = () => !!st && (st.playing || st.anchorBeat > 0.01);
  const nextItem = () => (ev && ev.pos >= 0 ? ev.items[ev.pos + 1] || null : null);
  function upcomingIndex() {
    if (!ev || !ev.items.length) return -1;
    if (ev.pos < 0) return -1;
    return started() ? ev.pos + 1 : ev.pos;
  }
  send({ type: 'hello', mode: MODE, preview: PREVIEW });
  setInterval(() => send({ type: song ? 'ping' : 'hello', mode: MODE, preview: PREVIEW }), 2000);

  /* ---------- Vollbild & Tasten ---------- */
  function toggleFS() {
    if (document.fullscreenElement) document.exitFullscreen();
    else document.documentElement.requestFullscreen().catch(() => {});
  }
  // Auf einem gewählten Bildschirm geöffnet (fs=1): gleich ins Vollbild – klappt, wenn der Browser es erlaubt
  // (Vollbild-Popups bzw. „Automatischer Vollbildmodus“). Sonst bleibt der Hinweis stehen, bis jemand klickt
  // oder eine Taste drückt (auch der Presenter).
  const WANT_FS = P.get('fs') === '1';
  const enterFS = () => { if (!document.fullscreenElement) document.documentElement.requestFullscreen().catch(() => {}); };
  if (!PREVIEW) {
    document.addEventListener('click', toggleFS);
    const hint = $('fsHint');
    hint.classList.add('on');
    if (WANT_FS) {
      hint.classList.add('big');
      enterFS();
      document.addEventListener('keydown', enterFS, { capture: true });
    } else setTimeout(() => hint.classList.remove('on'), 6000);
    document.addEventListener('fullscreenchange', () => hint.classList.toggle('on', WANT_FS && !document.fullscreenElement));
    let mt = null;
    document.addEventListener('mousemove', () => {
      document.body.classList.remove('nocursor');
      clearTimeout(mt);
      mt = setTimeout(() => document.body.classList.add('nocursor'), 2500);
    });
  }
  document.addEventListener('keydown', e => {
    if (e.key === 'F11') return;
    if ((e.key === 'f' || e.key === 'F') && !e.ctrlKey) { if (!(WANT_FS && !document.fullscreenElement)) toggleFS(); e.preventDefault(); return; }
    send({ type: 'key', key: e.key, ctrl: e.ctrlKey, alt: e.altKey, meta: e.metaKey });
    if (e.key === ' ' || e.key.startsWith('Arrow') || e.key.startsWith('Page')) e.preventDefault();
  });

  /* ---------- Song wechselt ---------- */
  let curIdx = -99, evIdx = -99, lineEls = [], chordEls = [], words = [], dots = [], strumEls = [], strumKey = '';
  let structEls = [], needle = null, secIdx = -99, lastCount = -1, pauseKey = '';
  let melEls = {}, melIdx = -1, melKey = null;

  function onSong() {
    curIdx = -99; evIdx = -99; secIdx = -99; strumKey = '';
    if (INSTR) buildGuitar();
  }

  /* ---------- Hauptschleife ---------- */
  function frame() {
    requestAnimationFrame(frame);
    const ready = !!(song && st);
    $('wait').classList.toggle('on', !ready);
    if (!ready) return;
    const raw = BT.beatNow(st);
    const counting = st.countInUntil != null && raw < st.countInUntil;
    const b = counting ? st.countInUntil : raw;

    const ci = $('countin');
    if (counting) {
      const n = Math.floor(raw - (st.countInUntil - song.bpb)) + 1;
      if (n !== lastCount) {
        lastCount = n;
        ci.textContent = n;
        ci.classList.remove('pulse'); void ci.offsetWidth; ci.classList.add('pulse');
      }
      ci.classList.add('on');
    } else { ci.classList.remove('on'); lastCount = -1; }
    $('black').classList.toggle('on', MODE === 'sing' && !!st.blackout);
    renderPause(MODE === 'sing' && !!st.pauseScreen && !st.blackout);

    const li = BT.lineIndexAt(song, b);
    if (MODE === 'sing') renderSing(b, li, counting);
    else renderGuitar(b, raw, li, counting);
  }
  requestAnimationFrame(frame);

  /* ---------- Gesang ---------- */
  const plain = l => (!l ? '' : l.instrumental ? '<span class="instr">♪ ♪ ♪</span>' : esc(l.text));
  function wordsHTML(text) {
    let h = '', m;
    const re = /(\S+)|(\s+)/g;
    while ((m = re.exec(text))) {
      h += m[1] ? `<span class="w" data-s="${m.index}" data-e="${m.index + m[1].length}">${esc(m[1])}</span>` : ' ';
    }
    return h;
  }

  function renderSing(b, li, counting) {
    const L = song.lines;
    const cur = li >= 0 && li < L.length ? L[li] : null;
    if (li !== curIdx) {
      curIdx = li;
      const prev = L[li - 1];
      $('sPrev').innerHTML = prev && !prev.instrumental ? esc(prev.text) : '';
      const nx = nextItem();
      if (!cur) {
        $('sCur').innerHTML = li < L.length ? '' : nx
          ? `<span class="nx-l">Als Nächstes</span><span class="nx-t">${esc(nx.title)}</span>`
          : '<span class="instr">· Ende ·</span>';
      }
      else if (cur.instrumental) $('sCur').innerHTML = '<span class="instr">♪ ♪ ♪</span><div class="ibar"><i id="ibar"></i></div>';
      else $('sCur').innerHTML = wordsHTML(cur.text);
      $('sNext1').innerHTML = plain(L[li + 1]);
      $('sNext2').innerHTML = plain(L[li + 2]);
      const sec = cur ? song.sections[cur.section] : null;
      $('sSection').textContent = sec ? sec.label : '';
      words = [...$('sCur').querySelectorAll('.w')].map(el => ({ el, s: +el.dataset.s, e: +el.dataset.e, p: -1 }));
      const num = ev && ev.pos >= 0 ? `<em>Lied ${ev.pos + 1} von ${ev.items.length}</em>` : '';
      $('sTitle').innerHTML = `${num}<b>${esc(song.title)}</b>${song.artist ? '<span>' + esc(song.artist) + '</span>' : ''}`;
      if (li >= L.length) { $('sPrev').innerHTML = ''; $('sSection').textContent = ''; }
    }
    $('sTitle').classList.toggle('on', !st.playing && b < 0.01);
    if (!cur) return;
    const off = b - cur.start;
    if (cur.instrumental) {
      const bar = $('ibar');
      if (bar) bar.style.width = Math.min(100, off / cur.beats * 100) + '%';
      return;
    }
    const cp = counting ? 0 : BT.charPosAt(cur, off);
    for (const w of words) {
      const p = Math.max(0, Math.min(1, (cp - w.s) / (w.e - w.s)));
      if (Math.abs(p - w.p) > 0.001) { w.p = p; w.el.style.setProperty('--p', (p * 100).toFixed(1) + '%'); }
    }
  }

  /* ---------- Gitarre ---------- */
  function buildGuitar() {
    const box = $('gLyrics');
    let html = '', ev = 0, lastSec = -1;
    song.lines.forEach((l, i) => {
      if (l.section !== lastSec) {
        lastSec = l.section;
        html += `<div class="g-sechead">${esc(song.sections[l.section].label || '·')}</div>`;
      }
      let h = '';
      const cs = l.chords;
      if (!cs.length) h = `<span class="ck"><b> </b><i>${esc(l.text) || '♪'}</i></span>`;
      else {
        if (cs[0].pos > 0) h += `<span class="ck"><b> </b><i>${esc(l.text.slice(0, cs[0].pos))}</i></span>`;
        cs.forEach((c, ci) => {
          const end = ci + 1 < cs.length ? cs[ci + 1].pos : l.text.length;
          const t = l.text.slice(c.pos, end);
          h += `<span class="ck" data-ev="${ev++}"><b><u>${esc(c.name)}</u></b><i>${t ? esc(t) : ' '}</i></span>`;
        });
      }
      const len = l.instrumental ? `<span class="len">${+(l.beats / song.bpb).toFixed(1)} Takte</span>` : '';
      const staff = MODE === 'piano' && l.melody && l.melody.length ? `<div class="g-staff">${BT.staffSVG(l, song)}</div>` : '';
      html += `<div class="g-line${l.instrumental ? ' instr' : ''}" data-i="${i}">${staff}${h}${len}</div>`;
    });
    box.innerHTML = html;
    lineEls = [...box.querySelectorAll('.g-line')];
    chordEls = [...box.querySelectorAll('.ck[data-ev]')];
    melEls = {};
    box.querySelectorAll('.mn').forEach(el => { melEls[el.dataset.i] = el; });
    melIdx = -1; melKey = null;

    $('gTitle').textContent = song.title + (song.artist ? ' – ' + song.artist : '');
    $('gDots').innerHTML = Array.from({ length: song.bpb }, (_, i) => `<i class="${i === 0 ? 'acc' : ''}"></i>`).join('');
    dots = [...$('gDots').children];

    const total = song.totalBeats || 1;
    $('gStruct').innerHTML = song.sections.map(s =>
      `<div class="ss k-${s.kind}" style="flex-grow:${(s.end - s.start) / total}">${esc(s.label || '')}</div>`
    ).join('') + '<div class="g-needle" id="gNeedle"></div>';
    structEls = [...$('gStruct').querySelectorAll('.ss')];
    needle = $('gNeedle');
  }

  function setChord(nameEl, diagEl, name) {
    if (nameEl.dataset.name === (name || '')) return;
    nameEl.dataset.name = name || '';
    nameEl.textContent = name || '–';
    diagEl.innerHTML = !name ? '' : MODE === 'piano' ? BT.pianoSVG(name, song.german) : BT.chordDiagram(name, song.german);
  }

  function renderStrum(pattern, raw, active) {
    const el = $('gStrum');
    if (pattern !== strumKey) {
      strumKey = pattern;
      if (!pattern) { el.innerHTML = ''; strumEls = []; return; }
      const n = pattern.length, per = n / song.bpb;
      const lab = i => {
        if (per === 2) return i % 2 ? '+' : String(i / 2 + 1);
        if (per === 4) return ['', 'e', '+', 'a'][i % 4] || String(i / 4 + 1);
        if (per === 1) return String(i + 1);
        return '';
      };
      const sym = MODE === 'piano'
        ? c => ({ D: '●', d: '●', U: '•', u: '•', X: '✕', x: '✕' }[c] || '·')
        : c => ({ D: '↓', d: '↓', U: '↑', u: '↑', X: '✕', x: '✕' }[c] || '·');
      el.innerHTML = `<div class="g-lbl">${MODE === 'piano' ? 'Rhythmus' : 'Anschlag'}</div><div class="strum-row">` + pattern.split('').map((c, i) =>
        `<div class="sl${/[-.]/.test(c) ? ' rest' : ''}"><span class="a">${sym(c)}</span><span class="c">${per === 4 && i % 4 === 0 ? i / 4 + 1 : lab(i)}</span></div>`
      ).join('') + '</div>';
      strumEls = [...el.querySelectorAll('.sl')];
    }
    if (!strumEls.length) return;
    const slot = active ? Math.floor(BT.mod(raw, song.bpb) / song.bpb * strumEls.length) : -1;
    strumEls.forEach((s, i) => s.classList.toggle('on', i === slot));
  }

  function renderGuitar(b, raw, li, counting) {
    const L = song.lines, total = song.totalBeats || 1;
    const active = st.playing;

    // Kopfzeile
    $('gBpm').textContent = Math.round(st.bpm);
    const inBar = Math.floor(BT.mod(raw, song.bpb));
    $('gBar').textContent = counting ? 'Einzählen' : !active ? (b >= total - 1e-6 ? 'Ende' : '⏸ Pause')
      : `Takt ${Math.floor(b / song.bpb) + 1}`;
    dots.forEach((d, i) => d.classList.toggle('on', active && i === inBar));
    const flags = [];
    if (song.capo) flags.push(`Capo ${song.capo}`);
    if (song.capoShift) flags.push(`klingend (Gitarre mit Capo ${song.capoShift})`);
    if (st.transpose) flags.push(`Transp. ${st.transpose > 0 ? '+' : ''}${st.transpose}`);
    if (song.key) flags.push(`Tonart ${song.key}`);
    const nx = b >= total - 1e-6 ? nextItem() : null;
    const info = flags.map(esc).join(' · ') + (st.backing ? '<span class="flag bk">🎹 Begleitung läuft</span>' : '') + (st.music ? '<span class="flag bk">🎶 Musik läuft</span>' : '') +
      (st.loop ? '<span class="flag loop">⟲ Wiederholen</span>' : '') +
      (st.blackout ? '<span class="flag">Beamer aus</span>' : '') +
      (st.pauseScreen && !st.blackout ? '<span class="flag pzflag">☕ Pausenbild</span>' : '') +
      (nx ? `<span class="flag next">Als Nächstes: ${esc(nx.title)}</span>` : '');
    if ($('gInfo').dataset.h !== info) { $('gInfo').dataset.h = info; $('gInfo').innerHTML = info; }

    // Abschnitt + Ablauf
    const si = BT.sectionIndexAt(song, b);
    if (si !== secIdx) {
      secIdx = si;
      const sec = song.sections[si];
      $('gSec').textContent = sec ? sec.label : '';
      structEls.forEach((el, i) => el.classList.toggle('on', i === si));
    }
    if (needle) needle.style.left = Math.min(100, Math.max(0, b / total * 100)) + '%';

    // Zeile
    if (li !== curIdx) {
      curIdx = li;
      lineEls.forEach((el, i) => { el.classList.toggle('on', i === li); el.classList.toggle('past', i < li); });
      const el = lineEls[Math.min(Math.max(li, 0), lineEls.length - 1)];
      if (el) {
        const box = $('gLyrics');
        box.scrollTo({ top: el.offsetTop - box.clientHeight * 0.3, behavior: PREVIEW ? 'auto' : 'smooth' });
      }
    }

    // Akkorde
    const E = song.chordEvents;
    const ei = BT.chordIndexAt(song, b);
    if (ei !== evIdx) {
      if (chordEls[evIdx]) chordEls[evIdx].classList.remove('on');
      evIdx = ei;
      if (chordEls[ei]) chordEls[ei].classList.add('on');
    }
    const now = E[ei];
    let nj = ei + 1;
    while (E[nj] && now && E[nj].name === now.name) nj++;
    const next = E[nj];
    setChord($('gNow'), $('gNowDiag'), now ? now.name : '');
    setChord($('gNext'), $('gNextDiag'), next ? next.name : '');
    let inTxt = '', soon = false;
    if (next) {
      const d = next.beat - b;
      const n = Math.max(1, Math.ceil(d - 1e-6));
      inTxt = n <= song.bpb * 2 ? `in ${n} ${n === 1 ? 'Schlag' : 'Schlägen'}` : `in ${Math.ceil(d / song.bpb)} Takten`;
      soon = active && d <= 1.0001;
    }
    if ($('gNextIn').textContent !== inTxt) $('gNextIn').textContent = inTxt;
    $('gNextBox').classList.toggle('soon', soon);

    // Melodie (Klavier): aktuelle Note in der Notenzeile und auf der Klaviatur
    if (MODE === 'piano' && song.melody && song.melody.length) {
      const M = song.melody;
      let lo = 0, hi = M.length - 1, mi = -1;
      while (lo <= hi) { const m = (lo + hi) >> 1; if (M[m].b <= b + 1e-6) { mi = m; lo = m + 1; } else hi = m - 1; }
      if (mi >= 0 && (counting || b >= M[mi].b + M[mi].d)) mi = -1;
      if (mi !== melIdx) {
        if (melEls[melIdx]) melEls[melIdx].classList.remove('on');
        melIdx = mi;
        if (melEls[mi]) melEls[mi].classList.add('on');
      }
      const key = mi >= 0 ? $('gNowDiag').querySelector(`[data-n="${M[mi].n}"]`) : null;
      if (key !== melKey) {
        if (melKey) melKey.classList.remove('mel');
        melKey = key;
        if (key) key.classList.add('mel');
      }
    }

    // Anschlag
    const line = L[Math.min(Math.max(li, 0), L.length - 1)];
    renderStrum((line && line.strum) || song.strum || '', raw, active);
  }
  /* ---------- Pausenbildschirm ---------- */
  function wreathSVG(lit) {
    let seed = 11;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const cx = 200, cy = 200, rx = 170, ry = 34;
    const greens = ['#1d5529', '#2a7038', '#164622', '#348241', '#225c2e', '#3d8f4a'];
    const leaves = front => {
      let s = '';
      for (let i = 0; i < 170; i++) {
        const a = rnd() * Math.PI * 2, r = 0.72 + rnd() * 0.4;
        const x = cx + Math.cos(a) * rx * r, y = cy + Math.sin(a) * ry * r - 4;
        const len = 15 + rnd() * 13, wid = 5 + rnd() * 4, col = greens[(rnd() * greens.length) | 0];
        const rot = (a * 180 / Math.PI + 90 + (rnd() - 0.5) * 70).toFixed(0), berry = rnd() < 0.14;
        if ((Math.sin(a) > 0) !== front) continue;
        s += `<ellipse cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" rx="${len.toFixed(1)}" ry="${wid.toFixed(1)}" fill="${col}" transform="rotate(${rot} ${x.toFixed(1)} ${y.toFixed(1)})"/>`;
        if (berry) s += `<circle cx="${(x + 3).toFixed(1)}" cy="${(y - 2).toFixed(1)}" r="4" fill="#c81f2b"/><circle cx="${(x + 1.8).toFixed(1)}" cy="${(y - 3.2).toFixed(1)}" r="1.2" fill="#ff8a8a"/>`;
      }
      return s;
    };
    // Kerzen im Kranz (Winkel auf der Ellipse), angezündet von links nach rechts
    const angles = [200, 110, 290, 20];
    const candle = (i, front) => {
      const a = angles[i] * Math.PI / 180;
      if ((Math.sin(a) > 0) !== front) return '';
      const x = cx + Math.cos(a) * rx * 0.88, by = cy + Math.sin(a) * ry * 0.88 - 4, h = 92, top = by - h;
      const on = i < lit;
      let s = `<g class="candle${on ? ' lit' : ''}">`;
      s += `<rect x="${x - 15}" y="${top}" width="30" height="${h}" rx="3" fill="url(#cg)"/>`;
      s += `<ellipse cx="${x}" cy="${top}" rx="15" ry="4" fill="#e0574f"/>`;
      s += `<line x1="${x}" y1="${top}" x2="${x}" y2="${top - 8}" stroke="#2b1d14" stroke-width="2.2" stroke-linecap="round"/>`;
      if (on) {
        s += `<circle cx="${x}" cy="${top - 22}" r="38" fill="url(#glow)" class="glow" style="animation-delay:-${i * 0.37}s"/>`;
        s += `<g class="flame" style="transform-origin:${x}px ${top - 6}px;animation-delay:-${i * 0.23}s">` +
          `<path d="M${x},${top - 46} C${x + 11},${top - 30} ${x + 10},${top - 12} ${x},${top - 6} C${x - 10},${top - 12} ${x - 11},${top - 30} ${x},${top - 46}Z" fill="#ffad2b"/>` +
          `<path d="M${x},${top - 34} C${x + 5},${top - 24} ${x + 5},${top - 13} ${x},${top - 9} C${x - 5},${top - 13} ${x - 5},${top - 24} ${x},${top - 34}Z" fill="#fff3b8"/></g>`;
      }
      return s + '</g>';
    };
    let s = '<svg viewBox="0 0 400 250" class="wreath-svg"><defs>' +
      '<linearGradient id="cg" x1="0" x2="1"><stop offset="0" stop-color="#7d1313"/><stop offset=".42" stop-color="#d9433d"/><stop offset="1" stop-color="#6e1010"/></linearGradient>' +
      '<radialGradient id="glow"><stop offset="0" stop-color="#ffd27a" stop-opacity=".75"/><stop offset="1" stop-color="#ffb000" stop-opacity="0"/></radialGradient>' +
      '</defs>';
    s += `<ellipse cx="${cx}" cy="${cy + 6}" rx="${rx + 6}" ry="${ry + 10}" fill="#000" opacity=".35"/>`;
    s += leaves(false);
    for (let i = 0; i < 4; i++) s += candle(i, false);
    for (let i = 0; i < 4; i++) s += candle(i, true);
    s += leaves(true);
    return s + '</svg>';
  }

  function renderPause(show) {
    const box = $('pause');
    box.classList.toggle('on', show);
    const theme = ev && ev.pause ? ev.pause.theme : 'advent';
    if (show && theme !== 'neutral') snowStart(); else snowStop();
    if (!show || !ev) return;
    const p = ev.pause || {}, up = upcomingIndex();
    const key = JSON.stringify([ev.name, ev.date, p, ev.items, up]);
    if (key === pauseKey) return;
    pauseKey = key;
    box.className = `overlay pause on theme-${theme}` + (p.showProgram && ev.items.length ? ' with-prog' : '');
    const logo = $('pzLogo');
    logo.hidden = !p.logo;
    if (p.logo && logo.src !== p.logo) logo.src = p.logo;
    $('pzTitle').textContent = ev.name || '';
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(ev.date || '');
    $('pzDate').textContent = m ? new Date(+m[1], +m[2] - 1, +m[3]).toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }) : '';
    $('pzWreath').innerHTML = theme === 'advent' ? wreathSVG(Math.max(0, Math.min(4, p.candles | 0))) : '';
    $('pzMsg').textContent = p.message || '';
    let h = '';
    if (p.showProgram && ev.items.length) {
      if (up >= 0 && ev.items[up]) h += `<div class="pz-next"><span>Als Nächstes</span><b>${esc(ev.items[up].title)}</b></div>`;
      const from = Math.max(0, Math.min(up < 0 ? 0 : up - 2, ev.items.length - 9)), to = Math.min(ev.items.length, from + 9);
      h += '<div class="pz-h">Programm</div><ol class="pz-list" start="' + (from + 1) + '">';
      for (let i = from; i < to; i++) {
        h += `<li class="${i < up ? 'past' : i === up ? 'next' : ''}">${esc(ev.items[i].title)}</li>`;
      }
      h += '</ol>';
      if (to < ev.items.length) h += `<div class="pz-more">… und ${ev.items.length - to} weitere</div>`;
    }
    $('pzProg').innerHTML = h;
  }

  let snowRun = false, flakes = [], lastT = 0;
  function snowStart() {
    if (snowRun) return;
    snowRun = true;
    if (!flakes.length) for (let i = 0; i < 150; i++) flakes.push(newFlake(true));
    lastT = performance.now();
    requestAnimationFrame(snowTick);
  }
  function snowStop() {
    if (!snowRun) return;
    snowRun = false;
    const c = $('snow');
    c.getContext('2d').clearRect(0, 0, c.width, c.height);
  }
  function newFlake(anywhere) {
    return { x: Math.random(), y: anywhere ? Math.random() : -0.03, r: 0.8 + Math.random() * 3, v: 0.03 + Math.random() * 0.05, ph: Math.random() * 6.3, f: 0.3 + Math.random() * 0.8 };
  }
  function snowTick(t) {
    if (!snowRun) return;
    requestAnimationFrame(snowTick);
    const c = $('snow'), dpr = window.devicePixelRatio || 1;
    const W = c.clientWidth * dpr, H = c.clientHeight * dpr;
    if (c.width !== W || c.height !== H) { c.width = W; c.height = H; }
    const dt = Math.min(0.1, (t - lastT) / 1000);
    lastT = t;
    const ctx = c.getContext('2d'), scale = W / 1280;
    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = '#fff';
    for (const fl of flakes) {
      fl.y += fl.v * dt * (0.5 + fl.r / 3);
      fl.x += Math.sin(t / 1000 * fl.f + fl.ph) * 0.0006;
      if (fl.y > 1.03) Object.assign(fl, newFlake(false));
      ctx.globalAlpha = 0.35 + fl.r / 6;
      ctx.beginPath();
      ctx.arc(fl.x * W, fl.y * H, fl.r * scale * 1.4, 0, 6.283);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
})();
}
