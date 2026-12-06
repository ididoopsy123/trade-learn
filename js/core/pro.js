/* TRADE MASTERY — free tier / Pro unlock.
   Pro is unlocked with a license key bought through the store in js/config.js (Lemon Squeezy License API:
   https://docs.lemonsqueezy.com/api/license-api). The key is checked from the browser, so no server is needed.
   Note: any purely client-side check can be bypassed by a determined, technical user. That is normal for
   low-priced static apps; protect high-value content with a server if that ever matters (see SELLING.md). */
(function () {
  'use strict';
  const U = TM.U;
  const C = window.TM_CONFIG;
  const KEY = 'tradeMastery.license'; // kept separate from the game save so "Reset everything" never removes a purchase
  const API = 'https://api.lemonsqueezy.com/v1/licenses/';
  const RECHECK_MS = 7 * 864e5; // re-validate weekly
  const GRACE_MS = 30 * 864e5; // stay unlocked offline for 30 days after the last good check

  function load() {
    try {
      return JSON.parse(localStorage.getItem(KEY) || 'null');
    } catch (e) {
      return null;
    }
  }
  function save(v) {
    try {
      if (v) localStorage.setItem(KEY, JSON.stringify(v));
      else localStorage.removeItem(KEY);
    } catch (e) {}
  }
  async function call(action, body) {
    const ctl = new AbortController();
    const t = setTimeout(() => ctl.abort(), 12000);
    try {
      const r = await fetch(API + action, {
        method: 'POST',
        headers: { Accept: 'application/json', 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams(body).toString(),
        signal: ctl.signal,
      });
      return await r.json();
    } finally {
      clearTimeout(t);
    }
  }
  const productOk = (meta) => !C.productId || (meta && Number(meta.product_id) === Number(C.productId));

  const Pro = (TM.Pro = {
    lic: null,
    init() {
      this.lic = load();
      if (this.lic && this.lic.key && Date.now() - (this.lic.checkedAt || 0) > RECHECK_MS) this.revalidate();
    },
    has() {
      if (TM.Auth && TM.Auth.user && TM.Auth.user.pro) return true;
      const l = this.lic;
      if (!l || !l.active) return false;
      return Date.now() - (l.checkedAt || 0) < GRACE_MS + RECHECK_MS;
    },
    // Stripe can only unlock Pro through a real (Supabase) account, so it needs auth to be configured
    storeReady: () => !!C.checkoutUrl && (C.provider === 'lemonsqueezy' || (C.provider === 'stripe' && TM.Auth && TM.Auth.mode() === 'supabase')),
    checkoutLink() {
      // pass the account to the store so the webhook can mark THIS account as Pro
      const u = TM.Auth && TM.Auth.user;
      if (!u || TM.Auth.mode() !== 'supabase') return C.checkoutUrl;
      const sep = C.checkoutUrl.includes('?') ? '&' : '?';
      // Stripe Payment Links accept client_reference_id + prefilled_email; the webhook uses them to find the account
      if (C.provider === 'stripe') return C.checkoutUrl + sep + 'client_reference_id=' + encodeURIComponent(u.id) + '&prefilled_email=' + encodeURIComponent(u.email);
      return C.checkoutUrl + sep + 'checkout[email]=' + encodeURIComponent(u.email) + '&checkout[custom][user_id]=' + encodeURIComponent(u.id) + (u.name ? '&checkout[name]=' + encodeURIComponent(u.name) : '');
    },
    /* ---- what is free ---- */
    lessonFree: (l) => C.free.lessonLevels.includes(l.level),
    scenarioFree: (id) => C.free.scenarios.includes(id),
    testFree: (lv) => C.free.testLevels.includes(lv),
    viewFree: (id) => C.free.views.includes(id),
    canLesson: (l) => Pro.has() || Pro.lessonFree(l),
    canScenario: (id) => Pro.has() || Pro.scenarioFree(id),
    canTest: (lv) => Pro.has() || Pro.testFree(lv),
    canView: (id) => Pro.has() || Pro.viewFree(id),
    tag: () => '<span class="pro-tag">PRO</span>',

    async activate(rawKey) {
      const key = String(rawKey || '').trim();
      if (key.length < 8) return { ok: false, msg: 'That does not look like a license key. Copy the whole key from your purchase email.' };
      // promo codes: only the SHA-256 hash is stored in config.js, so the code itself never appears in the website's files
      if ((C.promoCodeHashes || []).length) {
        let h = '';
        try {
          const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(key.toUpperCase()));
          h = Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, '0')).join('');
        } catch (e) {}
        if (C.promoCodeHashes.includes(h)) {
          this.lic = { key: 'promo', promo: true, active: true, checkedAt: Date.now() + 100 * 365 * 864e5 };
          save(this.lic);
          TM.bus.emit('pro');
          return { ok: true };
        }
      }
      if (C.provider !== 'lemonsqueezy') return { ok: false, msg: "That code isn't valid. Check it and try again." };
      let j;
      try {
        j = await call('activate', { license_key: key, instance_name: 'TM ' + navigator.platform + ' ' + new Date().toISOString().slice(0, 10) });
      } catch (e) {
        return { ok: false, msg: 'Could not reach the license server. Check your internet connection and try again.' };
      }
      if (!j || !j.activated) return { ok: false, msg: (j && j.error) || 'This key could not be activated.' };
      if (!productOk(j.meta)) return { ok: false, msg: 'This key belongs to a different product.' };
      this.lic = { key, instanceId: j.instance && j.instance.id, active: true, checkedAt: Date.now(), email: j.meta && j.meta.customer_email };
      save(this.lic);
      TM.bus.emit('pro');
      return { ok: true };
    },
    async revalidate() {
      const l = this.lic;
      if (!l || !l.key || l.promo) return;
      try {
        const j = await call('validate', { license_key: l.key, instance_id: l.instanceId || '' });
        if (j && j.valid && productOk(j.meta) && (!j.license_key || ['active', 'inactive'].includes(j.license_key.status))) {
          l.active = true;
          l.checkedAt = Date.now();
        } else if (j && j.valid === false) l.active = false; // refunded, disabled or expired
        save(l);
        TM.bus.emit('pro');
      } catch (e) {
        /* offline: keep current state inside the grace period */
      }
    },
    async deactivate() {
      const l = this.lic;
      if (l && l.key && l.instanceId) {
        try {
          await call('deactivate', { license_key: l.key, instance_id: l.instanceId });
        } catch (e) {}
      }
      this.lic = null;
      save(null);
      TM.bus.emit('pro');
    },

    /* ---- UI ---- */
    FEATURES: ['Academy Levels 3–7 + the Crypto Track (25 more lessons)', 'Day Trading Simulator — full sessions, 5 day types', 'Swing Trading Simulator — 8-week campaigns with gaps & earnings', 'Crypto Trading with leverage, funding & liquidation', 'All 9 market scenarios and every knowledge test', 'Mixed review built from your weakest topics'],
    panel(reason) {
      const ready = Pro.storeReady();
      const el = U.el(`<div class="pro-panel">
        <div class="pro-head"><span class="pro-badge">PRO</span><div><h3>${U.esc(reason || 'Unlock everything in ' + C.productName)}</h3><p class="muted small">Free includes Start Here, Levels 1–2, Practice Trading, 2 scenarios, your journal and stats.</p></div></div>
        <ul class="pro-list">${Pro.FEATURES.map((f) => `<li>✓ ${f}</li>`).join('')}</ul>
        <div class="pro-buy"><div><b class="pro-price">${U.esc(C.price)}</b><span class="muted small">${U.esc(C.priceNote)}${C.taxNote ? ' · ' + U.esc(C.taxNote) : ''}</span></div>
          ${ready ? `<a class="btn btn-primary btn-lg" id="pro-buy-link" href="${U.esc(Pro.checkoutLink())}" target="_blank" rel="noopener">Buy Pro →</a>` : '<span class="pill">Pro is coming soon</span>'}</div>
        ${ready ? '<p class="tiny muted pro-secure">Secure checkout by Stripe opens in a new tab. Pro switches on automatically when you come back. Closed the tab without paying? Nothing is charged; you can buy any time.</p>' : ''}
        ${TM.Auth && TM.Auth.mode() === 'supabase' ? `<div class="pro-acct"><span class="muted small">Pro is added to <b>${U.esc(TM.Auth.user.email)}</b> automatically after you pay.</span><button class="btn btn-sm" id="pro-refresh">I've paid: refresh my Pro status</button></div>` : ''}
        <form class="pro-key"><label class="fld">${TM.Auth && TM.Auth.mode() === 'supabase' ? 'Have a promo code?' : 'Already bought? Enter your license key or promo code'}<input id="pro-key-in" autocomplete="off" spellcheck="false" placeholder="XXXXXXXX-XXXX-XXXX-XXXX-XXXXXXXXXXXX"></label><button class="btn">Activate</button></form>
        <div class="w-fb pro-fb"></div>
        <p class="tiny muted">${U.esc(C.activationLimitNote)} Questions? ${U.esc(C.supportEmail)} · <a href="terms.html" target="_blank" rel="noopener">Terms</a> · <a href="privacy.html" target="_blank" rel="noopener">Privacy</a></p>
      </div>`);
      const buyLink = el.querySelector('#pro-buy-link');
      if (buyLink && window.TMTrack) buyLink.addEventListener('click', () => TMTrack.perSession('checkout_click'));
      if (window.TMTrack) TMTrack.perSession('pro_view');
      const rf = el.querySelector('#pro-refresh');
      if (rf)
        rf.onclick = async () => {
          rf.disabled = true;
          rf.textContent = 'Checking…';
          const ok = await TM.Auth.refreshPro();
          rf.disabled = false;
          rf.textContent = "I've paid: refresh my Pro status";
          const f = el.querySelector('.pro-fb');
          f.className = 'w-fb pro-fb show ' + (ok ? 'fb-ok' : 'fb-info');
          f.textContent = ok ? '✓ Pro is active on your account. Enjoy!' : 'No Pro purchase found for this account yet. Payments can take a minute to arrive. Try again shortly, and use the same email you paid with.';
          if (ok)
            setTimeout(() => {
              U.closeTopModal();
              TM.route();
            }, 900);
        };
      const form = el.querySelector('.pro-key');
      const fbx = el.querySelector('.pro-fb');
      form.onsubmit = async (e) => {
        e.preventDefault();
        const btn = form.querySelector('button');
        btn.disabled = true;
        btn.textContent = 'Checking…';
        const r = await Pro.activate(form.querySelector('input').value);
        btn.disabled = false;
        btn.textContent = 'Activate';
        fbx.className = 'w-fb pro-fb show ' + (r.ok ? 'fb-ok' : 'fb-bad');
        fbx.textContent = r.ok ? '✓ Pro unlocked on this device. Enjoy!' : r.msg;
        if (r.ok) {
          U.sound('level');
          setTimeout(() => {
            U.closeTopModal();
            TM.route();
          }, 900);
        }
      };
      return el;
    },
    upgrade(reason) {
      U.modal({ title: 'Upgrade to Pro', body: Pro.panel(reason), wide: false });
    },
    wall(el, reason) {
      el.innerHTML = '';
      const card = U.el('<div class="card pro-wall"></div>');
      card.appendChild(Pro.panel(reason));
      el.appendChild(card);
    },
  });
})();
