// ==UserScript==
// @name        Twitter Download Button De-H*tlerizer
// @author      shy
// @homepageURL https://git.shy.tokyo
// @namespace   local.x-cobalt
// @version     0.9.15
// @description Hateful X Premium upsell button replaced with a useful cobalt forward. Replaces both right click context menu and share button menu, cleans up other bullshit you accidently click too.
// @icon        https://files.catbox.moe/0ostr1.png
// @match       https://x.com/*
// @match       https://twitter.com/*
// @run-at      document-start
// @grant       none
// @noframes
// ==/UserScript==

(() => {
  if (window.__xcobaltShare) return;
  window.__xcobaltShare = true;

  const KEY = 'xcobalt.hover.v1',
        MENU = '[role="menu"],[data-testid="Dropdown"]',
        ITEM = '[role="menuitem"]',
        ROW = 'data-cobalt-row', CLONE = 'data-cobalt-clone', INPLACE = 'data-cobalt-inplace',
        UA = 'data-cobalt-url', HID = 'data-cobalt-hidden', HOV = 'data-cobalt-hover',
        LINK = 'a[href*="/status/"]',
        NS = 'http://www.w3.org/2000/svg',
        LABEL = 'Download with cobalt', PREFIX = 'https://cobalt.tools/#',
        TR = 'background-color .15s ease',
        FB1 = 'rgba(127,127,127,.12)', FB2 = 'color-mix(in srgb,currentColor 10%,transparent)',
        CHEV = ['3.4 4 9.5 10 3.4 16', '10.5 4 16.6 10 10.5 16'];

  const S1 = document.createElement('style'), S2 = document.createElement('style');
  S1.textContent = `[${ROW}]{pointer-events:auto!important}[${HID}="1"]{display:none!important}`;

  const H = { bg: '', rad: '', tr: '', sig: '', at: 0 };
  const actSeq = new WeakMap();

  let row = null, anchor = null, wantIcon = false, placed = null, act0 = -1, miss = 0,
      hov = null, inside = false, pending = 0, checked = false, geomAt = 0, ptrAt = 0,
      seq = 0, learnTok = 0, lastEl = null, lastOpen = 0, raf = 0, timer = 0, due = 0;

  const bgc = n => { try { return getComputedStyle(n).backgroundColor || ''; } catch { return ''; } };
  const col = n => { try { return getComputedStyle(n).color || ''; } catch { return ''; } };
  const paintC = c => !!c && c !== 'transparent' && c !== 'rgba(0, 0, 0, 0)';
  const label = e => (e.textContent || '').replace(/\s+/g, ' ').trim().toLowerCase();
  const href = a => (a ? (a.getAttribute('href') || a.href || null) : null);
  const target = () => (lastEl && lastEl.nodeType === 1 ? lastEl : null);
  const clearT = () => { if (pending) { clearTimeout(pending); pending = 0; } };

  const status = h => {
    if (!h) return null;
    try {
      const u = new URL(h, location.origin);
      const m = u.pathname.match(/^\/([^/]+)\/status\/(\d{5,25})/);
      if (m) return `https://x.com/${m[1]}/status/${m[2]}`;
      const a = u.pathname.match(/\/status(?:es)?\/(\d{5,25})/);
      return a ? `https://x.com/i/status/${a[1]}` : null;
    } catch { return null; }
  };

  const urlOf = h => { const c = status(h); return c ? PREFIX + c : null; };

  function tlink(s) {
    if (!s || !s.querySelector) return null;
    const t = s.querySelector(LINK + ' time');
    return t && t.closest ? t.closest(LINK) : null;
  }

  function resolve(el) {
    for (const n of [el, lastEl, document.activeElement]) {
      if (!n || n.nodeType !== 1) continue;
      const own = n.closest ? n.closest(LINK) : null;
      if (own && own.querySelector('time')) { const h = href(own); if (h) return h; }
      let i = 0;
      for (let p = n; p && p !== document.body && i++ < 64; p = p.parentElement) {
        const a = tlink(p);
        if (a) { const h = href(a); if (h) return h; }
      }
    }
    return status(location.pathname) ? location.href : null;
  }

  function host(root) {
    if (!root) return null;
    const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    let n;
    while ((n = w.nextNode())) {
      if (!n.nodeValue || !n.nodeValue.trim()) continue;
      const p = n.parentElement;
      if (!p || p.closest('svg')) continue;
      return p;
    }
    return null;
  }

  const boot = () => {
    const h = document.head || document.documentElement;
    if (!h) return;
    if (!S1.isConnected) h.append(S1);
    if (!S2.isConnected) h.append(S2);
  };

  function hoverCss() {
    const c = H.bg;
    const bg = c ? `background-color:${c}!important;`
                 : `background-color:${FB1}!important;background-color:${FB2}!important;`;
    const t = `[${ROW}][${HOV}="1"]{${bg}${H.rad ? `border-radius:${H.rad};` : ''}transition:${H.tr || TR};}` +
              `[${ROW}] *{background-color:transparent!important;background-image:none!important;}`;
    if (S2.textContent !== t) S2.textContent = t;
  }

  function save() {
    try {
      if (H.bg) localStorage.setItem(KEY, JSON.stringify({ bg: H.bg, rad: H.rad, tr: H.tr, sig: H.sig }));
      else localStorage.removeItem(KEY);
    } catch {}
  }

  try {
    const o = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (o && o.bg) { H.bg = o.bg; H.rad = o.rad || ''; H.tr = o.tr || ''; H.sig = o.sig || ''; }
  } catch {}

  function paint(on, force) {
    if (!row) { hov = on; return; }
    if (hov === on) return;
    if (on && !force && ptrAt <= geomAt) return;
    hov = on;
    if (on) {
      row.setAttribute(HOV, '1');
      try {
        row.style.transition = H.tr || TR;
        if (H.bg) row.style.setProperty('background-color', H.bg, 'important');
        if (H.rad) row.style.setProperty('border-radius', H.rad, 'important');
      } catch {}
    } else {
      row.removeAttribute(HOV);
      try { row.style.removeProperty('background-color'); row.style.removeProperty('border-radius'); } catch {}
    }
  }

  function setHover(on) {
    clearT();
    if (!row) { hov = on; return; }
    if (on && !H.bg) {
      inside = true;
      pending = setTimeout(() => { pending = 0; paint(true, true); }, 180);
      return;
    }
    paint(on, false);
  }

  function sync() {
    if (!row) { hov = null; inside = false; return; }
    let h = false;
    try { h = row.matches(':hover'); } catch {}
    if (!h || ptrAt <= geomAt) { inside = false; setHover(false); return; }
    if (inside) setHover(true);
  }

  function read(item) {
    const m = item.closest(MENU);
    if (!m) return;

    const sib = [...m.querySelectorAll(ITEM)].find(n =>
      n !== item && !n.hasAttribute(ROW) && n.getAttribute(HID) !== '1' && n.isConnected);

    const A = [item, ...item.querySelectorAll('*')].slice(0, 8);
    const B = sib ? [sib, ...sib.querySelectorAll('*')].slice(0, 8) : [];

    let i = -1;
    for (let k = 0; k < A.length; k++) {
      const c = bgc(A[k]);
      if (!paintC(c)) continue;
      if (B[k] && bgc(B[k]) === c) continue;
      i = k;
      break;
    }
    if (i < 0) i = A.findIndex(n => paintC(bgc(n)));
    if (i < 0) return;

    const c = bgc(A[i]);
    if (!paintC(c)) return;

    let rad = '', tr = '';
    try {
      const s = getComputedStyle(A[i]);
      rad = s.borderRadius && s.borderRadius !== '0px' ? s.borderRadius : '';
      tr = s.transition && s.transition !== 'all 0s ease 0s' ? s.transition : '';
    } catch {}

    const same = c === H.bg;
    H.bg = c;
    if (rad) H.rad = rad;
    if (tr) H.tr = tr;
    if (!H.sig) H.sig = col(item);
    H.at = performance.now();
    if (same) return;

    save();
    hoverCss();
    paint(false, true);
    if (inside && row) paint(true, true);
  }

  function learn(item) {
    if (!item || !item.isConnected) return;
    if (H.at && performance.now() - H.at < 1500) return;
    const t = ++learnTok;
    const go = () => { if (t === learnTok && item.isConnected) read(item); };
    setTimeout(go, 40);
    setTimeout(go, 130);
    setTimeout(go, 320);
  }

  function checkStore(m) {
    if (checked) return;
    checked = true;
    if (!H.bg) return;
    const n = native(m);
    if (!n) { checked = false; return; }
    if (!H.sig) { H.sig = col(n); save(); return; }
    const c = col(n);
    if (!c || c === H.sig) return;
    H.bg = H.rad = H.tr = H.sig = '';
    try { localStorage.removeItem(KEY); } catch {}
    hoverCss();
  }

  function onScreen(e) {
    if (!e || !e.isConnected) return false;
    let r;
    try { r = e.getBoundingClientRect(); } catch { return false; }
    if (r.width < 60 || r.height < 24) return false;
    if (r.right <= 0 || r.bottom <= 0 || r.left >= innerWidth || r.top >= innerHeight) return false;
    let s;
    try { s = getComputedStyle(e); } catch { return true; }
    return s.display !== 'none' && s.visibility !== 'hidden' && !(parseFloat(s.opacity) < 0.05);
  }

  const topMenus = () => [...document.querySelectorAll(MENU)].filter(m => !m.querySelector(MENU));

  function native(m) {
    if (!m) return null;
    for (const e of m.querySelectorAll(ITEM)) {
      if (e.hasAttribute(ROW) || e.getAttribute(HID) === '1') continue;
      const r = e.getBoundingClientRect();
      if (r.width > 20 && r.height > 8) return e;
    }
    return null;
  }

  function isShare(m) {
    let c = false;
    for (const e of m.querySelectorAll(ITEM)) {
      const t = label(e);
      if (t.includes('copy video address') || t.includes('copy link at current time')) return false;
      if (t === 'copy link') c = true;
    }
    return c;
  }

  function draw(svg, px) {
    if (!svg) return false;
    const P = px > 4 && px < 64 ? px : 18.75;
    let V = 24;
    const vb = svg.getAttribute('viewBox');
    if (vb) {
      const p = vb.trim().split(/[\s,]+/).map(Number);
      if (p.length === 4 && p[2] > 0) V = p[2];
    } else {
      svg.setAttribute('viewBox', '0 0 20 20');
      V = 20;
    }
    svg.replaceChildren();
    svg.setAttribute('fill', 'none');
    const g = document.createElementNS(NS, 'g');
    g.setAttribute('transform', `scale(${(V / 20).toFixed(4)})`);
    const sw = (40 / P).toFixed(2);
    for (const pts of CHEV) {
      const p = document.createElementNS(NS, 'polyline');
      p.setAttribute('points', pts);
      p.setAttribute('fill', 'none');
      p.setAttribute('stroke', 'currentColor');
      p.setAttribute('stroke-width', sw);
      p.setAttribute('stroke-linecap', 'round');
      p.setAttribute('stroke-linejoin', 'round');
      g.appendChild(p);
    }
    svg.appendChild(g);
    return true;
  }

  function relabel(r, wi) {
    const h = host(r);
    if (!h) return false;
    if ((h.textContent || '').trim() !== LABEL) { h.textContent = LABEL; geomAt = performance.now(); }
    h.style.whiteSpace = 'nowrap';
    const s = r.querySelector('svg');
    if (s) {
      if (wi) draw(s, s.getBoundingClientRect().width);
      else { s.remove(); geomAt = performance.now(); }
      s.setAttribute('aria-hidden', 'true');
      s.setAttribute('focusable', 'false');
    }
    return true;
  }

  function stamp(r) {
    r.setAttribute(ROW, '1');
    r.setAttribute(CLONE, '1');
    r.setAttribute('role', 'menuitem');
    r.setAttribute('tabindex', '0');
    r.setAttribute('aria-label', LABEL);
    r.setAttribute('data-testid', 'cobalt-download');
    for (const a of ['id', 'aria-selected', 'aria-checked', 'aria-expanded', 'aria-haspopup', HOV, HID])
      r.removeAttribute(a);
    for (const e of r.querySelectorAll('[id]')) e.removeAttribute('id');
    for (const e of r.querySelectorAll('[data-testid]')) e.setAttribute('data-testid', 'cobalt-inner');
  }

  function adopt(m, wi) {
    const n = [...m.querySelectorAll(ITEM)].find(e => !e.hasAttribute(ROW) && label(e) === 'download video');
    if (!n || (wi && !n.querySelector('svg'))) return null;
    if (!H.sig) H.sig = col(n);
    stamp(n);
    n.setAttribute(INPLACE, '1');
    n.style.removeProperty('background-color');
    n.style.removeProperty('border-radius');
    if (!relabel(n, wi)) return null;
    anchor = null;
    geomAt = performance.now();
    return n;
  }

  function clone(m, wi) {
    const n = native(m);
    if (!n || (wi && !n.querySelector('svg'))) return null;
    const r = n.cloneNode(true);
    r.removeAttribute(INPLACE);
    stamp(r);
    r.style.removeProperty('background-color');
    r.style.removeProperty('border-radius');
    if (!relabel(r, wi)) return null;
    anchor = n;
    return r;
  }

  function place(r, m) {
    if (r.hasAttribute(INPLACE) && m.contains(r)) return;
    let a = anchor;
    if (!a || a === r || !a.isConnected || !m.contains(a)) a = native(m);
    if (a && a !== r && a.parentElement) {
      anchor = a;
      if (r.parentElement === a.parentElement && r.nextElementSibling === a) return;
      a.parentElement.insertBefore(r, a);
      geomAt = performance.now();
      return;
    }
    if (r.parentElement !== m) { m.appendChild(r); geomAt = performance.now(); }
  }

  function hide(m) {
    let ch = false;
    for (const e of m.querySelectorAll(ITEM)) {
      if (e.hasAttribute(ROW) || e.getAttribute(HID) === '1') continue;
      const t = label(e);
      if (!(t === 'download video' || /^(?:send via chat|share via chat|send in a chat)$/.test(t) || t.startsWith('share post via'))) continue;
      e.setAttribute(HID, '1');
      ch = true;
      let p = e;
      while (p.parentElement && p.parentElement !== m) p = p.parentElement;
      if (p !== e && p.getAttribute(HID) !== '1') p.setAttribute(HID, '1');
    }
    if (ch) geomAt = performance.now();
  }

  function drop() {
    if (row) {
      try {
        if (row.hasAttribute(INPLACE)) {
          for (const a of [ROW, CLONE, INPLACE, UA, HOV]) row.removeAttribute(a);
          row.setAttribute(HID, '1');
        } else row.remove();
      } catch {}
      geomAt = performance.now();
    }
    row = null; anchor = null; inside = false; hov = null; clearT();
  }

  const pick = ms => ms.reduce((b, m) => {
    const s = m.querySelectorAll(ITEM).length * 1e4 + (actSeq.get(m) || 0);
    return !b || s > b.s ? { m, s } : b;
  }, null)?.m || null;

  function sweep() {
    boot();

    const all = topMenus();
    if (row && !row.isConnected) drop();

    const live = all.filter(onScreen);
    if (!live.length) {
      if (row) drop();
      placed = null; act0 = -1; miss = 0;
      return;
    }

    for (const m of all)
      for (const r of m.querySelectorAll(`[${ROW}]`))
        if (r !== row) { r.remove(); geomAt = performance.now(); }

    const m = pick(live);
    if (!m) return;

    checkStore(m);

    const act = actSeq.get(m) || 0;
    if (m !== placed || act !== act0) {
      if (row) row.removeAttribute(UA);
      placed = m; act0 = act; miss = 0;
      setHover(false);
    }

    const wi = isShare(m);
    if (row && wantIcon !== wi) drop();
    if (!row) {
      row = adopt(m, wi) || clone(m, wi);
      if (!row) return;
      wantIcon = wi; inside = false; hov = null;
      hoverCss();
    } else if (row.hasAttribute(INPLACE)) relabel(row, wi);

    if (!row.getAttribute(UA) && miss < 3) {
      const u = urlOf(resolve(target()));
      if (u) row.setAttribute(UA, u);
      else miss++;
    }

    place(row, m);
    for (const o of all) if (o !== m) hide(o);
    hide(m);
    sync();
  }

  function flush() {
    raf = 0;
    if (timer) { clearTimeout(timer); timer = 0; }
    if (!document.hidden) { try { sweep(); } catch {} }
  }

  const now = () => { if (!raf) raf = requestAnimationFrame(flush); };

  function soon(d) {
    if (raf) return;
    const t = d == null ? 140 : d, at = performance.now() + t;
    if (timer) { if (at < due - 4) clearTimeout(timer); else return; }
    due = at;
    timer = setTimeout(flush, t);
  }

  new MutationObserver(ms => {
    let hit = false;
    for (const mu of ms) {
      if (mu.type !== 'childList') continue;
      const t = mu.target;
      if (t && t.nodeType === 1 && (t === document.head || (t.closest && t.closest(`[${ROW}]`)))) continue;
      let m = t && t.nodeType === 1 && t.closest ? t.closest(MENU) : null;
      if (!m) {
        for (const n of mu.addedNodes) {
          if (n.nodeType !== 1 || (n.hasAttribute && n.hasAttribute(ROW))) continue;
          if (n.matches && n.matches(MENU)) { m = n; break; }
          if (n.childElementCount && n.childElementCount <= 3) {
            const i = n.querySelector(MENU);
            if (i) { m = i; break; }
          }
        }
      }
      if (!m) continue;
      actSeq.set(m, ++seq);
      hit = true;
    }
    hit ? now() : soon();
  }).observe(document, { childList: true, subtree: true });

  document.addEventListener('visibilitychange', () => { if (!document.hidden) now(); }, true);

  document.addEventListener('pointerover', ev => {
    ptrAt = performance.now();
    const t = ev.target;
    if (!t || !t.closest) return;
    const r = t.closest(`[${ROW}]`);
    if (r) { if (r === row) { inside = true; setHover(true); } return; }
    const it = t.closest(ITEM);
    if (!it || it.hasAttribute(ROW) || !it.closest(MENU)) return;
    if (!H.sig) H.sig = col(it);
    learn(it);
  }, true);

  document.addEventListener('pointerout', ev => {
    const t = ev.target;
    if (!t || !t.closest) return;
    const r = t.closest(`[${ROW}]`);
    if (!r || r !== row) return;
    if (ev.relatedTarget && r.contains(ev.relatedTarget)) return;
    inside = false;
    setHover(false);
  }, true);

  document.addEventListener('pointermove', ev => {
    if (inside !== true && !pending) return;
    const t = ev.target;
    if (t && t.closest && t.closest(`[${ROW}]`)) return;
    inside = false;
    setHover(false);
  }, { capture: true, passive: true });

  window.addEventListener('blur', () => { inside = false; setHover(false); });

  for (const type of ['scroll', 'wheel', 'keydown', 'pointerdown'])
    document.addEventListener(type, () => { if (row) soon(30); }, { capture: true, passive: true });

  function rowFrom(ev) {
    if (typeof ev.composedPath === 'function')
      for (const n of ev.composedPath())
        if (n && n.nodeType === 1 && n.hasAttribute && n.hasAttribute(ROW)) return n;
    const t = ev.target;
    return t && t.closest ? t.closest(`[${ROW}]`) : null;
  }

  function open(r) {
    const t = Date.now();
    if (t - lastOpen < 600) return;
    lastOpen = t;
    let u = r.getAttribute(UA);
    if (!u) { u = urlOf(resolve(target())); if (u) r.setAttribute(UA, u); }
    if (!u) return;
    window.open(u, '_blank', 'noopener,noreferrer');
  }

  function press(ev) {
    if (ev.button !== undefined && ev.button !== 0) return;
    const r = rowFrom(ev);
    if (!r) return;
    ev.preventDefault();
    ev.stopPropagation();
    open(r);
  }

  for (const type of ['pointerdown', 'mousedown', 'mouseup', 'click', 'touchstart'])
    window.addEventListener(type, press, { capture: true, passive: false });

  window.addEventListener('keydown', ev => {
    if (ev.key !== 'Enter' && ev.key !== ' ') return;
    const el = document.activeElement;
    if (!el || !el.hasAttribute || !el.hasAttribute(ROW)) return;
    ev.preventDefault();
    ev.stopPropagation();
    open(el);
  }, true);

  document.addEventListener('pointerdown', ev => {
    const t = ev.target;
    if (!t || !t.closest || t.closest(`[${ROW}]`) || t.closest(MENU)) return;
    lastEl = t;
  }, true);

  document.addEventListener('contextmenu', ev => { lastEl = ev.target; now(); }, true);

  window.__cobaltProbe = () => {
    const a = topMenus();
    return {
      menus: a.length, live: a.filter(onScreen).length,
      row: !!row, inPlace: row ? row.hasAttribute(INPLACE) : false,
      hoverAttr: row ? row.getAttribute(HOV) === '1' : false,
      bg: H.bg || null, rad: H.rad || null, pending: !!pending,
      geomAgo: geomAt ? Math.round(performance.now() - geomAt) : null,
      ptrAgo: ptrAt ? Math.round(performance.now() - ptrAt) : null,
      stored: (() => { try { return localStorage.getItem(KEY); } catch { return null; } })(),
      css: S2.textContent,
    };
  };

  window.__cobaltForget = () => {
    H.bg = H.rad = H.tr = H.sig = '';
    try { localStorage.removeItem(KEY); } catch {}
    hoverCss();
    return 'cleared';
  };

  for (const r of document.querySelectorAll(`[${ROW}]`)) r.remove();
  boot();
  hoverCss();
  now();
})();
