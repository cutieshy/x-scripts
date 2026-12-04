// ==UserScript==
// @name        Twitter Interface De-H*tlerizer
// @author      shy
// @homepageURL https://git.shy.tokyo
// @namespace   local.x-tidyui
// @version     0.1.4
// @description Removes sidebar and right-rail clutter, floating chat button, and restores the Twitter bird :)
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

  const HIDE = {
    // left sidebar
    chatNav:  true,
    callsNav: true,
    grokNav:  true,
    moneyNav: true,
    premiumNav: true,
    // right rail
    premium:        true,
    whoToFollow:    true,
    relevantPeople: false,
    trending:       false,  // What's happening
    // floating dock (bottom-right)
    chatDock: true,
    grokDock: false,        // anyone else read this as girldick
    // per-post chrome
    grokPostButton: true,   // small Grok icon in each post's header
    grokStructural: false,  // fallback: kill the cell left of "..." (for odd locales)
    grokComposer:   false,  // "Enhance your post with Grok" in the composer
    // branding
    birdLogo: true,
  };

  /* -------------------------------------------------------------------- */

  const NAV_RULES = {
    chatNav: {
      label:  /^(?:chat|chats|messages|direct messages)\b/i,
      href:   /^\/(?:messages|i\/chat)\b/i,
      testid: /(?:Chat|Messages|DirectMessage)/i,
    },
    callsNav: {
      label:  /^calls?\b/i,
      href:   /^\/i\/calls\b/i,
      testid: /Calls?/i,
    },
    grokNav: {
      label:  /^grok\b/i,
      href:   /^\/i\/grok\b/i,
      testid: /Grok/i,
    },
    moneyNav: {
      label:  /^money\b/i,
      href:   /^\/(?:i\/money|i\/monetization|i\/payments|settings\/monetization)\b/i,
      testid: /Money/i,
    },
  };

  const RAIL_RULES = {
    premium: {
      aria: /^subscribe to premium\b/i,
      text: /^subscribe to premium\b/i,
      href: /^https?:\/\/(?:www\.)?(?:x|twitter)\.com\/i\/(?:premium|premium_sign_up|monetization)\b/i,
    },
    whoToFollow:    { aria: /^who to follow\b/i,   text: /^who to follow\b/i },
    relevantPeople: { aria: /^relevant people\b/i, text: /^relevant people\b/i },
    trending: {
      aria: /^(?:timeline:\s*)?(?:trending|what'?s happening)\b/i,
      text: /^(?:what'?s happening|trending)\b/i,
    },
  };

  const X_PREFIX   = /^m18\.244\s*2\.25h3\.308/i;
  const BIRD_D     =
    'M23.643 4.937c-.835.37-1.732.62-2.675.733.962-.576 1.7-1.49 2.048-2.578-.9.534-1.897.922-2.958 1.13-.85-.904-2.06-1.47-3.4-1.47-2.572 0-4.658 2.086-4.658 4.66 0 .364.042.718.12 1.06-3.873-.195-7.304-2.05-9.602-4.868-.4.69-.63 1.49-.63 2.342 0 1.616.823 3.043 2.072 3.878-.764-.025-1.482-.234-2.11-.583v.06c0 2.257 1.605 4.14 3.737 4.568-.392.106-.803.162-1.227.162-.3 0-.593-.028-.877-.082.593 1.85 2.313 3.198 4.352 3.234-1.595 1.25-3.604 1.995-5.786 1.995-.376 0-.747-.022-1.112-.065 2.062 1.323 4.51 2.093 7.14 2.093 8.57 0 13.255-7.098 13.255-13.254 0-.2-.005-.402-.014-.602.91-.658 1.7-1.477 2.323-2.41z';
  const BIRD_VIEWBOX = '0 0 24 24';

  const DEBUG = false;
  /* -------------------------------------------------------------------- */

  const ATTR       = 'data-xtidy-hide';
  const BIRD_ATTR  = 'data-xtidy-bird';
  const NAV_SEL    = 'header[role="banner"] nav, nav[aria-label="Primary"]';
  const COL        = '[data-testid="sidebarColumn"]';
  const CARD       = 'aside, section[role="region"], [data-testid^="super-upsell"]';
  const CHROME     = 'nav, header[role="banner"]';
  const POST       = '[data-testid="tweet"], article';
  const LOGO_SEL   = [
    'header[role="banner"] svg path',
    'a[href="/home"] svg path',
    'a[href="/"] svg path',
    '[data-testid="SideNav_Logo"] path',
    'h1 svg path',
  ].join(',');

  const log   = (...a) => DEBUG && console.debug('[x-tidy]', ...a);
  const clean = (s) => (s || '').replace(/[\u200b-\u200f\ufeff]/g, '').replace(/\s+/g, ' ').trim();

  const CSS = `[${ATTR}="1"]{display:none!important}`;
  function injectStyle() {
    if (document.getElementById('x-tidy-style')) return;
    const s = document.createElement('style');
    s.id = 'x-tidy-style';
    s.textContent = CSS;
    (document.head || document.documentElement).appendChild(s);
  }

  function mark(el) {
    if (el && el.nodeType === 1 && el.getAttribute(ATTR) !== '1') {
      el.setAttribute(ATTR, '1');
      log('hid', el.getAttribute('data-testid') || el.getAttribute('aria-label') || el.tagName);
    }
  }

  /* --------------------------- left sidebar --------------------------- */
  function navKeyFor(a) {
    const label  = clean(a.getAttribute('aria-label') || a.textContent);
    const href   = a.getAttribute('href') || '';
    const testid = a.getAttribute('data-testid') || '';
    for (const key of Object.keys(NAV_RULES)) {
      if (!HIDE[key]) continue;
      const r = NAV_RULES[key];
      if (label  && r.label.test(label))   return key;
      if (href   && r.href.test(href))     return key;
      if (testid && r.testid.test(testid)) return key;
    }
    return null;
  }

  function navRowOf(a) {
    const p = a.parentElement;
    if (!p || p.tagName === 'NAV') return null;
    const links = p.querySelectorAll('a[href], [role="link"]');
    return links.length === 1 && links[0] === a ? p : null;
  }

  function navPass() {
    for (const nav of document.querySelectorAll(NAV_SEL)) {
      for (const a of nav.querySelectorAll('a[href], a[role="link"]')) {
        let key = null;
        try { key = navKeyFor(a); } catch (e) { log(e); }
        if (!key) continue;
        mark(a);
        const row = navRowOf(a);
        if (row) mark(row);
      }
    }
  }

  /* ----------------------------- right rail ----------------------------- */
  function railKeyFor(card) {
    const aria = clean(card.getAttribute('aria-label'));
    const text = clean(card.textContent);

    for (const key of Object.keys(RAIL_RULES)) {
      if (!HIDE[key]) continue;
      const r = RAIL_RULES[key];
      if (aria && r.aria.test(aria)) return key;
      if (r.text && r.text.test(text)) return key;
    }

    if (HIDE.premium) {
      const re = RAIL_RULES.premium.href;
      for (const a of card.querySelectorAll('a[href]')) if (re.test(a.href)) return 'premium';
    }
    return null;
  }

  function hideCard(card, col) {
    mark(card);
    let n = card;
    for (let i = 0; i < 3; i++) {
      const p = n.parentElement;
      if (!p || p === col || p.matches(COL)) break;
      if (p.children.length !== 1) break;
      if (p.querySelector('form[role="search"]')) break;
      mark(p);
      n = p;
    }
  }

  function railPass() {
    for (const col of document.querySelectorAll(COL)) {
      const cards = new Set(col.querySelectorAll(CARD));

      if (HIDE.premium) {
        for (const a of col.querySelectorAll('a[href*="/i/premium"], a[href*="/i/monetization"]')) {
          const c = a.closest(CARD);
          if (c) cards.add(c);
        }
      }

      for (const card of cards) {
        let key = null;
        try { key = railKeyFor(card); } catch (e) { log(e); }
        if (key) hideCard(card, col);
      }
    }
  }

  /* ---------------------------- floating dock ---------------------------- */
  const inCorner = (el) => {
    const r = el.getBoundingClientRect();
    return r.width > 0 && r.bottom > innerHeight - 180 && r.right > innerWidth - 180;
  };

  function dockPass() {
    if (!HIDE.chatDock && !HIDE.grokDock) return;

    const chatSel = '[data-testid="chat-drawer-root"], [data-testid="ChatDrawer"], [data-testid="DMDrawer"]';
    const grokSel = '[data-testid="GrokDrawer"]';

    const targets = new Set();
    if (HIDE.chatDock) document.querySelectorAll(chatSel).forEach((el) => targets.add(el));
    if (HIDE.grokDock) document.querySelectorAll(grokSel).forEach((el) => targets.add(el));

    if (!targets.size) {
      for (const el of document.querySelectorAll('[aria-label], [role="button"], button, a')) {
        if (el.closest(CHROME)) continue;
        const label = clean(el.getAttribute('aria-label') || el.textContent);
        if (!label) continue;
        const isChat = /^(?:chat|messages|direct messages)$/i.test(label);
        const isGrok = /^grok$/i.test(label);
        if ((HIDE.chatDock && isChat) || (HIDE.grokDock && isGrok)) {
          if (inCorner(el)) targets.add(el);
        }
      }
    }

    for (const el of targets) {
      let n = el;
      mark(n);
      for (let i = 0; i < 2; i++) {
        const p = n.parentElement;
        if (!p || p === document.body || p.querySelector(CHROME)) break;
        if ([...p.children].some((c) => c !== n)) break;
        mark(p);
        n = p;
      }
    }
  }

  /* ------------------------ per-post Grok buttons ------------------------ */
  function grokPostPass() {
    if (!HIDE.grokPostButton && !HIDE.grokStructural) return;

    if (HIDE.grokPostButton) {
      for (const btn of document.querySelectorAll('button[aria-label], [role="button"][aria-label]')) {
        if (btn.closest(NAV_SEL) || btn.closest(COL)) continue;
        const label = clean(btn.getAttribute('aria-label'));
        if (!label || !/grok/i.test(label)) continue;
        if (/enhance|imagine|create|generate|write/i.test(label)) continue; // composer variants

        if (!btn.closest(POST)) continue;   // header icon only lives on posts
        mark(btn);
        const wrap = btn.parentElement;
        if (wrap && wrap !== btn.closest(POST) && [...wrap.children].length === 1) mark(wrap);
      }
    }

    if (HIDE.grokStructural) {
      for (const caret of document.querySelectorAll(`${POST} [data-testid="caret"]`)) {
        const row = caret.parentElement;
        if (!row) continue;
        const cells = [...row.children];
        const i = cells.indexOf(caret);
        if (i <= 0) continue;
        const prev = cells[i - 1];
        const btn = prev.matches?.('button,[role="button"]')
          ? prev
          : prev.querySelector?.('button,[role="button"]');
        if (!btn) continue;
        const label = clean(btn.getAttribute('aria-label') || '');
        if (/more|caret|menu|share|report/i.test(label)) continue;
        mark(prev);
        log('hid cell left of caret');
      }
    }

    if (HIDE.grokComposer) {
      for (const btn of document.querySelectorAll('[aria-label]')) {
        const label = clean(btn.getAttribute('aria-label'));
        if (!/enhance.*grok|grok.*enhance/i.test(label)) continue;
        const cell = btn.parentElement;
        mark(btn);
        if (cell && [...cell.children].length === 1) mark(cell);
      }
    }
  }

  /* ------------------------------- logo --------------------------------- */
  function applyBird(path) {
    if (path.getAttribute('d') === BIRD_D) {
      path.setAttribute(BIRD_ATTR, '1');
      return false;
    }
    path.setAttribute('d', BIRD_D);
    path.setAttribute('fill-rule', 'nonzero');
    path.removeAttribute('clip-rule');
    path.setAttribute(BIRD_ATTR, '1');

    const svg = path.closest('svg');
    if (svg && svg.getAttribute('viewBox') !== BIRD_VIEWBOX) svg.setAttribute('viewBox', BIRD_VIEWBOX);

    const a = path.closest('a');
    if (a) {
      a.setAttribute('title', 'Twitter');
      if (clean(a.getAttribute('aria-label')) === 'X') a.setAttribute('aria-label', 'Twitter');
    }
    log('logo swapped');
    return true;
  }

  function logoPass() {
    if (!HIDE.birdLogo) return;

    let hit = false;
    for (const p of document.querySelectorAll(LOGO_SEL)) {
      const d = (p.getAttribute('d') || '').trim();
      if (d === BIRD_D) { p.setAttribute(BIRD_ATTR, '1'); hit = true; continue; }
      if (!X_PREFIX.test(d)) continue;
      if (applyBird(p)) hit = true;
    }
    if (hit) return;

    // fallback: X re-rendered the glyph with a different path → swap the home-anchor icon anyway
    for (const a of document.querySelectorAll('header[role="banner"] a[href="/home"], a[href="/home"]')) {
      const p = a.querySelector('svg path');
      if (!p) continue;
      const d = (p.getAttribute('d') || '').trim();
      if (d === BIRD_D || d.length < 40) continue;
      if (/^m(?:7|8|9|1[0-9])/i.test(d) && !/^m18/i.test(d)) continue; // skip non-logo glyphs
      applyBird(p);
    }
  }

  /* ----------------------------- scheduler ----------------------------- */
  function sweep() {
    injectStyle();
    document.querySelectorAll(`[${ATTR}]`).forEach((el) => el.removeAttribute(ATTR));
    try { navPass();      } catch (e) { log(e); }
    try { railPass();     } catch (e) { log(e); }
    try { dockPass();     } catch (e) { log(e); }
    try { grokPostPass(); } catch (e) { log(e); }
    try { logoPass();     } catch (e) { log(e); }
  }

  let queued = false;
  function schedule() {
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => { queued = false; sweep(); });
  }

  schedule();
  document.addEventListener('DOMContentLoaded', schedule);
  window.addEventListener('popstate', schedule);

  // childList for normal re-renders, `d` so React resetting the logo triggers a re-swap
  new MutationObserver(schedule).observe(document.documentElement, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: ['d'],
  });

  // cheap belt-and-braces for the logo: some builds replace nodes without a mutation we see
  setInterval(() => { try { logoPass(); } catch (e) { log(e); } }, 1200);
})();
