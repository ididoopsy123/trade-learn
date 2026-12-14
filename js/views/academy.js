/* TRADE MASTERY — Section 1: Trading Academy (learning path + lesson player) */
(function () {
  'use strict';
  const U = TM.U;
  const S = () => TM.Store.s;

  TM.recordAnswer = function (lessonId, ok) {
    const t = S().quiz.topics;
    t[lessonId] = t[lessonId] || { r: 0, w: 0 };
    ok ? t[lessonId].r++ : t[lessonId].w++;
    S().counters.quizAnswered++;
    if (ok) S().counters.quizCorrect++;
    TM.Progress.goal('quiz');
    TM.Store.save();
  };

  TM.Views.academy = function (el) {
    const s = S();
    const done = (id) => s.lessons[id] && s.lessons[id].done;
    const next = TM.Lessons.next();
    const total = TM.Lessons.list.length;
    const nDone = TM.Lessons.list.filter((l) => done(l.id)).length;
    el.innerHTML = `
      <div class="page-head"><div><h2>Trading Academy</h2><p class="muted">Seven levels from zero to strategist, plus a crypto track. Every lesson: explanation → visual → hands-on exercise → quiz → real scenario.</p></div>
      <div class="ring" style="--p:${(nDone / total) * 100}"><b>${nDone}</b><small>/ ${total}</small></div></div>
      <div class="levels">${TM.Lessons.LEVELS.map((L) => {
        const ls = TM.Lessons.ofLevel(L.id);
        const unlocked = TM.Lessons.levelUnlocked(L.id);
        const nd = ls.filter((l) => done(l.id)).length;
        const test = s.quiz.levels[L.id];
        return `<section class="level card ${unlocked ? '' : 'locked'} ${L.star ? 'star' : ''}">
          <header class="lv-head"><span class="lv-ic">${L.icon}</span><div class="lv-t"><div class="eyebrow">${L.id === 'C' ? 'Bonus track' : 'Level ' + L.id}${L.star ? ' · ⭐ Most important' : ''}</div><h3>${L.name}</h3><p class="muted small">${L.blurb}</p></div>
          <div class="lv-prog"><div class="xpbar"><i style="width:${(nd / ls.length) * 100}%"></i></div><span class="small muted">${nd}/${ls.length} lessons${L.rank !== 'Bonus' ? ' · unlocks rank ' + L.rank : ''}</span></div></header>
          ${unlocked ? '' : `<div class="lock-msg">${TM.ICON.lock} Complete ${L.id === 'C' ? 'Level 1' : 'Level ' + (typeof L.id === 'number' ? L.id - 1 : '')} to unlock — or enable "Unlock all levels" in Settings.</div>`}
          <div class="lessons">${ls
            .map((l) => {
              const st = done(l.id) ? 'done' : next && next.id === l.id ? 'next' : unlocked ? 'open' : 'locked';
              const proTag = TM.Pro.canLesson(l) ? '' : TM.Pro.tag();
              return `<a class="lesson ${st}" href="${unlocked ? '#lesson-' + l.id : '#academy'}" ${unlocked ? '' : 'aria-disabled="true"'}><span class="ls-n">${l.id.replace('-', '.')}</span><span class="ls-b"><b>${U.esc(l.title)}</b><span class="small muted">${l.topics.join(' · ')}</span></span>${proTag}<span class="ls-s">${st === 'done' ? '✓' : st === 'next' ? '▶' : st === 'locked' ? '🔒' : ''}</span></a>`;
            })
            .join('')}
            <a class="lesson test ${unlocked ? '' : 'locked'}" href="${unlocked ? '#test-' + L.id : '#academy'}"><span class="ls-n">🧠</span><span class="ls-b"><b>${L.name} — Knowledge Test</b><span class="small muted">${test ? `Best ${test.best}% · ${test.passed ? 'Passed ✓' : 'Not passed yet'}` : '10 questions · pass with 70%'}</span></span><span class="ls-s">${test && test.passed ? '✓' : ''}</span></a>
          </div></section>`;
      }).join('')}</div>`;
    U.$$('.lesson[aria-disabled]', el).forEach((a) => a.addEventListener('click', (e) => {
      e.preventDefault();
      U.toast('This level is locked. Finish the previous level first (or enable "Unlock all levels" in Settings).', 'info');
    }));
  };

  /* ---------------- lesson player ---------------- */
  TM.Views.lesson = function (el, id, preview = false) {
    const lesson = TM.Lessons.byId(id);
    if (!lesson) {
      location.hash = '#academy';
      return;
    }
    if (!TM.Pro.canLesson(lesson)) {
      TM.Pro.wall(el, `Lesson ${id.replace('-', '.')} “${lesson.title}” is part of Pro`);
      return;
    }
    if (!TM.Lessons.unlocked(lesson)) {
      el.innerHTML = `<div class="card"><h3>${TM.ICON.lock} Lesson locked</h3><p class="muted">Complete the previous level first, or enable "Unlock all levels" in Settings.</p><a class="btn btn-primary" href="#academy">Back to the Academy</a></div>`;
      return;
    }
    const s = S();
    const firstTime = !(s.lessons[id] && s.lessons[id].done);
    if (id === '0-1' && window.TMTrack) TMTrack.once('lesson1_start', { guest: !!preview });
    const steps = lesson.steps;
    const solved = new Array(steps.length).fill(false);
    let i = 0,
      widget = null,
      shownAt = 0;
    // keep the learner's place through a refresh (this tab only)
    const posKey = 'tm.lessonStep.' + id;
    let resume = 0;
    try {
      resume = Math.min(steps.length - 1, Math.max(0, +sessionStorage.getItem(posKey) || 0));
    } catch (e) {}
    for (let k = 0; k < resume; k++) solved[k] = true;
    const res = { quizRight: 0, quizTotal: 0, exFirst: 0, scen: null };
    const label = { learn: TM.t('Learn'), do: TM.t('Practice'), quiz: TM.t('Quiz'), scenario: TM.t('Scenario') };
    const lv = TM.Lessons.LEVELS.find((L) => L.id === lesson.level);
    el.innerHTML = `
      <div class="lesson-top"><a class="btn btn-ghost btn-sm" href="#academy">${TM.t('← Academy')}</a><div class="lt-t"><h2>${U.esc(lesson.title)}</h2><div class="muted small">${TM.t('Lesson {n}', { n: id.replace('-', '.') })} · ${lesson.level === 'C' ? 'Crypto track' : TM.t(lv.name)} · <span id="ls-count"></span></div></div></div>
      <div class="stepper">${steps.map((st, k) => `<button class="stp" data-k="${k}"><i></i><span>${label[st.type]}</span></button>`).join('')}</div>
      <div class="lesson-body card"></div>
      <div class="lesson-nav"><button class="btn btn-ghost" id="ls-back">${TM.t('← Back')}</button><span class="muted small" id="ls-req"></span><button class="btn btn-primary" id="ls-next">${TM.t('Next →')}</button></div>`;
    const body = el.querySelector('.lesson-body');
    const nextB = el.querySelector('#ls-next');
    const backB = el.querySelector('#ls-back');
    const req = el.querySelector('#ls-req');

    const refreshNav = () => {
      U.$$('.stp', el).forEach((b, k) => {
        b.classList.toggle('on', k === i);
        b.classList.toggle('done', solved[k]);
        b.disabled = k > i && !solved.slice(0, k).every(Boolean);
      });
      const st = steps[i];
      const needs = st.type !== 'learn' && !solved[i];
      nextB.disabled = needs;
      req.textContent = needs ? TM.t({ do: 'Complete the exercise to continue', quiz: 'Answer the questions to continue', scenario: 'Finish the scenario to continue' }[st.type]) : '';
      nextB.textContent = TM.t(i === steps.length - 1 ? 'Finish lesson ✓' : 'Next →');
      backB.disabled = i === 0;
      el.querySelector('#ls-count').textContent = TM.t('step {i} of {n}', { i: i + 1, n: steps.length });
    };
    const show = (k) => {
      // which lesson-1 step people reach, so drop-off can be seen step by step
      if (id === '0-1' && window.TMTrack) TMTrack.once('lesson1_step_' + (k + 1), { guest: !!preview });
      if (widget && widget.destroy) widget.destroy();
      widget = null;
      i = k;
      shownAt = Date.now();
      try {
        sessionStorage.setItem(posKey, String(k));
      } catch (e) {}
      const st = steps[i];
      body.innerHTML = '';
      body.classList.remove('fade-in');
      void body.offsetWidth;
      body.classList.add('fade-in');
      TM.Coach.setContext({ view: 'lesson', hint: null, label: 'Lesson ' + id.replace('-', '.') });
      if (st.type === 'learn') {
        body.insertAdjacentHTML('beforeend', `<h3>${st.title}</h3><div class="learn-text">${st.body}</div>`);
        TM.glossify(body.querySelector('.learn-text'));
        if (st.visual) {
          const v = U.el('<div class="learn-visual"></div>');
          body.appendChild(v);
          widget = TM.W[st.visual.w](v, st.visual, () => {});
        }
        solved[i] = true;
      } else if (st.type === 'do') {
        widget = TM.W[st.w](body, st, (r) => {
          if (!solved[i] && r.firstTry) res.exFirst++;
          solved[i] = true;
          refreshNav();
        });
      } else if (st.type === 'quiz') {
        runQuiz(st);
      } else if (st.type === 'scenario') {
        widget = TM.W.scenario(body, st, (r) => {
          res.scen = r.score;
          solved[i] = true;
          refreshNav();
        });
      }
      refreshNav();
      // only bring the step into view when the learner has scrolled past its top; never jump on open
      const top = el.getBoundingClientRect().top;
      if (top < 0) window.scrollBy({ top: top - 8, behavior: 'auto' });
    };
    const runQuiz = (st) => {
      let qi = 0;
      body.insertAdjacentHTML('beforeend', `<div class="qz"></div>`);
      const box = body.querySelector('.qz');
      const one = () => {
        const qq = st.qs[qi];
        box.innerHTML = `<div class="muted small">${TM.t('Question {i} of {n}', { i: qi + 1, n: st.qs.length })}</div>`;
        const order = U.shuffle(qq.o.map((t, k) => ({ t, k })));
        TM.W.choice(box, { prompt: qq.q, options: order.map((x) => x.t), answer: order.findIndex((x) => x.k === qq.a), explain: qq.e }, (r) => {
          res.quizTotal++;
          if (r.ok) res.quizRight++;
          TM.recordAnswer(id, r.ok);
          const b = U.el(`<button class="btn btn-primary">${TM.t(qi < st.qs.length - 1 ? 'Next question →' : 'Done ✓')}</button>`);
          b.onclick = () => {
            qi++;
            if (qi < st.qs.length) one();
            else {
              box.innerHTML = `<div class="qz-end">${TM.t('{r}/{t} correct.', { r: `<b>${res.quizRight}</b>`, t: `<b>${res.quizTotal}</b>` })} ${TM.t(res.quizRight === res.quizTotal ? 'Excellent!' : 'Review the explanations — they will come back in the Knowledge Test.')}</div>`;
              solved[i] = true;
              refreshNav();
            }
          };
          box.appendChild(b);
        });
      };
      one();
    };
    const finish = () => {
      if (widget && widget.destroy) widget.destroy();
      widget = null;
      try {
        sessionStorage.removeItem(posKey);
      } catch (e) {}
      if (preview) {
        const completion = { done: true, at: Date.now(), quiz: { r: res.quizRight, t: res.quizTotal }, scen: res.scen };
        try {
          localStorage.setItem('tradeMastery.introComplete', JSON.stringify(completion));
        } catch (e) {}
        if (window.TMTrack) TMTrack.once('lesson1_complete', { guest: true, quiz: res.quizRight + '/' + res.quizTotal });
        el.querySelector('.stepper').innerHTML = '';
        el.querySelector('.lesson-nav').hidden = true;
        const next = TM.Lessons.byId('0-2');
        const appPath = location.pathname;
        body.innerHTML = `<div class="ls-done guest-done"><h3>${TM.t('Lesson 1 complete')}</h3>
          <div class="ls-done-stats"><div><b>${res.quizRight}/${res.quizTotal}</b><span>${TM.t('quiz')}</span></div><div><b>${res.scen != null ? res.scen + '%' : '—'}</b><span>${TM.t('scenario')}</span></div><div><b>$0</b><span>${TM.t('risked')}</span></div></div>
          <p><b>${TM.t('What you just learned:')}</b> ${U.esc(lesson.topics.join(' · '))}.</p>
          <div class="next-up"><b>${TM.t('Next: Lesson 2, {title}', { title: U.esc(TM.t(next.title)) })}</b><span class="muted small">${TM.t('{topics}. Then your first guided practice trade with $10,000 of simulated money.', { topics: U.esc(next.topics.join(' · ')) })}</span></div>
          <div class="btn-row center"><a class="btn btn-primary btn-lg" href="${appPath}?intro=continue">${TM.t('Create a free account to continue')}</a></div>
          <p class="small muted center">${TM.t('Free: 14 lessons and the practice simulator. No card needed. Your lesson 1 result is saved in this browser and added to your new account.')}</p>
          <p class="small center">${TM.t('Already have an account?')} <a href="${appPath}?intro=continue&amp;tab=in" class="link-in">${TM.t('Sign in')}</a></p></div>`;
        return;
      }
      let xp = 0;
      if (firstTime) {
        xp = 80 + res.quizRight * 10 + res.exFirst * 10 + (res.scen != null && res.scen >= 70 ? 20 : 0);
        s.lessons[id] = { done: true, at: Date.now(), quiz: { r: res.quizRight, t: res.quizTotal }, scen: res.scen };
        TM.Store.save();
        TM.Progress.addXP(xp, 'Lesson ' + id.replace('-', '.') + ' complete');
        TM.Progress.goal('lesson');
        if (window.TMTrack && id === '0-1') TMTrack.once('lesson1_complete', { guest: false }, true);
        if (window.TMTrack && id === '0-2') TMTrack.once('lesson2_complete', null, true);
      }
      const noTradesYet = !s.trades.some((t) => t.mode === 'practice' || t.mode === 'crypto');
      const guidedCta = lesson.level === 0 && id !== '0-1' && noTradesYet ? `<div class="guided-cta"><b>Ready to try it with practice money?</b><span class="muted small">A guided practice trade: choose an entry, size it to risk 1%, set your exit, and get your trade graded. About 3 minutes.</span><a class="btn btn-primary" href="#guided">Start my first practice trade</a></div>` : '';
      const nxt = TM.Lessons.next();
      const levelNowDone = TM.Progress.levelDone(lesson.level);
      el.querySelector('.stepper').innerHTML = '';
      el.querySelector('.lesson-nav').innerHTML = '';
      body.innerHTML = `<div class="ls-done"><h3>Lesson complete</h3>
        <div class="ls-done-stats"><div><b>${res.quizRight}/${res.quizTotal}</b><span>quiz</span></div><div><b>${res.scen != null ? res.scen + '%' : '—'}</b><span>scenario</span></div><div><b class="xp">${firstTime ? '+' + xp : '—'}</b><span>XP${firstTime ? '' : ' (replay)'}</span></div></div>
        <p class="muted">Key idea: ${U.esc(lesson.topics.join(', '))}. Put it to work in the simulators.</p>${guidedCta}
        <div class="btn-row center">${levelNowDone ? `<a class="btn btn-primary" href="#test-${lesson.level}">🧠 Take the ${lv.name} test</a>` : ''}${nxt ? `<a class="btn ${levelNowDone ? 'btn-ghost' : 'btn-primary'}" href="#lesson-${nxt.id}">Next: ${nxt.id.replace('-', '.')} ${U.esc(nxt.title)} →</a>` : ''}<a class="btn btn-ghost" href="#academy">Back to Academy</a></div></div>`;
      U.sound('level');
    };
    nextB.onclick = () => {
      // a double tap must not skip a step
      if (nextB.disabled || Date.now() - shownAt < 350) return;
      if (i === steps.length - 1) finish();
      else show(i + 1);
    };
    backB.onclick = () => i > 0 && Date.now() - shownAt > 250 && show(i - 1);
    U.on(el.querySelector('.stepper'), 'click', '.stp', (e, b) => {
      const k = +b.dataset.k;
      if (!b.disabled) show(k);
    });
    show(resume);
    return { destroy: () => widget && widget.destroy && widget.destroy() };
  };
})();
