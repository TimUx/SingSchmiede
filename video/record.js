// Bildspur für das SingSchmiede-Erklärvideo aufnehmen.
// Steuerpult + Beamer + Gitarrenmonitor laufen echt; die Uhr wird Bild für Bild
// vorgestellt, damit alles exakt zum Sprechertext (video/audio/NN.mp3) passt.
//
// Aufruf: node video/record.js <frames-ordner>   (Server auf http://127.0.0.1:8767 nötig)
// Braucht Playwright (PLAYWRIGHT=/pfad/zu/node_modules/playwright).
const { chromium } = require(process.env.PLAYWRIGHT || 'playwright');
const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

const FPS = 25, DT = 1000 / FPS, W = 1920, H = 1080;
const BASE = process.env.BASE || 'http://127.0.0.1:8767/';
const OUT = path.resolve(process.argv[2] || 'frames');
const AUDIO = path.join(__dirname, 'audio');
const LEAD = 0.4, TAIL = 0.6;   // Luft vor/nach jedem Sprach-Clip (s)
const clipLen = n => +execSync(`ffprobe -v error -show_entries format=duration -of csv=p=0 "${AUDIO}/${String(n).padStart(2, '0')}.mp3"`).toString();

// ---------- Overlay (wird in jede Seite eingesetzt) ----------
function overlayInit() {
  window.__vo = spec => {
    let root = document.getElementById('__vo');
    if (!root) {
      const css = document.createElement('style');
      css.textContent = `
        #__vo{position:fixed;inset:0;pointer-events:none;z-index:2147483647;font-family:"Segoe UI",Roboto,"Noto Sans",Arial,sans-serif}
        #__vo .ring{position:absolute;border:5px solid #ffd23f;border-radius:16px;box-shadow:0 0 0 9999px rgba(0,0,0,.38),0 0 28px rgba(255,210,63,.75)}
        #__vo .chip{position:absolute;left:36px;top:30px;padding:10px 22px;border-radius:999px;background:rgba(255,210,63,.95);color:#111;font-weight:800;font-size:30px;letter-spacing:.04em;box-shadow:0 6px 24px rgba(0,0,0,.45)}
        #__vo .card{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:26px;
          background:radial-gradient(ellipse at 50% 35%,#1b2c55 0%,#0b1530 60%,#050914 100%);color:#fff;text-align:center}
        #__vo .card h1{font-size:150px;font-weight:800;letter-spacing:-.01em}
        #__vo .card h1 span{color:#ffd23f}
        #__vo .card p{font-size:46px;color:#c9d3ea;font-weight:600}
        #__vo .card small{font-size:28px;color:#7f8aa6;margin-top:30px}`;
      document.documentElement.appendChild(css);
      root = document.createElement('div');
      root.id = '__vo';
      root.innerHTML = '<div class="ring"></div><div class="chip"></div><div class="card"></div>';
      document.documentElement.appendChild(root);
      document.body.style.transformOrigin = '0 0';
      window.__z = { s: 1, x: 0, y: 0 };
      window.__r = null; window.__ro = 0;
    }
    const ring = root.querySelector('.ring'), chip = root.querySelector('.chip'), card = root.querySelector('.card');
    const k = spec.snap ? 1 : 0.14;
    // Zoom: Element (ungezoomte Lage) in die Bildmitte holen
    const z = window.__z;
    let tz = { s: 1, x: 0, y: 0 };
    if (spec.zoom) {
      const els = document.querySelectorAll(spec.zoom.sel);
      if (els.length) {
        const r = [...els].map(e => e.getBoundingClientRect()).reduce((a, b) => ({ left: Math.min(a.left, b.left), top: Math.min(a.top, b.top), right: Math.max(a.right, b.right), bottom: Math.max(a.bottom, b.bottom) }));
        const cx = ((r.left + r.right) / 2 - z.x) / z.s, cy = ((r.top + r.bottom) / 2 - z.y) / z.s, s = spec.zoom.s;
        tz = { s, x: Math.min(0, Math.max(innerWidth - s * innerWidth, innerWidth / 2 - s * cx)), y: Math.min(0, Math.max(innerHeight - s * innerHeight, innerHeight / 2 - s * cy)) };
      }
    }
    z.s += (tz.s - z.s) * k; z.x += (tz.x - z.x) * k; z.y += (tz.y - z.y) * k;
    document.body.style.transform = `translate(${z.x}px,${z.y}px) scale(${z.s})`;
    // Rahmen um ein oder mehrere Elemente
    const els = spec.ring ? [...document.querySelectorAll(spec.ring)] : [];
    if (els.length) {
      const P = 10;
      const r = els.map(e => e.getBoundingClientRect()).reduce((a, b) => ({ left: Math.min(a.left, b.left), top: Math.min(a.top, b.top), right: Math.max(a.right, b.right), bottom: Math.max(a.bottom, b.bottom) }));
      const t = { x: r.left - P, y: r.top - P, w: r.right - r.left + 2 * P, h: r.bottom - r.top + 2 * P };
      if (!window.__r || window.__ro < 0.05) window.__r = t;
      else for (const q of ['x', 'y', 'w', 'h']) window.__r[q] += (t[q] - window.__r[q]) * 0.25;
      window.__ro += (1 - window.__ro) * 0.25;
    } else window.__ro += (0 - window.__ro) * 0.25;
    if (window.__r) Object.assign(ring.style, { left: window.__r.x + 'px', top: window.__r.y + 'px', width: window.__r.w + 'px', height: window.__r.h + 'px' });
    ring.style.opacity = window.__ro.toFixed(3);
    chip.textContent = spec.chip || '';
    chip.style.opacity = spec.chip ? 1 : 0;
    card.innerHTML = spec.card ? spec.card.html : '';
    card.style.opacity = spec.card ? spec.card.op : 0;
    const h = document.getElementById('fsHint'); if (h) h.style.display = 'none';
  };
}

const TITLE = '<h1>Sing<span>Schmiede</span></h1><p>Mitsingen mit Beamer und Gitarren-Monitor</p>';
const OUTRO = '<h1>Sing<span>Schmiede</span></h1><p>Viel Spaß beim Adventssingen!</p><small>Open Source · MIT-Lizenz</small>';
const fade = (t, a, b) => Math.max(0, Math.min(1, (t - a) / (b - a)));
// Zeitfenster: [von, bis, wert] → wert im Fenster (Zeiten = Sekunden im Clip)
const pick = (t, list) => { for (const [a, b, v] of list) if (t >= a && t < b) return v; return null; };

// ---------- Szenen ----------
// t = Sekunden ab Clip-Beginn (Clip startet LEAD nach Szenenanfang)
const S = [
  { clip: 1, page: 'ctl', extraTail: 0.3,
    deco: t => ({ card: { html: TITLE, op: 1 - fade(t, 3.0, 3.7) } }) },
  { clip: 2, page: 'ctl',
    act: [[6.1, 'Space']],
    deco: t => ({ chip: 'Steuerpult · Laptop', ring: pick(t, [[2.75, 4.9, '#progList'], [4.95, 9.4, '#btnPlay'], [9.65, 99, '#bpmIn']]) }) },
  { clip: 3, page: 'sing',
    deco: t => ({ chip: 'Beamer · für alle, die singen', ring: pick(t, [[2.4, 7.4, '#sCur'], [7.95, 99, '#sNext1, #sNext2']]) }) },
  { clip: 4, page: 'sing', before: 'toEnd', extraTail: 0.6,
    deco: t => ({ chip: 'Beamer · Liedende' }) },
  { clip: 5, page: 'sing', act: [[-LEAD, 'w']], extraTail: 0.4,
    deco: t => ({ chip: 'Pausenbildschirm' }) },
  { clip: 6, page: 'gtr', act: [[-LEAD, 'w'], [-LEAD + 0.05, 'n'], [6.65, 'Space']],
    deco: t => ({ chip: 'Gitarren-Monitor' }) },
  { clip: 7, page: 'gtr', deco: t => ({ chip: 'Gitarren-Monitor', zoom: { sel: '.g-now', s: 1.75 }, ring: t > 0.2 ? '.g-now' : null }) },
  { clip: 8, page: 'gtr', deco: t => ({ chip: 'Gitarren-Monitor', zoom: { sel: '#gNextBox', s: 1.75 }, ring: t > 0.2 ? '#gNextBox' : null }) },
  { clip: 9, page: 'gtr', deco: t => ({ chip: 'Gitarren-Monitor', zoom: { sel: '#gStrum', s: 1.75 }, ring: t > 0.2 ? '#gStrum' : null }) },
  { clip: 10, page: 'gtr',
    deco: t => ({ chip: 'Gitarren-Monitor', ring: pick(t, [[0.45, 1.6, '#gSec'], [1.6, 2.35, '.g-bpm'], [2.35, 3.65, '#gBar'], [3.65, 99, '#gDots']]) }) },
  { clip: 11, page: 'gtr',
    deco: t => ({ chip: 'Gitarren-Monitor', zoom: { sel: '#gLyrics', s: 1.25 }, ring: pick(t, [[0.1, 2.0, '#gLyrics'], [2.0, 4.55, '.g-line.on'], [4.55, 99, '.g-line.on .ck.on']]) }) },
  { clip: 12, page: 'gtr', deco: t => ({ chip: 'Gitarren-Monitor', ring: t > 0.15 ? '#gStruct' : null }) },
  { clip: 13, page: 'gtr', extraTail: 2.6,
    deco: t => ({ chip: t < 3.9 ? 'Gitarren-Monitor' : '', card: t > 3.9 ? { html: OUTRO, op: fade(t, 3.9, 4.6) } : null }) },
];

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: W, height: H } });
  await ctx.addInitScript(overlayInit);
  const t0 = new Date('2026-12-13T17:00:00');
  await ctx.clock.install({ time: t0 });
  await ctx.clock.pauseAt(new Date(+t0 + 1000));

  const ctl = await ctx.newPage();
  await ctl.goto(BASE + 'index.html');
  await ctl.evaluate(() => {
    localStorage.clear();
    const lib = window.BT_LIEDER.map((src, i) => ({ id: 'l' + i, src }));
    const find = t => lib.find(x => BT.songTitle(x.src).startsWith(t)).id;
    const items = ['Alle Jahre', 'Kling', 'Tochter Zion', 'Lasst uns', 'Stille Nacht'].map(find);
    localStorage.setItem('bt.lib', JSON.stringify(lib));
    localStorage.setItem('bt.events', JSON.stringify([{ id: 'e1', name: 'Adventssingen 2026', date: '2026-12-13', items }]));
    localStorage.setItem('bt.eventId', JSON.stringify('e1'));
    localStorage.setItem('bt.cur', JSON.stringify({ songId: items[0], plPos: 0 }));
    localStorage.setItem('bt.opts', JSON.stringify({ countIn: true, click: false }));
  });
  await ctl.reload();
  await ctx.clock.runFor(500);
  const [sing] = await Promise.all([ctx.waitForEvent('page'), ctl.click('#openSing')]);
  const [gtr] = await Promise.all([ctx.waitForEvent('page'), ctl.click('#openGuitar')]);
  for (const p of [sing, gtr]) { await p.setViewportSize({ width: W, height: H }); await p.waitForLoadState(); }
  await ctx.clock.runFor(1000);
  await ctl.evaluate(() => document.activeElement && document.activeElement.blur());
  const pages = { ctl, sing, gtr };

  const key = async k => { await ctl.keyboard.press(k); await new Promise(r => setTimeout(r, 60)); };
  const timeline = [];
  let frame = 0, sceneStart = 0;
  for (const sc of S) {
    const len = clipLen(sc.clip);
    const dur = LEAD + len + TAIL + (sc.extraTail || 0);
    const n = Math.round(dur * FPS);
    if (sc.before === 'toEnd') {
      await ctl.evaluate(() => {
        const st = window.BT_STATE;
        st.anchorBeat = st.song.totalBeats - 2.5; st.anchorTime = Date.now();
      });
      await key('Equal'); await key('Minus');
    }
    const acts = (sc.act || []).slice().sort((a, b) => a[0] - b[0]);
    const page = pages[sc.page];
    let first = true;
    for (let i = 0; i < n; i++) {
      const t = i / FPS - LEAD;
      while (acts.length && acts[0][0] <= t + 1e-6) await key(acts.shift()[1]);
      await ctx.clock.runFor(DT);
      const spec = sc.deco(t) || {};
      if (first) spec.snap = !['gtr'].includes(sc.page) || sc.clip === 6;
      await page.evaluate(s => window.__vo(s), spec);
      first = false;
      await page.screenshot({ path: path.join(OUT, String(frame).padStart(5, '0') + '.jpg'), type: 'jpeg', quality: 90 });
      frame++;
    }
    timeline.push({ clip: sc.clip, start: sceneStart + LEAD, len });
    sceneStart += n / FPS;
    console.log(`Szene ${sc.clip} fertig (${frame} Bilder, ${sceneStart.toFixed(1)} s)`);
  }
  fs.writeFileSync(path.join(OUT, 'timeline.json'), JSON.stringify({ fps: FPS, total: sceneStart, clips: timeline }, null, 1));
  await browser.close();
})().catch(e => { console.error(e); process.exit(1); });
