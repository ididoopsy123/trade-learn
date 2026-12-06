/* TRADE MASTERY — first-party funnel events.
   • OFF unless TM_CONFIG.analytics.enabled is true (the Privacy Policy must mention it before you switch it on).
   • No cookies and no personal details: never send emails, names, passwords or tokens through here.
     Each browser gets a random visitor id in localStorage; signed-in events also carry the account id so
     sign-ups can be matched to Stripe-confirmed purchases (profiles.order_id) by traffic source.
   • Milestones are sent once per visitor or account, so reloads and retries don't inflate the counts.
   • Open any page with ?tm_test=1 to mark this browser as test traffic (?tm_test=0 to undo).
   Works on the landing page (no other scripts) and inside the app. Data goes to the Supabase table public.events. */
(function () {
  'use strict';
  const CFG = () => window.TM_CONFIG || {};
  const ls = {
    get(k) {
      try {
        return localStorage.getItem(k);
      } catch (e) {
        return null;
      }
    },
    set(k, v) {
      try {
        v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v);
      } catch (e) {}
    },
  };
  const rid = () => {
    try {
      return crypto.randomUUID();
    } catch (e) {
      return Date.now().toString(36) + Math.random().toString(36).slice(2, 12);
    }
  };
  const clip = (v, n) => (v == null || v === '' ? null : String(v).slice(0, n));

  function visitorId() {
    let v = ls.get('tm.vid');
    if (!v) ls.set('tm.vid', (v = rid()));
    return v;
  }
  function sessionId() {
    try {
      let s = sessionStorage.getItem('tm.sid');
      if (!s) sessionStorage.setItem('tm.sid', (s = rid()));
      return s;
    } catch (e) {
      return null;
    }
  }
  function device() {
    const ua = navigator.userAgent || '';
    if (/iPad|Tablet/i.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1)) return 'tablet';
    return /Mobi|Android|iPhone/i.test(ua) ? 'mobile' : 'desktop';
  }

  /* first-touch attribution: kept for 30 days so a Reddit visitor who signs up later still counts as Reddit */
  function captureAttribution() {
    const q = new URLSearchParams(location.search);
    if (q.get('tm_test') === '1') ls.set('tm.test', '1');
    if (q.get('tm_test') === '0') ls.set('tm.test', null);
    let cur = null;
    try {
      cur = JSON.parse(ls.get('tm.attr') || 'null');
    } catch (e) {}
    if (cur && Date.now() - cur.at > 30 * 864e5) cur = null;
    let refHost = null;
    try {
      refHost = document.referrer ? new URL(document.referrer).hostname.replace(/^www\./, '') : null;
    } catch (e) {}
    if (refHost && /(^|\.)trademastery\.ca$/.test(refHost)) refHost = null; // our own pages are not a source
    const src = q.get('utm_source') || q.get('ref');
    if (!cur && (src || refHost)) {
      cur = { src: clip(src || refHost, 60), med: clip(q.get('utm_medium') || (src ? null : 'referral'), 60), cmp: clip(q.get('utm_campaign'), 80), ref: clip(refHost, 80), at: Date.now() };
      ls.set('tm.attr', JSON.stringify(cur));
    } else if (!cur) {
      cur = { src: null, med: null, cmp: null, ref: null, at: Date.now() };
      ls.set('tm.attr', JSON.stringify(cur));
    }
    return cur;
  }
  const attr = captureAttribution();

  function onceKey(k) {
    let seen = {};
    try {
      seen = JSON.parse(ls.get('tm.once') || '{}');
    } catch (e) {}
    if (seen[k]) return false;
    seen[k] = 1;
    ls.set('tm.once', JSON.stringify(seen));
    return true;
  }
  function sessionOnce(k) {
    try {
      if (sessionStorage.getItem('tm.s.' + k)) return false;
      sessionStorage.setItem('tm.s.' + k, '1');
      return true;
    } catch (e) {
      return true;
    }
  }

  const Track = {
    enabled() {
      const a = CFG().analytics || {};
      const auth = CFG().auth || {};
      return !!(a.enabled && auth.supabaseUrl && auth.supabaseAnonKey);
    },
    uid: null, // set by the app after sign-in
    isTest: () => ls.get('tm.test') === '1' || /^(localhost|127\.|0\.0\.0\.0)/.test(location.hostname),
    attribution: () => attr,
    /* raw send. props must never contain personal details. */
    send(name, props) {
      const row = {
        name: clip(name, 40),
        vid: visitorId(),
        sid: sessionId(),
        uid: Track.uid || null,
        src: attr.src,
        med: attr.med,
        cmp: attr.cmp,
        ref: attr.ref,
        device: device(),
        path: clip(location.pathname, 60),
        is_test: Track.isTest(),
        props: props || null,
      };
      if (Track.debug) Track.debug.push(row);
      if (!Track.enabled()) return;
      try {
        const c = CFG().auth;
        const base = c.supabaseUrl.replace(/\/(rest|auth)\/v1\/?$/, '').replace(/\/$/, '');
        const h = { apikey: c.supabaseAnonKey, 'Content-Type': 'application/json', Prefer: 'return=minimal' };
        if (!/^sb_/.test(c.supabaseAnonKey)) h.Authorization = 'Bearer ' + c.supabaseAnonKey;
        fetch(base + '/rest/v1/' + ((CFG().analytics || {}).table || 'events'), { method: 'POST', headers: h, body: JSON.stringify(row), keepalive: true }).catch(() => {});
      } catch (e) {}
    },
    /* a milestone counted once per visitor (or once per account when perAccount is set) */
    once(name, props, perAccount) {
      const key = name + (perAccount ? ':' + (Track.uid || 'anon') : '');
      if (onceKey(key)) Track.send(name, props);
    },
    /* counted at most once per browser session (e.g. page views, checkout clicks) */
    perSession(name, props) {
      if (sessionOnce(name + (Track.uid ? ':' + Track.uid : ''))) Track.send(name, props);
    },
  };
  window.TMTrack = Track;
})();
