/* SingSchmiede – Liedhefte als PDF (über den Druckdialog des Browsers: „Als PDF speichern“)
 *
 * BT.printBook({ mode: 'sing' | 'guitar' | 'piano', title, date, songs: [parsedSong, …] })
 *   sing   = Liedheft für alle, die singen: nur Text, groß und gut lesbar
 *   guitar = Gitarrenheft: ein Lied pro Seite, Akkorde über dem Text, Griffbilder,
 *            Tonart, Kapo, Tempo, Takt und Anschlag; vorne eine Übersicht
 *   piano  = Klavierheft: wie das Gitarrenheft, aber mit Tasten-Bildern
 */
(function (global) {
  'use strict';
  const BT = global.BT;
  const esc = BT.esc;

  const fmtDate = d => {
    if (!d) return '';
    const t = new Date(d + 'T12:00:00');
    return isNaN(t) ? d : t.toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  };

  // Abschnitte mit ihren Zeilen
  const sectionsOf = song => song.sections.map(s => ({ ...s, lines: song.lines.slice(s.firstLine, s.firstLine + s.lineCount) }));

  // Akkorde in der Reihenfolge des ersten Auftretens
  function chordsUsed(song) {
    const seen = new Set(), out = [];
    for (const l of song.lines) for (const c of l.chords) if (!seen.has(c.name)) { seen.add(c.name); out.push(c.name); }
    return out;
  }

  function strumHTML(pattern, bpb, piano) {
    const n = pattern.length, per = n / bpb;
    const lab = i => {
      if (per === 2) return i % 2 ? '+' : String(i / 2 + 1);
      if (per === 4) return i % 4 === 0 ? String(i / 4 + 1) : ['', 'e', '+', 'a'][i % 4];
      if (per === 1) return String(i + 1);
      return '';
    };
    const sym = piano
      ? c => ({ D: '●', d: '●', U: '•', u: '•', X: '✕', x: '✕' }[c] || '·')
      : c => ({ D: '↓', d: '↓', U: '↑', u: '↑', X: '✕', x: '✕' }[c] || '·');
    return '<span class="strum">' + pattern.split('').map((c, i) =>
      `<span class="sl${/[-.]/.test(c) ? ' rest' : ''}"><b>${sym(c)}</b><i>${lab(i)}</i></span>`).join('') + '</span>';
  }

  // Zeile mit Akkorden über den Silben
  function chordLineHTML(l, song, staff) {
    const cs = l.chords;
    let h = '';
    if (!cs.length) h = `<span class="ck"><b></b><i>${esc(l.text) || '&nbsp;'}</i></span>`;
    else {
      if (cs[0].pos > 0) h += `<span class="ck"><b></b><i>${esc(l.text.slice(0, cs[0].pos))}</i></span>`;
      cs.forEach((c, ci) => {
        const end = ci + 1 < cs.length ? cs[ci + 1].pos : l.text.length;
        const t = l.text.slice(c.pos, end);
        h += `<span class="ck"><b>${esc(c.name)}</b><i>${t ? esc(t) : '&nbsp;'}</i></span>`;
      });
    }
    const bars = l.beats / song.bpb;
    const len = `<span class="len">${+bars.toFixed(1)} T</span>`;
    const st = staff && l.melody && l.melody.length ? `<div class="staff">${BT.staffSVG(l, song)}</div>` : '';
    return `<div class="cl${l.instrumental ? ' instr' : ''}${st ? ' wst' : ''}">${st}${h}${len}</div>`;
  }

  /* ---------- Liedheft für alle, die singen ---------- */
  function singSong(song, no) {
    let h = `<article class="song"><header><h2>${no ? `<span class="no">${no}</span>` : ''}${esc(song.title)}</h2>` +
      (song.artist ? `<div class="artist">${esc(song.artist)}</div>` : '') + '</header>';
    for (const s of sectionsOf(song)) {
      const lines = s.lines.filter(l => !l.instrumental);
      if (!lines.length) continue;
      const cls = s.kind === 'chorus' ? ' chorus' : '';
      if (s.repeat) { h += `<section class="sec rep${cls}"><h3>${esc(s.label || 'Refrain')}</h3><p class="again">wie oben</p></section>`; continue; }
      h += `<section class="sec${cls}">` + (s.label ? `<h3>${esc(s.label)}</h3>` : '') +
        lines.map(l => `<p>${esc(l.text)}</p>`).join('') + '</section>';
    }
    return h + '</article>';
  }

  /* ---------- Gitarrenheft ---------- */
  function guitarSong(song, no, piano) {
    if (piano) song = BT.concertSong(song);
    const info = [];
    if (song.key) info.push(`Tonart <b>${esc(song.key)}</b>`);
    if (song.capo && !piano) info.push(`Kapo <b>${song.capo}. Bund</b>`);
    if (song.capoShift) info.push(`klingend <b>(Gitarre mit Kapo ${song.capoShift})</b>`);
    if (song.transpose) info.push(`transponiert <b>${song.transpose > 0 ? '+' : ''}${song.transpose}</b>`);
    info.push(`Tempo <b>${Math.round(song.bpm)}</b> BPM`);
    info.push(`Takt <b>${esc(song.time)}</b>`);
    info.push(`Dauer ca. <b>${BT.fmtTime(song.totalBeats * 60 / song.bpm)}</b>`);
    const strums = [...new Set(song.lines.map(l => l.strum).filter(Boolean))];
    const diag = chordsUsed(song).map(n => {
      const svg = piano ? BT.pianoSVG(n, song.german) : BT.chordDiagram(n, song.german);
      return `<figure class="cd${piano ? ' pk' : ''}"><figcaption>${esc(n)}</figcaption>${svg || '<div class="nodiag">?</div>'}</figure>`;
    }).join('');
    let h = `<article class="song gsong"><header><h2>${no ? `<span class="no">${no}</span>` : ''}${esc(song.title)}</h2>` +
      (song.artist ? `<div class="artist">${esc(song.artist)}</div>` : '') +
      `<div class="info">${info.join('<span class="sep">·</span>')}</div>` +
      (strums.length ? `<div class="strums">${piano ? 'Rhythmus' : 'Anschlag'} ${strums.map(p => strumHTML(p, song.bpb, piano)).join(' ')}</div>` : '') +
      `<div class="diags">${diag}</div></header>`;
    const secs = sectionsOf(song);
    // Passt das Lied nicht auf eine Seite und sind die Zeilen kurz → zweispaltig
    const nLines = secs.reduce((n, s) => n + (s.repeat ? 1 : s.lines.length), 0);
    const staves = piano && song.melody && song.melody.length > 0;
    const estMM = 62 + (diag ? (piano ? 6 : 0) : -20) + nLines * (staves ? 23 : 8.4) + secs.length * 6.5;
    const maxLen = Math.max(0, ...song.lines.map(l => l.text.length + (l.instrumental ? l.chords.length * 4 : 0)));
    const two = !staves && estMM > 265 && maxLen <= 46;
    h += `<div class="body${two ? ' two' : ''}">`;
    for (const s of secs) {
      const cls = s.kind === 'chorus' ? ' chorus' : '';
      if (s.repeat) { h += `<section class="sec rep${cls}"><h3>${esc(s.label || 'Refrain')}</h3><p class="again">wie oben</p></section>`; continue; }
      h += `<section class="sec${cls}${staves ? ' wst' : ''}">` + (s.label ? `<h3>${esc(s.label)}</h3>` : '') +
        s.lines.map(l => chordLineHTML(l, song, staves)).join('') + '</section>';
    }
    return h + '</div></article>';
  }

  function guitarOverview(songs) {
    return '<table class="ovw"><thead><tr><th>#</th><th>Lied</th><th>Tonart</th><th>Kapo</th><th>Tempo</th><th>Takt</th><th>Dauer</th></tr></thead><tbody>' +
      songs.map((s, i) => `<tr><td>${i + 1}</td><td>${esc(s.title)}</td><td>${esc(s.key || '–')}</td><td>${s.capo || '–'}</td>` +
        `<td>${Math.round(s.bpm)}</td><td>${esc(s.time)}</td><td>${BT.fmtTime(s.totalBeats * 60 / s.bpm)}</td></tr>`).join('') +
      '</tbody></table>';
  }

  const CSS = `
    @page { size: A4; margin: 15mm 15mm 16mm; }
    @page { @bottom-center { content: counter(page) " / " counter(pages); font: 9pt "Noto Sans", "Segoe UI", Arial, sans-serif; color: #888; } }
    * { box-sizing: border-box; margin: 0; padding: 0; }
    html { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
    body { font-family: "Noto Sans", "Segoe UI", Roboto, Arial, sans-serif; color: #111; }
    .cover { padding-top: 30mm; text-align: center; break-after: page; }
    .cover .brand { font-size: 11pt; letter-spacing: .25em; text-transform: uppercase; color: #9a7b00; font-weight: 700; }
    .cover h1 { font-size: 30pt; margin: 6mm 0 2mm; }
    .cover .date { font-size: 13pt; color: #555; }
    .cover .kind { margin-top: 3mm; font-size: 12pt; color: #333; font-weight: 600; }
    .toc { margin: 14mm auto 0; text-align: left; display: inline-block; font-size: 14pt; line-height: 1.75; }
    .toc li { padding-left: 2mm; }
    .song header h2 { font-size: 20pt; line-height: 1.2; }
    .song .no { display: inline-block; min-width: 1.6em; color: #b08c00; }
    .song .artist { font-size: 9.5pt; color: #666; margin-top: 1mm; }
    .sec h3 { font-size: 9pt; letter-spacing: .14em; text-transform: uppercase; color: #9a7b00; margin-bottom: 1mm; }
    .sec { break-inside: avoid; }
    .again { font-style: italic; color: #777; }

    /* Sänger */
    body.sing .song { break-inside: avoid; margin-bottom: 9mm; }
    body.sing .song + .song { border-top: .4mm solid #ddd; padding-top: 6mm; }
    body.sing .song header { margin-bottom: 4mm; }
    body.sing .sec { margin-bottom: 4mm; }
    body.sing .sec p { font-size: 14pt; line-height: 1.38; }
    body.sing .sec.chorus { padding-left: 5mm; border-left: 1.2mm solid #f0d46a; }
    body.sing .sec.chorus p { font-style: italic; }

    /* Gitarre */
    body.guitar .gsong { break-before: page; }
    body.guitar .cover + .gsong { break-before: auto; }
    body.guitar .gsong header { border-bottom: .4mm solid #ccc; padding-bottom: 3mm; margin-bottom: 4mm; }
    .info { margin-top: 2mm; font-size: 10.5pt; color: #333; }
    .info .sep { color: #bbb; margin: 0 2.2mm; }
    .strums { margin-top: 2mm; font-size: 10pt; color: #333; display: flex; align-items: center; gap: 3mm; flex-wrap: wrap; }
    .strum { display: inline-flex; gap: .6mm; }
    .strum .sl { display: inline-flex; flex-direction: column; align-items: center; width: 6.2mm; padding: .6mm 0; border: .25mm solid #ccc; border-radius: 1mm; }
    .strum .sl b { font-size: 12pt; line-height: 1; }
    .strum .sl i { font-style: normal; font-size: 7pt; color: #777; }
    .strum .sl.rest b { color: #bbb; }
    .diags { display: flex; flex-wrap: wrap; gap: 2mm 3mm; margin-top: 3mm; }
    .cd { width: 17mm; text-align: center; }
    .cd figcaption { font-weight: 800; font-size: 11pt; }
    .cd svg { width: 17mm; height: auto; display: block; }
    .cd.pk { width: 34mm; }
    .cd.pk svg { width: 34mm; }
    .piano-svg .k { stroke: #222; stroke-width: .7; }
    .piano-svg .k.w { fill: #fff; }
    .piano-svg .k.b { fill: #222; }
    .piano-svg .k.w.on { fill: #4a8fe0; }
    .piano-svg .k.b.on { fill: #1d5fb0; }
    .piano-svg .k.bass { fill: #f2a54a; }
    .piano-svg .mid-c { fill: #999; }
    .cl.wst { flex-wrap: wrap; break-inside: avoid; margin-top: 1.5mm; }
    .cl .staff { flex-basis: 100%; }
    .cl .staff svg { height: 14mm; width: auto; max-width: 100%; display: block; }
    .staff-svg .sl, .staff-svg .bar { stroke: #555; stroke-width: .8; }
    .sec.wst { break-inside: auto; }
    .staff-svg .nh, .staff-svg .stem, .staff-svg .flag { stroke: #111; stroke-width: 1.4; fill: none; }
    .staff-svg .nh { fill: #111; }
    .staff-svg .nh.hollow { fill: none; }
    .staff-svg .dot, .staff-svg .acc, .staff-svg .rest { fill: #111; }
    .staff-svg .acc { font: 13px "Noto Sans Symbols 2", "Segoe UI Symbol", "DejaVu Sans", sans-serif; }
    .staff-svg .clef { fill: #111; font: 38px "Noto Music", "Segoe UI Symbol", "Apple Symbols", serif; }
    .nodiag { height: 17mm; display: flex; align-items: center; justify-content: center; color: #aaa; border: .25mm dashed #ccc; border-radius: 1mm; }
    .chord-svg .fret { stroke: #888; stroke-width: 1; }
    .chord-svg .string { stroke: #444; stroke-width: 1.1; }
    .chord-svg .nut { fill: #111; }
    .chord-svg .dot, .chord-svg .barre { fill: #111; }
    .chord-svg .open { fill: none; stroke: #111; stroke-width: 1.5; }
    .chord-svg text { fill: #111; font: 700 12px sans-serif; }
    body.guitar .sec { margin-bottom: 3mm; }
    body.guitar .sec.chorus { padding-left: 4mm; border-left: 1.2mm solid #f0d46a; }
    .cl { position: relative; font-size: 11.5pt; line-height: 1.12; margin-bottom: .9mm; padding-right: 10mm; break-inside: avoid; }
    .body.two { column-count: 2; column-gap: 9mm; column-rule: .2mm solid #e2e2e2; }
    .ck { display: inline-block; white-space: pre; vertical-align: bottom; }
    .ck b { display: block; min-height: 1.15em; color: #0b4fa8; font-weight: 800; padding-right: .5em; font-size: .92em; }
    .ck i { display: block; font-style: normal; }
    .cl.instr .ck b { padding-right: 1.4em; }
    .len { position: absolute; right: 0; bottom: .1em; font-size: 8pt; color: #999; }
    .ovw { margin: 12mm auto 0; border-collapse: collapse; font-size: 11pt; min-width: 150mm; }
    .ovw th { text-align: left; font-size: 8.5pt; letter-spacing: .08em; text-transform: uppercase; color: #777; border-bottom: .4mm solid #ccc; padding: 1.5mm 3mm; }
    .ovw td { border-bottom: .2mm solid #e4e4e4; padding: 1.8mm 3mm; }
    .ovw td:first-child { color: #b08c00; font-weight: 700; }
  `;

  function buildHTML({ mode, title, date, songs }) {
    const many = songs.length > 1;
    const kind = { guitar: many ? 'Gitarrenheft' : 'Gitarrenblatt', piano: many ? 'Klavierheft' : 'Klavierblatt' }[mode] ||
      (many ? 'Liedheft' : 'Textblatt');
    const instr = mode === 'guitar' || mode === 'piano';
    let body = '';
    if (many) {
      body += `<div class="cover"><div class="brand">SingSchmiede · ${kind}</div><h1>${esc(title || 'Programm')}</h1>` +
        (date ? `<div class="date">${esc(fmtDate(date))}</div>` : '') +
        (instr ? guitarOverview(songs) : `<ol class="toc">${songs.map(s => `<li>${esc(s.title)}</li>`).join('')}</ol>`) +
        '</div>';
    }
    body += songs.map((s, i) => instr ? guitarSong(s, many ? i + 1 : 0, mode === 'piano') : singSong(s, many ? i + 1 : 0)).join('');
    const docTitle = `${many ? title || 'Programm' : songs[0].title} – ${kind}`;
    return {
      title: docTitle,
      html: `<!DOCTYPE html><html lang="de"><head><meta charset="utf-8"><title>${esc(docTitle)}</title><style>${CSS}</style></head>` +
        `<body class="${instr ? 'guitar' + (mode === 'piano' ? ' piano' : '') : 'sing'}">${body}</body></html>`
    };
  }

  // Druckdialog über ein unsichtbares iframe öffnen (kein Popup nötig)
  function printBook(opts) {
    if (!opts.songs || !opts.songs.length) { alert('Keine Lieder zum Drucken.'); return; }
    const { title, html } = buildHTML(opts);
    let f = document.getElementById('printFrame');
    if (f) f.remove();
    f = document.createElement('iframe');
    f.id = 'printFrame';
    f.setAttribute('aria-hidden', 'true');
    Object.assign(f.style, { position: 'fixed', right: '0', bottom: '0', width: '0', height: '0', border: '0', visibility: 'hidden' });
    document.body.appendChild(f);
    const d = f.contentDocument;
    d.open(); d.write(html); d.close();
    const oldTitle = document.title;
    const go = () => {
      // Chrome nimmt den Seitentitel als Dateinamen für „Als PDF speichern“
      document.title = title;
      const restore = () => { document.title = oldTitle; };
      f.contentWindow.addEventListener('afterprint', restore, { once: true });
      setTimeout(restore, 60000);
      f.contentWindow.focus();
      f.contentWindow.print();
    };
    (d.fonts && d.fonts.ready ? d.fonts.ready : Promise.resolve()).then(() => setTimeout(go, 50));
  }

  BT.buildBook = buildHTML;
  BT.printBook = printBook;
})(window);
