/* Browser-Smoke-Test: öffnet Steuerpult und Anzeigen über file:// in Chromium.
 * Rot bei Konsolenfehlern, unbehandelten Ausnahmen und Anfragen ins Internet.
 *
 *   cd tests/browser && npm ci && npx playwright install chromium && npm test
 * Mit vorhandenem Browser statt Download: CHROMIUM=/usr/bin/chromium npm test */
'use strict';
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('playwright');

const ROOT = path.join(__dirname, '..', '..');
const url = (file, query = '') => pathToFileURL(path.join(ROOT, file)).href + query;
const SONG = 'Alle Jahre wieder';
const LOCAL = /^(file|data|blob|about):/;

let browser;
before(async () => { browser = await chromium.launch({ executablePath: process.env.CHROMIUM || undefined }); });
after(async () => { if (browser) await browser.close(); });

// Frischer Kontext je Test. Die Ereignisse des Kontexts erfassen auch Popups und die Vorschau-iframes.
async function withContext(fn) {
  const context = await browser.newContext({ viewport: { width: 1400, height: 900 } });
  context.setDefaultTimeout(10000);
  const problems = [];
  context.on('console', m => { if (m.type() === 'error') problems.push('Konsole: ' + m.text()); });
  context.on('weberror', e => problems.push('Ausnahme: ' + (e.error().stack || e.error())));
  context.on('request', r => { if (!LOCAL.test(r.url())) problems.push('Netzwerk: ' + r.url()); });
  context.on('page', p => p.on('websocket', w => problems.push('Netzwerk: ' + w.url())));
  await context.route(u => !LOCAL.test(u.href), r => r.abort());
  let failure;
  try { await fn(context); } catch (e) { failure = e; }
  await context.close();
  assert.deepEqual(problems, [], 'Fehler im Browser' + (failure ? ` (außerdem: ${failure.message})` : ''));
  if (failure) throw failure;
}

// Steuerpult mit leerem Speicher öffnen und ein mitgeliefertes Lied aus dem Liederbuch laden
async function openControl(context) {
  const page = await context.newPage();
  await page.goto(url('index.html'));
  await page.locator('#dlgFolderLater').click();   // Frage nach dem Datenordner
  await page.locator('[data-tab="lib"]').click();
  await page.locator('#libList li', { hasText: SONG }).locator('.t').click();
  await page.locator('#songTitle', { hasText: SONG }).waitFor();
  return page;
}

// Anzeige wie im Betrieb über das Steuerpult öffnen; nur so bekommt sie ein Lied
async function openView(context, mode) {
  const control = await openControl(context);
  const button = { sing: '#openSing', guitar: '#openGuitar', piano: '#openPiano' }[mode];
  const [view] = await Promise.all([context.waitForEvent('page'), control.locator(button).click()]);
  assert.equal(new URL(view.url()).search, '?mode=' + mode);
  await view.locator('#wait').waitFor({ state: 'hidden' });
  return { control, view };
}

test('Steuerpult zeigt das Lied, auch in den Vorschauen', () => withContext(async context => {
  const page = await openControl(context);
  assert.ok(await page.locator('#sections > *').count() > 0, 'keine Abschnitte');
  await page.frameLocator('#pvSing').locator('#sCur', { hasText: SONG }).waitFor();
  await page.frameLocator('#pvGuitar').locator('#gTitle', { hasText: SONG }).waitFor();
}));

test('Gesang zeigt das Lied und läuft mit', () => withContext(async context => {
  const { control, view } = await openView(context, 'sing');
  await view.locator('#sTitle', { hasText: SONG }).waitFor();
  await view.locator('#sCur', { hasText: SONG }).waitFor();
  await control.locator('[data-act="nextLine"]').click();
  await view.locator('#sCur', { hasText: 'kommt das Christuskind' }).waitFor();
  await control.locator('#btnPlay').click();
  await view.locator('#countin.on').waitFor();
}));

test('Gitarre zeigt Lied, Akkord und Griffbild', () => withContext(async context => {
  const { view } = await openView(context, 'guitar');
  await view.locator('#gTitle', { hasText: SONG }).waitFor();
  await view.locator('#gLyrics', { hasText: 'Alle Jahre' }).waitFor();
  await view.locator('#gNow', { hasText: /^D$/ }).waitFor();
  await view.locator('#gNowDiag svg.chord-svg').waitFor();
}));

test('Klavier zeigt Lied, Tastenbild und Noten', () => withContext(async context => {
  const { view } = await openView(context, 'piano');
  await view.locator('#gTitle', { hasText: SONG }).waitFor();
  await view.locator('#gNowDiag svg.piano-svg').waitFor();
  await view.locator('#gLyrics .staff-svg .mn').first().waitFor();
}));

for (const mode of ['sing', 'guitar', 'piano']) {
  test(`view.html?mode=${mode} wartet ohne Steuerpult`, () => withContext(async context => {
    const page = await context.newPage();
    await page.goto(url('view.html', '?mode=' + mode));
    await page.locator('#wait.on').waitFor();
    await page.locator('body.mode-' + mode).waitFor();
  }));
}
