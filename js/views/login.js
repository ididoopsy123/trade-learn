/* TRADE MASTERY — sign in / create account screen (shown before the app) */
(function () {
  'use strict';
  const U = TM.U;

  TM.Login = {
    show(onDone, startTab) {
      document.body.classList.add('logged-out');
      const local = TM.Auth.mode() === 'local';
      const proIntent = new URLSearchParams(location.search).get('intent') === 'pro';
      let guestDone = null;
      try {
        guestDone = JSON.parse(localStorage.getItem('tradeMastery.introComplete') || 'null');
      } catch (e) {}
      const introQ = new URLSearchParams(location.search).get('intro');
      const returning = introQ === 'confirmed' || !!TM.Auth.linkError || startTab === 'in';
      const root = U.el(`<div class="auth" id="auth">
        <canvas class="auth-bg" aria-hidden="true"></canvas>
        <section class="auth-brand">
          <a class="logo" href="index.html"><span class="logo-mark"><svg viewBox="0 0 32 32" aria-hidden="true"><rect x="5" y="12" width="5" height="12" rx="1" fill="#c2362f"/><line x1="7.5" y1="8" x2="7.5" y2="28" stroke="#c2362f" stroke-width="1.6"/><rect x="14" y="7" width="5" height="14" rx="1" fill="#0f7b4f"/><line x1="16.5" y1="3" x2="16.5" y2="25" stroke="#0f7b4f" stroke-width="1.6"/><rect x="23" y="4" width="5" height="10" rx="1" fill="#0f7b4f"/><line x1="25.5" y1="1" x2="25.5" y2="18" stroke="#0f7b4f" stroke-width="1.6"/></svg></span><span class="logo-t">Trade <b>Mastery</b></span></a>
          <h1>${TM.t('Learn to trade <em>before</em> you risk real money.')}</h1>
          <ul class="auth-points">
            <li><div><b>${TM.t('Start from zero')}</b><small>${TM.t('We explain what a chart even is before anything else.')}</small></div></li>
            <li><div><b>${TM.t('$10,000 of practice money')}</b><small>${TM.t('Every price and trade is simulated. Mistakes cost nothing.')}</small></div></li>
            <li><div><b>${TM.t('Learn the habits that matter')}</b><small>${TM.t('A coach grades your discipline, not your luck.')}</small></div></li>
          </ul>
          <p class="tiny muted">${TM.t('Educational simulator only. Not financial advice.')}</p>
        </section>
        <section class="auth-card" aria-label="Sign in">
          ${proIntent && !guestDone ? `<div class="auth-progress"><b>Getting Pro</b><span>Sign in, or create a free account first. Pro is linked to your account, so it works on all your devices. Checkout opens right after.</span></div>` : ''}
          ${guestDone ? `<div class="auth-progress"><b>✓ ${TM.t('Lesson 1 complete')}${guestDone.quiz && guestDone.quiz.t ? ` · ${guestDone.quiz.r}/${guestDone.quiz.t} ${TM.t('quiz')}` : ''}</b><span>${TM.t(returning ? 'Sign in to save it' : 'Create your free account to save it')} ${TM.t('and start')} <b>${TM.t('Lesson 2: What Is a Price Chart?')}</b>${returning ? '' : ' ' + TM.t('No card needed.')}</span></div>` : ''}
          <div class="auth-tabs" role="tablist"><button role="tab" data-t="in" class="on">${TM.t('Sign in')}</button><button role="tab" data-t="up">${TM.t('Create account')}</button><i class="auth-ind"></i></div>
          <form class="auth-form" data-f="in" novalidate>
            <h2>${TM.t('Welcome back')}</h2><p class="muted small">${TM.t('Sign in to continue where you left off.')}</p>
            <label class="fld">${TM.t('Email')}<input type="email" id="in-email" autocomplete="email" required placeholder="you@example.com"></label>
            <label class="fld">${TM.t('Password')}<span class="pw"><input type="password" id="in-pw" autocomplete="current-password" required placeholder="${TM.t('Your password')}"><button type="button" class="pw-eye" aria-label="Show password">${TM.t('Show')}</button></span></label>
            <button class="btn btn-primary btn-lg btn-block" type="submit">${TM.t('Sign in')}</button>
            <div class="auth-links"><button type="button" class="link auth-forgot">${TM.t('Forgot your password?')}</button>${local ? '' : `<button type="button" class="link auth-resend">${TM.t('Resend confirmation email')}</button>`}</div>
          </form>
          <form class="auth-form" data-f="up" novalidate hidden>
            <h2>${TM.t('Create your free account')}</h2><p class="muted small">${TM.t('Takes 20 seconds. No card needed.')} ${local ? '' : TM.t('We email you a link to confirm your address.')}</p>
            <label class="fld">${TM.t('Your name')}<input id="up-name" autocomplete="given-name" maxlength="30" required placeholder="${TM.t('What should we call you?')}"></label>
            <label class="fld">${TM.t('Email')}<input type="email" id="up-email" autocomplete="email" required placeholder="you@example.com"></label>
            <label class="fld">${TM.t('Password')}<span class="pw"><input type="password" id="up-pw" autocomplete="new-password" required minlength="8" placeholder="${TM.t('At least 8 characters')}"><button type="button" class="pw-eye" aria-label="Show password">${TM.t('Show')}</button></span></label>
            <div class="pw-meter"><i></i></div>
            <button class="btn btn-primary btn-lg btn-block" type="submit">${TM.t('Create account')}</button>
            <p class="tiny muted center">By creating an account you agree to the <a href="terms.html" target="_blank" rel="noopener">Terms</a> and <a href="privacy.html" target="_blank" rel="noopener">Privacy Policy</a>.</p>
          </form>
          <form class="auth-form" data-f="forgot" novalidate hidden>
            <h2>${TM.t('Reset your password')}</h2><p class="muted small">${TM.t("Enter your email and we'll send you a reset link.")}</p>
            <label class="fld">${TM.t('Email')}<input type="email" id="fg-email" autocomplete="email" required></label>
            <button class="btn btn-primary btn-lg btn-block" type="submit">${TM.t('Send reset link')}</button>
            <button type="button" class="link auth-back">${TM.t('← Back to sign in')}</button>
          </form>
          <div class="auth-msg" role="alert"></div>
          ${local ? '<p class="auth-demo">🧪 <b>Demo mode:</b> accounts are saved on this device only. The site owner can connect real online accounts in the settings file.</p>' : ''}
        </section>
      </div>`);
      document.body.appendChild(root);
      requestAnimationFrame(() => root.classList.add('show'));
      const $ = (s) => root.querySelector(s);
      const msg = $('.auth-msg');
      const say = (t, kind = 'bad') => {
        msg.className = 'auth-msg show ' + kind;
        msg.textContent = TM.t(t);
      };
      const tab = (t) => {
        U.$$('.auth-form', root).forEach((f) => (f.hidden = f.dataset.f !== t));
        U.$$('.auth-tabs button', root).forEach((b) => b.classList.toggle('on', b.dataset.t === t));
        root.querySelector('.auth-tabs').dataset.on = t;
        msg.className = 'auth-msg';
        const first = root.querySelector(`.auth-form[data-f="${t}"] input`);
        if (first && window.innerWidth > 700) setTimeout(() => first.focus(), 50);
      };
      U.on(root, 'click', '.auth-tabs button', (e, b) => tab(b.dataset.t));
      $('.auth-forgot').onclick = () => tab('forgot');
      const rs = root.querySelector('.auth-resend');
      if (rs)
        rs.onclick = async () => {
          rs.disabled = true;
          const r = await TM.Auth.resendConfirmation($('#in-email').value);
          rs.disabled = false;
          say(r.msg, r.ok ? 'good' : 'bad');
        };
      $('.auth-back').onclick = () => tab('in');
      U.on(root, 'click', '.pw-eye', (e, b) => {
        const i = b.previousElementSibling;
        i.type = i.type === 'password' ? 'text' : 'password';
        b.textContent = TM.t(i.type === 'password' ? 'Show' : 'Hide');
      });
      $('#up-pw').oninput = (e) => {
        const v = e.target.value;
        const score = (v.length >= 8) + (v.length >= 12) + /[A-Z]/.test(v) + /[0-9]/.test(v) + /[^A-Za-z0-9]/.test(v);
        const bar = $('.pw-meter i');
        bar.style.width = Math.min(100, score * 20) + '%';
        bar.className = score >= 4 ? 'good' : score >= 2 ? 'ok' : '';
      };
      const busy = (form, on, label) => {
        const b = form.querySelector('button[type=submit]');
        b.disabled = on;
        if (on) {
          b.dataset.l = b.textContent;
          b.innerHTML = '<span class="spin"></span> ' + TM.t(label);
        } else b.textContent = b.dataset.l || b.textContent;
      };
      const finish = (res) => {
        root.classList.add('bye');
        setTimeout(() => {
          root.remove();
          document.body.classList.remove('logged-out');
          onDone(TM.Auth.user, !!res.isNew);
        }, 380);
      };
      /* After sign-up, keep this tab ready: as soon as the email is confirmed (on any device, even if an
         inbox scanner used up the link), sign in here automatically and continue. The password stays in
         memory only. Checks when the person comes back to the tab, and every 25 s for 15 minutes. */
      const waitForConfirm = (email, pw) => {
        const until = Date.now() + 15 * 60 * 1000;
        let busyTry = false;
        let timer = null;
        const stop = () => {
          clearInterval(timer);
          document.removeEventListener('visibilitychange', onVis);
          window.removeEventListener('focus', attempt);
        };
        const attempt = async () => {
          if (busyTry || document.hidden) return;
          if (!document.body.contains(root) || Date.now() > until) return stop();
          busyTry = true;
          const r = await TM.Auth.signIn(email, pw);
          busyTry = false;
          if (r.ok && document.body.contains(root)) {
            stop();
            say('Email confirmed. Taking you to your next lesson…', 'good');
            finish(r);
          }
        };
        const onVis = () => !document.hidden && attempt();
        document.addEventListener('visibilitychange', onVis);
        window.addEventListener('focus', attempt);
        timer = setInterval(attempt, 25000);
      };
      $('.auth-form[data-f="in"]').onsubmit = async (e) => {
        e.preventDefault();
        const f = e.target;
        busy(f, true, 'Signing in…');
        const r = await TM.Auth.signIn($('#in-email').value, $('#in-pw').value);
        busy(f, false);
        if (r.ok) finish(r);
        else say(r.msg);
      };
      $('.auth-form[data-f="up"]').onsubmit = async (e) => {
        e.preventDefault();
        const f = e.target;
        busy(f, true, 'Creating account…');
        if (window.TMTrack) TMTrack.once('signup_start');
        const r = await TM.Auth.signUp($('#up-name').value, $('#up-email').value, $('#up-pw').value);
        busy(f, false);
        if (r.ok && window.TMTrack) TMTrack.once('signup_complete', { confirm: !!r.confirm });
        if (r.ok && r.confirm) {
          tab('in');
          $('#in-email').value = $('#up-email').value;
          say(r.msg, 'good');
          root.classList.add('auth-sent');
          waitForConfirm($('#up-email').value, $('#up-pw').value);
        } else if (r.ok) finish(r);
        else say(r.msg);
      };
      $('.auth-form[data-f="forgot"]').onsubmit = async (e) => {
        e.preventDefault();
        busy(e.target, true, 'Sending…');
        const r = await TM.Auth.resetPassword($('#fg-email').value);
        busy(e.target, false);
        say(r.msg, r.ok ? 'good' : 'bad');
      };
      tab(startTab || (guestDone ? 'up' : localStorage.getItem('tradeMastery.session.seen') ? 'in' : 'up'));
      if (TM.Auth.linkError) say(TM.Auth.linkError, 'bad');
      try {
        localStorage.setItem('tradeMastery.session.seen', '1');
      } catch (e) {}
      // ambient candles
      const cv = $('.auth-bg');
      const c = cv.getContext('2d');
      const bars = [];
      let p = 100,
        off = 0,
        raf = 0;
      const add = () => {
        const o = p;
        p = U.clamp(p + (Math.random() - 0.47) * 3, 60, 140);
        bars.push({ o, c: p, h: Math.max(o, p) + Math.random() * 1.6, l: Math.min(o, p) - Math.random() * 1.6 });
      };
      for (let i = 0; i < 200; i++) add();
      const reduce = document.body.classList.contains('reduce-motion');
      const draw = () => {
        if (!document.body.contains(cv)) return cancelAnimationFrame(raf);
        const w = cv.clientWidth,
          h = cv.clientHeight,
          d = window.devicePixelRatio || 1;
        if (cv.width !== Math.round(w * d)) {
          cv.width = Math.round(w * d);
          cv.height = Math.round(h * d);
        }
        c.setTransform(d, 0, 0, d, 0, 0);
        c.clearRect(0, 0, w, h);
        const bw = 14,
          vis = bars.slice(-(Math.ceil(w / bw) + 2));
        let mn = Infinity,
          mx = -Infinity;
        vis.forEach((b) => {
          mn = Math.min(mn, b.l);
          mx = Math.max(mx, b.h);
        });
        const Y = (v) => h * 0.1 + (1 - (v - mn) / (mx - mn)) * h * 0.8;
        vis.forEach((b, k) => {
          const x = k * bw - off;
          c.strokeStyle = c.fillStyle = b.c >= b.o ? '#0f7b4f' : '#c2362f';
          c.beginPath();
          c.moveTo(x + 5, Y(b.h));
          c.lineTo(x + 5, Y(b.l));
          c.stroke();
          c.fillRect(x + 1, Math.min(Y(b.o), Y(b.c)), 8, Math.max(1, Math.abs(Y(b.o) - Y(b.c))));
        });
        if (!reduce) {
          off += 0.3;
          if (off >= bw) {
            off = 0;
            add();
            if (bars.length > 400) bars.shift();
          }
          raf = requestAnimationFrame(draw);
        }
      };
      draw();
    },
  };
})();
