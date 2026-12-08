/* SingSchmiede – Anzeige (Gesang für Beamer oder Gitarre für Bühnenmonitor) */
(function () {
  'use strict';
  const P = new URLSearchParams(location.search);
  const MODE = P.get('mode') === 'guitar' ? 'guitar' : 'sing';
  const PREVIEW = P.has('preview');
  const $ = id => document.getElementById(id);
  const esc = BT.esc;
  document.body.classList.add('mode-' + MODE);
  if (PREVIEW) document.body.classList.add('preview');
  document.title = (MODE === 'guitar' ? 'Gitarre' : 'Gesang') + ' – SingSchmiede';

  /* ---------- Verbindung zum Steuerpult ---------- */
  const host = () => window.opener || (window.parent !== window ? window.parent : null);
  const send = m => { try { const h = host(); if (h) h.postMessage(m, '*'); } catch (e) { /* weg */ } };
  let song = null, st = null;
  window.addEventListener('message', e => {
    const m = e.data || {};
    if (m.type === 'song' && m.song) { song = m.song; onSong(); }
    else if (m.type === 'state' && m.state) st = m.state;
  });
  send({ type: 'hello' });
  setInterval(() => send({ type: song ? 'ping' : 'hello' }), 2000);

  /* ---------- Vollbild & Tasten ---------- */
  function toggleFS() {
    if (document.fullscreenElement) document.exitFullscreen();
    else document.documentElement.requestFullscreen().catch(() => {});
  }
  if (!PREVIEW) {
    document.addEventListener('click', toggleFS);
    const hint = $('fsHint');
    hint.classList.add('on');
    setTimeout(() => hint.classList.remove('on'), 6000);
    document.addEventListener('fullscreenchange', () => hint.classList.remove('on'));
    let mt = null;
    document.addEventListener('mousemove', () => {
      document.body.classList.remove('nocursor');
      clearTimeout(mt);
      mt = setTimeout(() => document.body.classList.add('nocursor'), 2500);
    });
  }
  document.addEventListener('keydown', e => {
    if (e.key === 'F11') return;
    if ((e.key === 'f' || e.key === 'F') && !e.ctrlKey) { toggleFS(); e.preventDefault(); return; }
    send({ type: 'key', key: e.key, ctrl: e.ctrlKey, alt: e.altKey, meta: e.metaKey });
    if (e.key === ' ' || e.key.startsWith('Arrow') || e.key.startsWith('Page')) e.preventDefault();
  });

  /* ---------- Song wechselt ---------- */
  let curIdx = -99, evIdx = -99, lineEls = [], chordEls = [], words = [], dots = [], strumEls = [], strumKey = '';
  let structEls = [], needle = null, secIdx = -99, lastCount = -1;

  function onSong() {
    curIdx = -99; evIdx = -99; secIdx = -99; strumKey = '';
    if (MODE === 'guitar') buildGuitar();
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
      if (!cur) $('sCur').innerHTML = li >= L.length ? '<span class="instr">· Ende ·</span>' : '';
      else if (cur.instrumental) $('sCur').innerHTML = '<span class="instr">♪ ♪ ♪</span><div class="ibar"><i id="ibar"></i></div>';
      else $('sCur').innerHTML = wordsHTML(cur.text);
      $('sNext1').innerHTML = plain(L[li + 1]);
      $('sNext2').innerHTML = plain(L[li + 2]);
      const sec = cur ? song.sections[cur.section] : null;
      $('sSection').textContent = sec ? sec.label : '';
      words = [...$('sCur').querySelectorAll('.w')].map(el => ({ el, s: +el.dataset.s, e: +el.dataset.e, p: -1 }));
      $('sTitle').innerHTML = `<b>${esc(song.title)}</b>${song.artist ? '<span>' + esc(song.artist) + '</span>' : ''}`;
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
      html += `<div class="g-line${l.instrumental ? ' instr' : ''}" data-i="${i}">${h}${len}</div>`;
    });
    box.innerHTML = html;
    lineEls = [...box.querySelectorAll('.g-line')];
    chordEls = [...box.querySelectorAll('.ck[data-ev]')];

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
    diagEl.innerHTML = name ? BT.chordDiagram(name, song.german) : '';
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
      const sym = c => ({ D: '↓', d: '↓', U: '↑', u: '↑', X: '✕', x: '✕' }[c] || '·');
      el.innerHTML = '<div class="g-lbl">Anschlag</div><div class="strum-row">' + pattern.split('').map((c, i) =>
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
    if (st.transpose) flags.push(`Transp. ${st.transpose > 0 ? '+' : ''}${st.transpose}`);
    if (song.key) flags.push(`Tonart ${song.key}`);
    const info = flags.map(esc).join(' · ') + (st.loop ? '<span class="flag loop">⟲ Wiederholen</span>' : '') +
      (st.blackout ? '<span class="flag">Beamer aus</span>' : '');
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

    // Anschlag
    const line = L[Math.min(Math.max(li, 0), L.length - 1)];
    renderStrum((line && line.strum) || song.strum || '', raw, active);
  }
})();
