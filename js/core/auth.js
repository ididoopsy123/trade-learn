/* TRADE MASTERY — accounts.
   Two modes, chosen automatically from js/config.js:
   • Supabase (real accounts): set auth.supabaseUrl + auth.supabaseAnonKey. Users sign up with email + password,
     their progress syncs to the cloud, and Pro is read from their profile (set by the Lemon Squeezy webhook, see SELLING.md).
   • Demo (no server): accounts are stored in THIS browser only. Good for testing; not a real login system.
   Talks to Supabase's REST API directly with fetch, so no extra library is needed. */
(function () {
  'use strict';
  const U = TM.U;
  const C = () => window.TM_CONFIG.auth || {};
  const SESSION = 'tradeMastery.session';
  const ACCOUNTS = 'tradeMastery.accounts';

  const ls = {
    get(k) {
      try {
        return JSON.parse(localStorage.getItem(k) || 'null');
      } catch (e) {
        return null;
      }
    },
    set(k, v) {
      try {
        v == null ? localStorage.removeItem(k) : localStorage.setItem(k, JSON.stringify(v));
      } catch (e) {}
    },
  };
  async function sha256(text) {
    try {
      const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
      return Array.from(new Uint8Array(buf))
        .map((b) => b.toString(16).padStart(2, '0'))
        .join('');
    } catch (e) {
      // very old browsers / insecure context: simple fallback (demo mode only)
      let h = 2166136261;
      for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
      return 'f' + (h >>> 0).toString(16);
    }
  }
  const validEmail = (e) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(e);

  /* ---------------- Supabase REST helpers ---------------- */
  async function sb(path, { method = 'GET', body, token, headers = {} } = {}) {
    const c = C();
    const ctl = new AbortController();
    const t = setTimeout(() => ctl.abort(), 15000);
    try {
      // accept the project URL with or without a trailing /rest/v1/
      const base = c.supabaseUrl.replace(/\/(rest|auth)\/v1\/?$/, '').replace(/\/$/, '');
      // new-style keys (sb_publishable_...) go only in the apikey header; old JWT anon keys also go in Authorization
      const h = { apikey: c.supabaseAnonKey, 'Content-Type': 'application/json' };
      if (token) h.Authorization = 'Bearer ' + token;
      else if (!/^sb_/.test(c.supabaseAnonKey)) h.Authorization = 'Bearer ' + c.supabaseAnonKey;
      const r = await fetch(base + path, {
        method,
        headers: Object.assign(h, headers),
        body: body ? JSON.stringify(body) : undefined,
        signal: ctl.signal,
        keepalive: method !== 'GET' && JSON.stringify(body || '').length < 60000,
      });
      const txt = await r.text();
      let j = null;
      try {
        j = txt ? JSON.parse(txt) : null;
      } catch (e) {}
      if (!r.ok) {
        const msg = (j && (j.error_description || j.msg || j.message || j.error)) || 'Request failed (' + r.status + ')';
        const err = new Error(msg);
        err.status = r.status;
        throw err;
      }
      return j;
    } finally {
      clearTimeout(t);
    }
  }
  const friendly = (e) => {
    const m = (e && e.message) || '';
    if (/invalid login|invalid_grant|credentials/i.test(m)) return 'Wrong email or password.';
    if (/already registered|already exists/i.test(m)) return 'An account with this email already exists. Try signing in instead.';
    if (/email not confirmed/i.test(m)) return 'Please confirm your email first: open the link we emailed you. No email? Use "Resend confirmation email" below.';
    if (/rate limit|security purposes/i.test(m)) return 'Too many attempts in a short time. Please wait a few minutes and try again.';
    if (/password/i.test(m) && /6|short|weak/i.test(m)) return 'Password is too short. Use at least 8 characters.';
    if (/abort|network|failed to fetch/i.test(m)) return 'Could not reach the server. Check your internet connection and try again.';
    return m || 'Something went wrong. Please try again.';
  };

  // where email links (confirm sign-up, reset password) should land: back inside the app, not on the homepage
  const appUrl = (intro) => location.origin + location.pathname + '?intro=' + intro;

  const Auth = (TM.Auth = {
    user: null, // { id, email, name, pro, provider }
    session: null, // supabase tokens
    linkType: null, // 'signup' | 'recovery' | 'magiclink' when the app was opened from an email link
    linkError: null, // friendly message when an email link was expired or invalid
    pendingVerify: null, // { token_hash, type } from a tap-to-confirm email link, verified on tap
    mode: () => (C().supabaseUrl && C().supabaseAnonKey ? 'supabase' : 'local'),

    /* Supabase email links come back as #access_token=...&type=signup (or #error=...). Turn that into a session. */
    _consumeLink() {
      // New-style links (?th=<token_hash>&tt=email|recovery) are only verified when the person taps a button,
      // so inbox link scanners that open every link can't use up the one-time token first.
      const sq = new URLSearchParams(location.search);
      if (sq.get('th')) {
        Auth.pendingVerify = { token_hash: sq.get('th'), type: sq.get('tt') === 'recovery' ? 'recovery' : 'email' };
        sq.delete('th');
        sq.delete('tt');
        const rest = sq.toString();
        history.replaceState(null, '', location.pathname + (rest ? '?' + rest : '') + location.hash);
        return;
      }
      const h = location.hash || '';
      if (!/access_token=|error_description=|error_code=/.test(h)) return;
      const q = new URLSearchParams(h.slice(1));
      history.replaceState(null, '', location.pathname + location.search);
      if (q.get('access_token')) {
        Auth.linkType = q.get('type') || 'signup';
        Auth.session = { access_token: q.get('access_token'), refresh_token: q.get('refresh_token'), expires_at: Math.floor(Date.now() / 1000) + (+q.get('expires_in') || 3600) };
        ls.set(SESSION, Auth.session);
      } else {
        const code = q.get('error_code') || '';
        Auth.linkError = /expired/i.test(code + q.get('error_description'))
          ? 'That email link has expired. Sign in below, or use "Resend confirmation email" to get a new one.'
          : 'That email link did not work (it may have been used already). Try signing in below.';
        if (Auth.linkError && /expired/.test(Auth.linkError))
          Auth.linkError = 'That email link was already used or has expired. Some email apps open links automatically, so your email may already be confirmed: try signing in below. Otherwise use "Resend confirmation email".';
      }
    },

    /* Called when the person taps "Confirm" on the page a new-style email link opens. Returns the user. */
    async verifyPending() {
      const pv = Auth.pendingVerify;
      if (!pv) return null;
      try {
        const j = await sb('/auth/v1/verify', { method: 'POST', body: { type: pv.type, token_hash: pv.token_hash } });
        Auth.pendingVerify = null;
        Auth.linkType = pv.type === 'recovery' ? 'recovery' : 'signup';
        Auth._setSession(j);
        await Auth._loadProfile();
        return Auth.user;
      } catch (e) {
        Auth.pendingVerify = null;
        Auth.linkError =
          pv.type === 'recovery'
            ? 'That reset link was already used or has expired. Use "Forgot password?" below to get a new one.'
            : 'That confirmation link was already used or has expired. If you already confirmed, just sign in below. Otherwise use "Resend confirmation email".';
        return null;
      }
    },

    async init() {
      if (Auth.mode() === 'supabase') Auth._consumeLink();
      const sess = ls.get(SESSION);
      if (!sess) return null;
      if (Auth.mode() === 'local') {
        const acc = (ls.get(ACCOUNTS) || {})[sess.email];
        if (!acc) return null;
        Auth.user = { id: acc.id, email: sess.email, name: acc.name, pro: false, provider: 'local' };
        return Auth.user;
      }
      // supabase: refresh tokens if expired, then load the profile
      Auth.session = sess;
      try {
        if (!sess.expires_at || Date.now() / 1000 > sess.expires_at - 60) await Auth._refresh();
        await Auth._loadProfile();
        return Auth.user;
      } catch (e) {
        if (e.status === 400 || e.status === 401) {
          ls.set(SESSION, null);
          return null;
        }
        // offline: trust the cached user so the app still opens
        Auth.user = sess.user || null;
        return Auth.user;
      }
    },
    async _refresh() {
      const j = await sb('/auth/v1/token?grant_type=refresh_token', { method: 'POST', body: { refresh_token: Auth.session.refresh_token } });
      Auth._setSession(j);
    },
    _setSession(j) {
      Auth.session = { access_token: j.access_token, refresh_token: j.refresh_token, expires_at: Math.floor(Date.now() / 1000) + (j.expires_in || 3600), user: Auth.session && Auth.session.user };
      ls.set(SESSION, Auth.session);
    },
    async _loadProfile() {
      const u = await sb('/auth/v1/user', { token: Auth.session.access_token });
      let prof = null;
      try {
        const rows = await sb(`/rest/v1/profiles?id=eq.${u.id}&select=name,is_pro`, { token: Auth.session.access_token });
        prof = rows && rows[0];
      } catch (e) {}
      Auth.user = { id: u.id, email: u.email, name: (prof && prof.name) || (u.user_metadata && u.user_metadata.name) || '', pro: !!(prof && prof.is_pro), provider: 'supabase' };
      Auth.session.user = Auth.user;
      ls.set(SESSION, Auth.session);
    },
    async refreshPro() {
      if (Auth.mode() !== 'supabase' || !Auth.session) return Auth.user && Auth.user.pro;
      const before = Auth.user && Auth.user.pro;
      try {
        if (Date.now() / 1000 > Auth.session.expires_at - 60) await Auth._refresh();
        await Auth._loadProfile();
      } catch (e) {}
      if (Auth.user && Auth.user.pro !== before) TM.bus.emit('pro');
      return Auth.user && Auth.user.pro;
    },

    async signUp(name, email, password) {
      email = String(email).trim().toLowerCase();
      name = String(name || '').trim().slice(0, 30);
      if (!name) return { ok: false, msg: 'Please enter your name.' };
      if (!validEmail(email)) return { ok: false, msg: 'Please enter a valid email address.' };
      if (String(password).length < 8) return { ok: false, msg: 'Use a password with at least 8 characters.' };
      if (Auth.mode() === 'local') {
        const all = ls.get(ACCOUNTS) || {};
        if (all[email]) return { ok: false, msg: 'An account with this email already exists on this device. Sign in instead.' };
        const salt = U.uid();
        all[email] = { id: 'local-' + U.uid(), name, salt, hash: await sha256(salt + password), created: Date.now() };
        ls.set(ACCOUNTS, all);
        return Auth.signIn(email, password, true);
      }
      try {
        const j = await sb('/auth/v1/signup?redirect_to=' + encodeURIComponent(appUrl('confirmed')), { method: 'POST', body: { email, password, data: { name } } });
        // Supabase returns a user without an identity (and sends no email) when the address is already registered
        if (!j.access_token && j.identities && !j.identities.length) return { ok: false, msg: 'An account with this email already exists. Try signing in instead.' };
        if (!j.access_token) return { ok: true, confirm: true, email, msg: TM.t('Almost done! We sent a confirmation link to {email}. Open it on this device to go straight to your next lesson. (Check spam if it is not there in a minute.)', { email }) };
        Auth._setSession(j);
        await Auth._loadProfile();
        return { ok: true, isNew: true };
      } catch (e) {
        return { ok: false, msg: friendly(e) };
      }
    },
    async signIn(email, password, isNew) {
      email = String(email).trim().toLowerCase();
      if (!validEmail(email)) return { ok: false, msg: 'Please enter a valid email address.' };
      if (!password) return { ok: false, msg: 'Please enter your password.' };
      if (Auth.mode() === 'local') {
        const acc = (ls.get(ACCOUNTS) || {})[email];
        if (!acc || acc.hash !== (await sha256(acc.salt + password))) return { ok: false, msg: 'Wrong email or password.' };
        ls.set(SESSION, { email });
        Auth.user = { id: acc.id, email, name: acc.name, pro: false, provider: 'local' };
        return { ok: true, isNew: !!isNew };
      }
      try {
        const j = await sb('/auth/v1/token?grant_type=password', { method: 'POST', body: { email, password } });
        Auth._setSession(j);
        await Auth._loadProfile();
        return { ok: true };
      } catch (e) {
        return { ok: false, msg: friendly(e) };
      }
    },
    async resetPassword(email) {
      email = String(email).trim().toLowerCase();
      if (!validEmail(email)) return { ok: false, msg: 'Enter the email address you signed up with.' };
      if (Auth.mode() === 'local') return { ok: false, msg: 'Password reset needs the online account system (not set up yet). In demo mode, create a new account instead.' };
      try {
        await sb('/auth/v1/recover?redirect_to=' + encodeURIComponent(appUrl('reset')), { method: 'POST', body: { email } });
        return { ok: true, msg: TM.t('If an account exists for {email}, a reset link is on its way.', { email }) };
      } catch (e) {
        return { ok: false, msg: friendly(e) };
      }
    },
    async resendConfirmation(email) {
      email = String(email || '').trim().toLowerCase();
      if (!validEmail(email)) return { ok: false, msg: 'Enter the email address you signed up with.' };
      try {
        await sb('/auth/v1/resend?redirect_to=' + encodeURIComponent(appUrl('confirmed')), { method: 'POST', body: { type: 'signup', email } });
        return { ok: true, msg: 'Sent! Check your inbox (and spam) for a new confirmation link.' };
      } catch (e) {
        if (e.status === 429 || /rate limit|security purposes/i.test(e.message)) return { ok: false, msg: 'Too many emails were sent recently. Please wait a few minutes and try again.' };
        return { ok: false, msg: friendly(e) };
      }
    },
    async updatePassword(password) {
      if (String(password).length < 8) return { ok: false, msg: 'Use a password with at least 8 characters.' };
      try {
        await sb('/auth/v1/user', { method: 'PUT', token: Auth.session.access_token, body: { password } });
        return { ok: true };
      } catch (e) {
        return { ok: false, msg: friendly(e) };
      }
    },
    async signOut() {
      if (TM.Store && TM.Store.s) {
        TM.Store.saveNow();
        await Auth.pushNow();
      }
      if (Auth.mode() === 'supabase' && Auth.session) {
        try {
          await sb('/auth/v1/logout', { method: 'POST', token: Auth.session.access_token });
        } catch (e) {}
      }
      ls.set(SESSION, null);
      Auth.user = null;
      Auth.session = null;
    },

    /* call a database function (supabase/leaderboard.sql). Signed-out calls go as the anon role. */
    async rpc(name, args = {}) {
      if (Auth.mode() !== 'supabase') throw new Error('offline_mode');
      if (Auth.session && Auth.session.expires_at && Date.now() / 1000 > Auth.session.expires_at - 60) await Auth._refresh();
      return sb('/rest/v1/rpc/' + name, { method: 'POST', body: args, token: Auth.session && Auth.session.access_token });
    },

    /* ---------------- cloud save sync (Supabase only) ---------------- */
    async pullSave() {
      if (Auth.mode() !== 'supabase' || !Auth.user) return;
      try {
        const rows = await sb(`/rest/v1/saves?user_id=eq.${Auth.user.id}&select=data,updated_at`, { token: Auth.session.access_token });
        const remote = rows && rows[0] && rows[0].data;
        if (remote && remote.v === 1 && (remote.savedAt || 0) > (TM.Store.s.savedAt || 0)) {
          TM.Store.replace(remote);
          return true;
        }
      } catch (e) {}
      return false;
    },
    _timer: null,
    queueSync() {
      // throttle, not debounce: the app saves every few seconds while the market ticks, so a debounce
      // never fired. Push at most 20 s after the first unsynced change.
      if (Auth.mode() !== 'supabase' || !Auth.user || Auth._timer) return;
      Auth._timer = setTimeout(() => Auth.pushNow(), 20000);
    },
    async pushNow() {
      if (Auth.mode() !== 'supabase' || !Auth.user || !TM.Store.s) return;
      clearTimeout(Auth._timer);
      Auth._timer = null;
      try {
        if (Date.now() / 1000 > Auth.session.expires_at - 60) await Auth._refresh();
        await sb('/rest/v1/saves', { method: 'POST', token: Auth.session.access_token, headers: { Prefer: 'resolution=merge-duplicates,return=minimal' }, body: { user_id: Auth.user.id, data: TM.Store.s, updated_at: new Date().toISOString() } });
      } catch (e) {
        /* offline: the next save will retry */
      }
    },
  });
  window.addEventListener('pagehide', () => Auth.user && Auth.mode() === 'supabase' && Auth.pushNow());
  // phones often never fire pagehide when an app is swiped away; switching away from the tab is the last reliable moment
  document.addEventListener('visibilitychange', () => document.hidden && Auth.user && Auth.mode() === 'supabase' && Auth.pushNow());
  window.addEventListener('focus', U.debounce(() => Auth.user && Auth.refreshPro(), 1500));
})();
