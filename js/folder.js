/* SingSchmiede – Datenordner: Zugriff auf den SingSchmiede-Ordner (z. B. auf dem USB-Stick)
   über die File-System-Access-API von Chrome/Edge. Der gewählte Ordner wird in IndexedDB gemerkt,
   damit er beim nächsten Start ohne erneute Auswahl wieder verbunden werden kann. */
(function () {
  'use strict';
  const BT = window.BT = window.BT || {};

  /* ---------- Ordner-Griff in IndexedDB merken ---------- */
  function idb() {
    return new Promise((res, rej) => {
      const q = indexedDB.open('singschmiede', 1);
      q.onupgradeneeded = () => q.result.createObjectStore('kv');
      q.onsuccess = () => res(q.result);
      q.onerror = () => rej(q.error);
    });
  }
  async function idbGet(k) {
    const db = await idb();
    return new Promise((res, rej) => {
      const q = db.transaction('kv').objectStore('kv').get(k);
      q.onsuccess = () => res(q.result);
      q.onerror = () => rej(q.error);
    });
  }
  async function idbSet(k, v) {
    const db = await idb();
    return new Promise((res, rej) => {
      const t = db.transaction('kv', 'readwrite');
      if (v === undefined) t.objectStore('kv').delete(k); else t.objectStore('kv').put(v, k);
      t.oncomplete = () => res();
      t.onerror = () => rej(t.error);
    });
  }

  BT.createFolder = function () {
    const F = {
      supported: typeof window.showDirectoryPicker === 'function',
      root: null,
      name: ''
    };
    const PERM = { mode: 'readwrite' };

    // Beim Start: gemerkten Ordner holen. Ergebnis: 'none' | 'prompt' (Klick nötig) | 'ready'
    F.restore = async function () {
      if (!F.supported) return 'none';
      let h = null;
      try { h = await idbGet('root'); } catch (e) { return 'none'; }
      if (!h) return 'none';
      F.root = h;
      F.name = h.name;
      let s = 'prompt';
      try { s = await h.queryPermission(PERM); } catch (e) { /* alt */ }
      return s === 'granted' ? 'ready' : 'prompt';
    };
    // Gemerkten Ordner wieder freigeben (braucht einen Klick)
    F.reconnect = async function () {
      if (!F.root) return false;
      try { return (await F.root.requestPermission(PERM)) === 'granted'; } catch (e) { return false; }
    };
    // Ordner neu wählen (braucht einen Klick)
    F.choose = async function () {
      const h = await window.showDirectoryPicker({ id: 'singschmiede', mode: 'readwrite' });
      F.root = h;
      F.name = h.name;
      try { await idbSet('root', h); } catch (e) { /* dann eben nur für diese Sitzung */ }
      return h;
    };
    F.forget = async function () { F.root = null; F.name = ''; try { await idbSet('root', undefined); } catch (e) { /* egal */ } };

    /* ---------- Dateien ---------- */
    async function dir(path, create) {
      let d = F.root;
      for (const part of path.split('/').filter(Boolean)) d = await d.getDirectoryHandle(part, { create: !!create });
      return d;
    }
    const split = p => { const i = p.lastIndexOf('/'); return [p.slice(0, i), p.slice(i + 1)]; };
    // Datei lesen → { buf, lastModified } oder null, wenn es sie nicht gibt
    F.read = async function (path) {
      const [d, n] = split(path);
      try {
        const f = await (await (await dir(d)).getFileHandle(n)).getFile();
        return { buf: await f.arrayBuffer(), lastModified: f.lastModified };
      } catch (e) {
        if (e && e.name === 'NotFoundError') return null;
        throw e;
      }
    };
    // Datei schreiben → lastModified der neuen Fassung
    F.write = async function (path, text) {
      const [d, n] = split(path);
      const fh = await (await dir(d, true)).getFileHandle(n, { create: true });
      const w = await fh.createWritable();
      await w.write(new Blob([text], { type: 'text/plain;charset=utf-8' }));
      await w.close();
      return (await fh.getFile()).lastModified;
    };
    F.remove = async function (path) {
      const [d, n] = split(path);
      try { await (await dir(d)).removeEntry(n); } catch (e) { /* schon weg */ }
    };
    // Dateien eines Unterordners → [{ name, path, lastModified, file }]
    F.list = async function (path) {
      let d;
      try { d = await dir(path); } catch (e) { return []; }
      const out = [];
      for await (const h of d.values()) {
        if (h.kind !== 'file') continue;
        const f = await h.getFile();
        out.push({ name: h.name, path: path + '/' + h.name, lastModified: f.lastModified, file: f });
      }
      return out.sort((a, b) => a.name.localeCompare(b.name, 'de'));
    };
    F.has = async function (name) {
      try { await F.root.getFileHandle(name); return true; } catch (e) { /* keine Datei */ }
      try { await F.root.getDirectoryHandle(name); return true; } catch (e) { return false; }
    };
    return F;
  };
})();
