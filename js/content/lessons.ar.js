/* TRADE MASTERY — Arabic text for the first lesson. Merged over the English lesson only when Arabic is chosen;
   anything not listed here stays in English. Same step order as js/content/lessons.js. */
(function () {
  'use strict';
  if (!TM.i18n || TM.i18n.lang !== 'ar') return;
  const AR = {
    '0-1': {
      title: 'ما هو التداول؟',
      topics: ['الشراء والبيع', 'الربح والخسارة', 'المال التدريبي'],
      steps: [
        {
          title: 'التداول في جملة واحدة',
          body: `<p>التداول يعني <b>أن تشتري شيئًا ثم تبيعه لاحقًا</b>، على أمل أن تبيعه بأكثر مما دفعت.</p>
        <ul class="bul"><li>تشتري بـ <b>$10</b> وتبيع بـ <b>$12</b> ← ربحت <b class="up">$2</b> على كل سهم. هذا هو <b>الربح</b>.</li><li>تشتري بـ <b>$10</b> وتبيع بـ <b>$8</b> ← خسرت <b class="down">$2</b> على كل سهم. هذه هي <b>الخسارة</b>.</li><li>هذا كل شيء حقًا. كل ما تبقى في هذه الأكاديمية يدور حول القيام بذلك <b>بحذر</b>: متى تشتري، ومتى تبيع، وكم تخاطر.</li></ul>`,
          visual: { w: 'html', html: `<div class="flow"><div class="flow-c"><span class="flow-t">تشتري</span><b class="mono">$10</b></div><div class="flow-a">← يرتفع السعر ←</div><div class="flow-c up-bd"><span class="flow-t">تبيع</span><b class="mono up">$12</b></div><div class="flow-r up">= ربح <span class="mono">+$2</span> للسهم</div></div><div class="flow"><div class="flow-c"><span class="flow-t">تشتري</span><b class="mono">$10</b></div><div class="flow-a">← ينخفض السعر ←</div><div class="flow-c down-bd"><span class="flow-t">تبيع</span><b class="mono down">$8</b></div><div class="flow-r down">= خسارة <span class="mono">−$2</span> للسهم</div></div>` },
        },
        {
          title: 'لماذا نتدرّب بمال افتراضي',
          body: `<ul class="bul"><li>كل شيء في Trade Mastery يستخدم <b>مالًا افتراضيًا (غير حقيقي)</b>. تبدأ بمبلغ <b class="mono">$10,000</b> ليس حقيقيًا.</li><li>تأتي الأسعار من <b>محاكي سوق</b> يتصرف مثل السوق الحقيقي، فيبدو تدريبك واقعيًا دون أن يكلّفك شيئًا.</li><li>التداول الحقيقي محفوف بالمخاطر. <b>معظم المبتدئين يخسرون المال</b>، غالبًا لأنهم لم يتعلموا إدارة المخاطر قط. وهذا بالضبط ما ستتدرّب عليه هنا.</li></ul>`,
          visual: { w: 'html', html: `<div class="cmp"><div><h4>في هذا التطبيق</h4><ul><li>مبلغ افتراضي <span class="mono">$10,000</span></li><li>الأخطاء لا تكلّف شيئًا</li><li>تتعلّم بالسرعة التي تناسبك</li></ul></div><div><h4>التداول الحقيقي</h4><ul><li>مالك الخاص</li><li>الأخطاء تكلّف مالًا حقيقيًا</li><li>فقط بعد أن تتدرّب</li></ul></div></div>` },
        },
        {
          qs: [
            { q: 'تشتري <b>5 أسهم</b> بسعر <b class="mono">$10</b> ثم تبيع الخمسة كلها بسعر <b class="mono">$12</b>. ماذا حدث؟', o: ['ربحت $10 ($2 × 5 أسهم)', 'خسرت $10', 'خرجت بلا ربح ولا خسارة', 'ربحت $12'], e: '<span class="mono">$12 − $10 = $2</span> على السهم، ولديك 5 أسهم: <b>ربح <span class="mono">$10</span></b>.' },
            { q: 'تشتري بسعر <b class="mono">$20</b>. ينخفض السعر إلى <b class="mono">$17</b> فتبيع. ماذا حدث؟', o: ['خسرت $3 على السهم', 'ربحت $3 على السهم', 'خرجت بلا ربح ولا خسارة', 'لا شيء، حتى يعود السعر'], e: 'البيع بأقل من سعر شرائك خسارة. الخسائر جزء طبيعي من التداول، والمهارة هي إبقاؤها صغيرة.' },
            { q: 'هل مبلغ $10,000 في هذا التطبيق مال حقيقي؟', o: ['لا، إنه مال تدريبي افتراضي', 'نعم', 'فقط بعد المستوى 7', 'فقط في العملات الرقمية'], e: 'كل دولار وكل سعر وكل صفقة في التطبيق افتراضية.' },
            { q: 'ما الهدف الأساسي من هذه الأكاديمية؟', o: ['تعلّم التداول بحذر وإدارة المخاطر قبل استخدام مال حقيقي', 'الثراء السريع', 'إيجاد صفقة تربح دائمًا', 'نسخ المتداولين الآخرين'], e: 'لا توجد صفقة تربح دائمًا. المتداولون الجيدون يربحون بإبقاء الخسائر صغيرة واتباع خطة.' },
          ],
        },
        {
          intro: 'اشتريت 10 أسهم في شركة افتراضية بسعر <b class="mono">$100</b>. الخط الأخضر الفاتح المكتوب عليه <b>اشتريت</b> يحدد سعر شرائك.',
          stages: [
            { q: 'خط السعر الآن <b>فوق</b> الخط الأخضر الفاتح حيث اشتريت. أنت الآن…', options: [{ t: 'في ربح: السعر أعلى مما دفعت', fb: 'صحيح! فوق سعر شرائك يعني أنك رابح. لكن الربح لا يُثبَّت حتى تبيع.' }, { t: 'في خسارة', fb: 'الخسارة تعني أن السعر تحت سعر شرائك.' }, { t: 'متعادل تمامًا', fb: 'التعادل يعني أن السعر على خط الشراء نفسه.' }] },
            { q: 'ارتفع السعر أكثر. إذا بعت الآن، يصبح ربحك…', options: [{ t: 'مُثبَّتًا. البيع يجعله حقيقيًا', fb: 'البيع يحوّل الربح "على الورق" إلى ربح محقَّق.' }, { t: 'ما زال على الورق فقط', fb: 'فقط ما دمت محتفظًا بالسهم. البيع يثبّته.' }, { t: 'يختفي', fb: 'البيع يثبّت الربح ولا يزيله.' }] },
          ],
          outro: 'اشترِ بسعر منخفض وبِع بسعر أعلى. سهل القول وصعب الإتقان. بقية الأكاديمية تريك كيف.',
        },
      ],
    },
    '0-2': { title: 'ما هو الرسم البياني للسعر؟', topics: ['محورا الزمن والسعر', 'قراءة الرسم الخطي', 'صعود وهبوط وتحرّك جانبي'], steps: [] },
  };
  // copy only the text fields onto the English lesson; answers, charts and scoring stay as they are
  Object.keys(AR).forEach((id) => {
    const L = TM.Lessons.byId(id);
    const A = AR[id];
    if (!L) return;
    L.title = A.title;
    L.topics = A.topics;
    A.steps.forEach((a, k) => {
      const st = L.steps[k];
      if (!st) return;
      ['title', 'body', 'given', 'prompt', 'hint', 'explain', 'intro', 'outro'].forEach((f) => a[f] != null && (st[f] = a[f]));
      if (a.visual && st.visual) st.visual = Object.assign({}, st.visual, a.visual);
      if (a.qs) a.qs.forEach((q, i) => st.qs[i] && Object.assign(st.qs[i], { q: q.q, o: q.o, e: q.e }));
      if (a.stages)
        a.stages.forEach((sg, i) => {
          const S = st.stages[i];
          if (!S) return;
          S.q = sg.q;
          sg.options.forEach((o, j) => S.options[j] && Object.assign(S.options[j], o));
          (S.lines || []).forEach((l) => l.label === 'You bought' && (l.label = 'اشتريت'));
        });
    });
  });
})();
