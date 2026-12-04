// ==UserScript==
// @name        Twitter Share Button De-H*tlerizer
// @author      shy
// @homepageURL https://git.shy.tokyo
// @namespace   local.x-cleanurl
// @version     0.1.6
// @description Strips share-tracking params from context menu and swaps post links to an embed-fixer; random by default, hold shift for strict.
// @icon        https://files.catbox.moe/0ostr1.png
// @match       https://x.com/*
// @match       https://twitter.com/*
// @run-at      document-start
// @grant       none
// @noframes
// ==/UserScript==

(() => {
  'use strict';

  /* ------------------------------ config ------------------------------ */
  const STRIP = new Set([
    'a', 's', 't',
    'ref_src', 'ref_url', 'refsrc',
    'cn', 'src', 'twclid',
    'twcamp', 'twterm', 'twgr', 'twcon',
    'spm', 'mx', 'share_id', 'igshid',
  ]);
  const STRIP_PREFIX = /^utm_/i;
  const KEEP = new Set(['q', 'f', 'pf', 'lf']);

  const FIXER = {
    mode: 'random',         // 'random' | 'serious' | 'off'
    serious: 'fixupx.com',  // used by 'serious' mode and by SHIFT+click
    pool: [                 // used by 'random', set custom ones here, or remove ones you don't want
      'girlcockx.com',
      'hotyurisex.com',
      'mpregx.com',
      'yiffx.com',
      'autistic.kids',
      'faggotx.com',
      'peepeepoopoodumdumtwitterx.org',
    ],
    shiftForSerious: true,   // hold SHIFT while clicking Copy link -> 'serious'
    pickPer: 'copy',         // 'copy' = new random per copy | 'session' = one per page load
    statusOnly: true,
  };

  const CLEAN_ADDRESS_BAR = true;
  const REWRITE_HREFS     = false;
  const DEBUG = false;
  /* ---------------------------------------------------------------------- */

  const HOST_RE     = /^(?:www\.|mobile\.)?(?:x|twitter)\.com$/i;
  const URL_RE      = /https?:\/\/(?:www\.|mobile\.)?(?:x|twitter)\.com\/[^\s"'<>\\)\]]*/gi;
  const STATUS_PATH = /^\/(?:[A-Za-z0-9_]{1,15}|i|i\/web)\/status(?:es)?\/\d{5,25}(?:\/(?:video|photo|analytics)\/\d+)?\/?$/i;

  const log = (...a) => DEBUG && console.debug('[x-detrack]', ...a);

  /* --------------------------- shift tracking --------------------------- */
  let shiftHeld = false;
  const setShift = (v) => { shiftHeld = v; };
  addEventListener('keydown', (e) => { if (e.key === 'Shift') setShift(true); }, true);
  addEventListener('keyup',   (e) => { if (e.key === 'Shift') setShift(false); }, true);
  addEventListener('pointerdown', (e) => setShift(!!e.shiftKey), true);
  addEventListener('blur', () => setShift(false));
  document.addEventListener('visibilitychange', () => { if (document.hidden) setShift(false); });

  /* --------------------------- domain picking --------------------------- */
  let sessionDomain = null;
  let lastDomain = null;

  function randomDomain() {
    const usable = FIXER.pool.filter((d) => d !== lastDomain && d !== FIXER.serious);
    const list = usable.length ? usable : FIXER.pool.filter((d) => d !== FIXER.serious);
    if (!list.length) return FIXER.serious;
    const d = list[(Math.random() * list.length) | 0];
    lastDomain = d;
    return d;
  }

  function domainFor() {
    if (FIXER.mode === 'off') return null;
    if (FIXER.shiftForSerious && shiftHeld) return FIXER.serious;
    if (FIXER.mode === 'serious') return FIXER.serious;
    if (FIXER.pickPer === 'session') return sessionDomain || (sessionDomain = randomDomain());
    return randomDomain();
  }

  /* ---------------------------- url cleaning ---------------------------- */
  function cleanUrl(raw, domain) {
    let u;
    try { u = new URL(raw, location.href); } catch { return raw; }
    if (!HOST_RE.test(u.hostname)) return raw;

    const entries = [...u.searchParams.entries()];
    const kept = entries.filter(([k]) => {
      const key = k.toLowerCase();
      if (KEEP.has(key)) return true;
      if (STRIP.has(key)) return false;
      if (STRIP_PREFIX.test(key)) return false;
      return true;
    });

    const qs = kept
      .map(([k, v]) => (v === '' ? encodeURIComponent(k) : `${encodeURIComponent(k)}=${encodeURIComponent(v)}`))
      .join('&');
    const hash = u.hash && u.hash !== '#' ? u.hash : '';

    let origin = u.origin;
    if (domain && STATUS_PATH.test(u.pathname)) {
      if (!FIXER.statusOnly || STATUS_PATH.test(u.pathname)) origin = `https://${domain}`;
    }

    if (origin === u.origin && kept.length === entries.length) return raw;
    return origin + u.pathname + (qs ? '?' + qs : '') + hash;
  }

  function cleanText(value, swap) {
    if (value === null || value === undefined) return value;
    const s = String(value);
    if (!s || !/x\.com|twitter\.com/i.test(s)) return s;

    const domain = swap ? domainFor() : null;
    return s.replace(URL_RE, (m) => {
      const tail = (m.match(/[.,;:!]+$/) || [''])[0];
      const core = tail ? m.slice(0, -tail.length) : m;
      return cleanUrl(core, domain) + tail;
    });
  }

  /* -------------------------- patch utility -------------------------- */
  function patchFn(owner, prop, wrap) {
    try {
      const d = Object.getOwnPropertyDescriptor(owner, prop);
      if (!d || d.get || typeof d.value !== 'function') return false;
      Object.defineProperty(owner, prop, {
        value: wrap(d.value),
        writable: true,
        configurable: true,
        enumerable: d.enumerable || false,
      });
      return true;
    } catch (e) {
      log('patch failed:', prop, e);
      return false;
    }
  }

  /* --------------------------- clipboard --------------------------- */
  const CLIP = window.Clipboard && Clipboard.prototype;

  if (CLIP) {
    patchFn(CLIP, 'writeText', (orig) => function (data) {
      const out = cleanText(data, true);
      log('writeText →', out);
      return orig.call(this, out);
    });

    patchFn(CLIP, 'write', (orig) => async function (items) {
      try {
        const list = [...items];
        const out = [];
        let touched = false;

        for (const item of list) {
          if (item.types && item.types.includes('text/plain')) {
            const txt = await (await item.getType('text/plain')).text();
            const cleaned = cleanText(txt, true);
            if (cleaned !== txt) {
              const parts = {};
              for (const t of item.types) {
                if (t === 'text/plain') continue;
                parts[t] = await item.getType(t);
              }
              parts['text/plain'] = new Blob([cleaned], { type: 'text/plain' });
              out.push(new ClipboardItem(parts));
              touched = true;
              continue;
            }
          }
          out.push(item);
        }
        return orig.call(this, touched ? out : list);
      } catch (e) {
        log('write passthrough', e);
        return orig.call(this, items);
      }
    });

    patchFn(Document.prototype, 'execCommand', (orig) => function (cmd, ...rest) {
      if (!/^(?:copy|cut)$/i.test(String(cmd))) return orig.call(this, cmd, ...rest);
      const el = this.activeElement;
      if (!el || !/^(?:TEXTAREA|INPUT)$/.test(el.tagName)) return orig.call(this, cmd, ...rest);
      const before = el.value;
      const after = cleanText(before, true);
      if (after === before) return orig.call(this, cmd, ...rest);
      el.value = after;
      try { return orig.call(this, cmd, ...rest); }
      finally { el.value = before; }
    });
  }

  document.addEventListener('copy', (e) => {
    try {
      const sel = String((window.getSelection && window.getSelection()) || '').trim();
      if (!sel || !e.clipboardData || !/^https?:\/\//i.test(sel)) return;
      const cleaned = cleanText(sel, true);
      if (cleaned === sel) return;
      e.clipboardData.setData('text/plain', cleaned);
      e.preventDefault();
      log('selection copy →', cleaned);
    } catch (err) { log(err); }
  }, true);

  /* --------------------------- native share --------------------------- */
  patchFn(Navigator.prototype, 'share', (orig) => function (data) {
    if (data && typeof data === 'object') {
      const next = { ...data };
      if (next.url)   next.url   = cleanText(next.url, true);
      if (next.text)  next.text  = cleanText(next.text, true);
      if (next.title) next.title = cleanText(next.title, false);
      return orig.call(this, next);
    }
    return orig.call(this, data);
  });

  /* ---------------------------- address bar ---------------------------- */
  function cleanBar() {
    if (!CLEAN_ADDRESS_BAR) return;
    const href = location.href;
    const cleaned = cleanText(href, false);
    if (!cleaned || cleaned === href) return;
    try {
      history.replaceState(history.state, '', cleaned);
      log('bar →', cleaned);
    } catch (e) { log(e); }
  }

  for (const name of ['pushState', 'replaceState']) {
    patchFn(History.prototype, name, (orig) => function (state, title, url) {
      const next = url === undefined || url === null ? url : cleanText(String(url), false);
      return orig.call(this, state, title, next);
    });
  }

  /* ------------------------------ anchors ------------------------------ */
  function rewriteHrefs() {
    if (!REWRITE_HREFS) return;
    for (const a of document.querySelectorAll('a[href*="?"]')) {
      const before = a.getAttribute('href');
      const after = cleanText(before, false);
      if (after !== before) a.setAttribute('href', after);
    }
  }

  /* -------------------------------- init -------------------------------- */
  cleanBar();
  document.addEventListener('DOMContentLoaded', () => { cleanBar(); rewriteHrefs(); });
  window.addEventListener('load', cleanBar);
  window.addEventListener('popstate', cleanBar);
  setTimeout(cleanBar, 600);
  setTimeout(cleanBar, 2500);
})();
