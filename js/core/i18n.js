/* TRADE MASTERY — interface language. English text is the key, so anything without a translation falls back to English.
   Add a language: add it to LANGS and give it a dictionary below (plus js/content/lessons.<code>.js for lesson text). */
(function () {
  'use strict';
  const TM = (window.TM = window.TM || {});
  const LANGS = [
    { code: 'en', name: 'English', dir: 'ltr' },
    { code: 'ar', name: 'العربية', dir: 'rtl' },
  ];
  const KEY = 'tradeMastery.lang';
  const D = { ar: {} };

  let lang = 'en';
  try {
    const saved = localStorage.getItem(KEY);
    if (LANGS.some((l) => l.code === saved)) lang = saved;
  } catch (e) {}

  // t('Hello {name}', { name }) → translated text with values filled in
  TM.t = function (s, vars) {
    let out = (lang !== 'en' && D[lang] && D[lang][s]) || s;
    if (vars) out = out.replace(/\{(\w+)\}/g, (m, k) => (vars[k] != null ? vars[k] : m));
    return out;
  };
  TM.i18n = {
    LANGS,
    dict: D,
    get lang() {
      return lang;
    },
    get dir() {
      return LANGS.find((l) => l.code === lang).dir;
    },
    apply() {
      const html = document.documentElement;
      html.lang = lang;
      html.dir = this.dir;
      if (lang === 'ar' && !document.getElementById('font-ar')) {
        const l = document.createElement('link');
        l.id = 'font-ar';
        l.rel = 'stylesheet';
        l.href = 'https://fonts.googleapis.com/css2?family=IBM+Plex+Sans+Arabic:wght@400;500;600;700&display=swap';
        document.head.appendChild(l);
      }
    },
    // saves on this device; the app also stores it in the account settings so it follows sign-in
    set(code, reload = true) {
      if (!LANGS.some((l) => l.code === code)) return;
      try {
        localStorage.setItem(KEY, code);
      } catch (e) {}
      if (TM.Store && TM.Store.s && TM.Store.s.settings) {
        TM.Store.s.settings.lang = code;
        TM.Store.save();
      }
      if (code !== lang && reload) location.reload();
      lang = code;
    },
    // a compact <select>, languages written in their own script
    picker(id) {
      return `<label class="lang-pick"><span>${TM.t('Language')}</span><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.5 2.7 3.8 5.7 3.8 9s-1.3 6.3-3.8 9c-2.5-2.7-3.8-5.7-3.8-9S9.5 5.7 12 3z"/></svg><select ${id ? `id="${id}"` : ''} aria-label="Language">${LANGS.map((l) => `<option value="${l.code}" lang="${l.code}" ${l.code === lang ? 'selected' : ''}>${l.name}</option>`).join('')}</select></label>`;
    },
  };
  TM.i18n.apply();

  D.ar = {
    // shell and navigation
    Language: 'اللغة',
    Dashboard: 'لوحة التحكم',
    'Trading Academy': 'أكاديمية التداول',
    'Practice Trading': 'التداول التدريبي',
    'Day Trading Sim': 'محاكي التداول اليومي',
    'Swing Trading Sim': 'محاكي التداول المتأرجح',
    'Crypto Trading': 'تداول العملات الرقمية',
    'Market Scenarios': 'سيناريوهات السوق',
    'Portfolio & Stats': 'المحفظة والإحصاءات',
    'Trading Challenges': 'تحديات التداول',
    Achievements: 'الإنجازات',
    'Trading Journal': 'دفتر التداول',
    'Knowledge Tests': 'اختبارات المعرفة',
    Learn: 'تعلّم',
    Trade: 'تداول',
    Track: 'تابِع',
    Settings: 'الإعدادات',
    'Sign out': 'تسجيل الخروج',
    'Help for this page': 'مساعدة لهذه الصفحة',
    Website: 'الموقع',
    Done: 'تم',
    // settings
    'Sound effects': 'المؤثرات الصوتية',
    'Coach hints during simulations': 'تلميحات المدرّب أثناء المحاكاة',
    'Reduce motion': 'تقليل الحركة',
    'Unlock all Academy levels': 'فتح جميع مستويات الأكاديمية',
    '(for experienced traders)': '(للمتداولين ذوي الخبرة)',
    'Practice market speed': 'سرعة السوق التدريبي',
    'Some screens are still in English. More of the app will be translated over time.': 'بعض الشاشات ما زالت بالإنجليزية. سنترجم المزيد من التطبيق مع الوقت.',
    // lesson player
    Practice: 'تمرين',
    Quiz: 'اختبار',
    Scenario: 'سيناريو',
    '← Academy': '→ الأكاديمية',
    '← Home': '→ الرئيسية',
    '← Back': '→ رجوع',
    'Next →': 'التالي ←',
    'Finish lesson ✓': 'إنهاء الدرس ✓',
    'Lesson {n}': 'الدرس {n}',
    'step {i} of {n}': 'الخطوة {i} من {n}',
    'Start Here: The Basics': 'ابدأ هنا: الأساسيات',
    'Complete the exercise to continue': 'أكمل التمرين للمتابعة',
    'Answer the questions to continue': 'أجب عن الأسئلة للمتابعة',
    'Finish the scenario to continue': 'أنهِ السيناريو للمتابعة',
    'Question {i} of {n}': 'السؤال {i} من {n}',
    'Next question →': 'السؤال التالي ←',
    'Done ✓': 'تم ✓',
    '{r}/{t} correct.': '{r} من {t} صحيحة.',
    'Excellent!': 'ممتاز!',
    'Review the explanations — they will come back in the Knowledge Test.': 'راجع الشروحات، فستعود في اختبار المعرفة.',
    'Lesson 1 complete': 'اكتمل الدرس الأول',
    quiz: 'الاختبار',
    scenario: 'السيناريو',
    risked: 'مُخاطَر به',
    'What you just learned:': 'ما تعلّمته للتو:',
    'Next: Lesson 2, {title}': 'التالي: الدرس الثاني، {title}',
    '{topics}. Then your first guided practice trade with $10,000 of simulated money.': '{topics}. ثم أول صفقة تدريبية موجّهة لك بمبلغ 10,000$ من المال الافتراضي.',
    'Create a free account to continue': 'أنشئ حسابًا مجانيًا للمتابعة',
    'Free: 14 lessons and the practice simulator. No card needed. Your lesson 1 result is saved in this browser and added to your new account.': 'مجانًا: 14 درسًا ومحاكي التدريب. لا حاجة لبطاقة. تُحفظ نتيجة الدرس الأول في هذا المتصفح وتُضاف إلى حسابك الجديد.',
    'Already have an account?': 'لديك حساب بالفعل؟',
    'Sign in': 'تسجيل الدخول',
    'What Is a Price Chart?': 'ما هو الرسم البياني للسعر؟',
    // exercises
    Check: 'تحقّق',
    'Show answer': 'أظهر الإجابة',
    'Your answer': 'إجابتك',
    'Type a number first.': 'اكتب رقمًا أولًا.',
    '✓ Correct! ': '✓ صحيح! ',
    'Not quite. ': 'ليس تمامًا. ',
    'Hint: ': 'تلميح: ',
    'Answer:': 'الإجابة:',
    '✓ Correct. ': '✓ صحيح. ',
    '✕ Not quite. ': '✕ ليس تمامًا. ',
    'Decision {i} of {n}': 'القرار {i} من {n}',
    'See what happened →': 'شاهد ما حدث ←',
    'Continue — reveal more →': 'تابع وأظهر المزيد ←',
    Submit: 'إرسال',
    'Strong decision.': 'قرار قوي.',
    'Reasonable, but not the best.': 'معقول، لكنه ليس الأفضل.',
    'Risky decision.': 'قرار محفوف بالمخاطر.',
    'Decision score': 'تقييم القرارات',
    // sign up / sign in / confirmation
    'Create account': 'إنشاء حساب',
    'Welcome back': 'مرحبًا بعودتك',
    'Sign in to continue where you left off.': 'سجّل الدخول لتكمل من حيث توقفت.',
    Email: 'البريد الإلكتروني',
    Password: 'كلمة المرور',
    'Your password': 'كلمة المرور',
    Show: 'إظهار',
    Hide: 'إخفاء',
    'Forgot your password?': 'نسيت كلمة المرور؟',
    'Resend confirmation email': 'أعد إرسال رسالة التأكيد',
    'Create your free account': 'أنشئ حسابك المجاني',
    'Takes 20 seconds. No card needed.': 'يستغرق 20 ثانية. لا حاجة لبطاقة.',
    'We email you a link to confirm your address.': 'سنرسل لك رابطًا لتأكيد بريدك الإلكتروني.',
    'Your name': 'اسمك',
    'What should we call you?': 'بماذا نناديك؟',
    'At least 8 characters': '8 أحرف على الأقل',
    'Reset your password': 'إعادة تعيين كلمة المرور',
    "Enter your email and we'll send you a reset link.": 'أدخل بريدك الإلكتروني وسنرسل لك رابط إعادة التعيين.',
    'Send reset link': 'أرسل رابط إعادة التعيين',
    '← Back to sign in': '→ العودة لتسجيل الدخول',
    'Sign in to save it': 'سجّل الدخول لحفظه',
    'Create your free account to save it': 'أنشئ حسابك المجاني لحفظه',
    'and start': 'وابدأ',
    'Lesson 2: What Is a Price Chart?': 'الدرس الثاني: ما هو الرسم البياني للسعر؟',
    'No card needed.': 'لا حاجة لبطاقة.',
    'Signing in…': 'جارٍ تسجيل الدخول…',
    'Creating account…': 'جارٍ إنشاء الحساب…',
    'Sending…': 'جارٍ الإرسال…',
    'Email confirmed. Taking you to your next lesson…': 'تم تأكيد البريد. ننقلك إلى درسك التالي…',
    'Please enter your name.': 'يرجى إدخال اسمك.',
    'Please enter a valid email address.': 'يرجى إدخال بريد إلكتروني صحيح.',
    'Use a password with at least 8 characters.': 'استخدم كلمة مرور من 8 أحرف على الأقل.',
    'Please enter your password.': 'يرجى إدخال كلمة المرور.',
    'Wrong email or password.': 'البريد الإلكتروني أو كلمة المرور غير صحيحة.',
    'An account with this email already exists. Try signing in instead.': 'يوجد حساب بهذا البريد بالفعل. جرّب تسجيل الدخول.',
    'Almost done! We sent a confirmation link to {email}. Open it on this device to go straight to your next lesson. (Check spam if it is not there in a minute.)': 'اقتربت! أرسلنا رابط تأكيد إلى {email}. افتحه على هذا الجهاز لتنتقل مباشرة إلى درسك التالي. (تحقّق من البريد غير المرغوب فيه إن لم يصل خلال دقيقة.)',
    'Enter the email address you signed up with.': 'أدخل البريد الإلكتروني الذي سجّلت به.',
    'If an account exists for {email}, a reset link is on its way.': 'إن كان هناك حساب باسم {email} فرابط إعادة التعيين في الطريق.',
    'Sent! Check your inbox (and spam) for a new confirmation link.': 'تم الإرسال! تحقّق من بريدك (والبريد غير المرغوب فيه) لتجد رابط تأكيد جديدًا.',
    'Too many emails were sent recently. Please wait a few minutes and try again.': 'أُرسل عدد كبير من الرسائل مؤخرًا. انتظر بضع دقائق ثم حاول مجددًا.',
    'One tap to finish': 'نقرة واحدة للإنهاء',
    'Tap below to confirm your email. You’ll go straight to your next lesson.': 'اضغط أدناه لتأكيد بريدك. ستنتقل مباشرة إلى درسك التالي.',
    'Confirm my email →': 'أكّد بريدي ←',
    'Confirming…': 'جارٍ التأكيد…',
    // guided first trade
    'Your first practice trade': 'أول صفقة تدريبية لك',
    '← Lessons': '→ الدروس',
    Start: 'ابدأ',
    'Got it →': 'فهمت ←',
    'Waiting for you…': 'بانتظارك…',
    'Speed up 5×': 'تسريع ×5',
    'Close the trade now': 'أغلق الصفقة الآن',
    'You have <b>{money}</b> of practice money. In six short steps you\'ll decide where you\'re wrong <i>before</i> buying, size the trade so being wrong costs about 1%, and set a target. Then the coach marks your <b>plan</b>, separately from the profit.': 'لديك <b>{money}</b> من المال التدريبي. في ست خطوات قصيرة ستحدد أين تكون مخطئًا <i>قبل</i> الشراء، وتحدد حجم الصفقة بحيث لا يكلّفك الخطأ أكثر من 1% تقريبًا، وتضع هدفًا. بعدها يقيّم المدرّب <b>خطتك</b> بمعزل عن الربح.',
    '1 of 6 · Read the quote': '1 من 6 · اقرأ السعر',
    '2 of 6 · Choose a direction': '2 من 6 · اختر الاتجاه',
    '3 of 6 · Decide where you are wrong': '3 من 6 · حدّد أين تكون مخطئًا',
    '4 of 6 · Size it to risk 1%': '4 من 6 · حدّد الحجم لمخاطرة 1%',
    '5 of 6 · Plan your exit': '5 من 6 · خطّط لخروجك',
    '6 of 6 · Place the trade': '6 من 6 · نفّذ الصفقة',
    'Now let the plan work': 'الآن دع الخطة تعمل',
    '{name} is trading around <b>{price}</b>. Buyers pay the <b>ask ({ask})</b> and sellers get the <b>bid ({bid})</b>. That small gap is the <b>spread</b>: a real cost, so every trade starts slightly down. Your results will include it.': 'يتداول {name} عند نحو <b>{price}</b>. يدفع المشترون <b>سعر الطلب ({ask})</b> ويحصل البائعون على <b>سعر العرض ({bid})</b>. هذا الفرق الصغير هو <b>الفارق السعري</b>: تكلفة حقيقية، لذا تبدأ كل صفقة بخسارة بسيطة. ستتضمّنه نتائجك.',
    'We\'ll <b>buy</b> (go long): you make money if the price rises and lose if it falls. "Buy / Long" is already selected.': 'سنقوم <b>بالشراء</b>: تربح إذا ارتفع السعر وتخسر إذا انخفض. خيار "شراء" محدد مسبقًا.',
    'Tap <b>suggest</b> next to Stop-loss. It puts your stop just below the recent low. If price falls that far, your idea was wrong, and the trade closes automatically while the loss is still small.': 'اضغط <b>اقتراح</b> بجانب وقف الخسارة. سيضع الوقف أسفل آخر قاع مباشرة. إذا هبط السعر إلى هناك فقد كانت فكرتك خاطئة، وتُغلق الصفقة تلقائيًا والخسارة ما زالت صغيرة.',
    'Size is set to <b>Risk 1%</b>. The app works out the size ({shares}) so that hitting your stop loses about <b>{risk}</b>, plus a little spread. That\'s how careful traders survive losing streaks: ten losses in a row still leave about 90% of the account.': 'الحجم مضبوط على <b>مخاطرة 1%</b>. يحسب التطبيق الحجم ({shares}) بحيث يخسر الوصول إلى الوقف نحو <b>{risk}</b> بالإضافة إلى فارق سعري بسيط. هكذا ينجو المتداولون الحذرون من سلاسل الخسائر: عشر خسائر متتالية تُبقي نحو 90% من الحساب.',
    'Tap <b>2R</b> next to Take-profit. Your target is twice as far away as your stop, so one win pays for two losses.': 'اضغط <b>2R</b> بجانب جني الأرباح. هدفك أبعد بمرتين من وقفك، لذا يغطي ربح واحد خسارتين.',
    'Check the trade summary: risk if stopped and reward : risk. Then press the green <b>Buy</b> button. If a ⚠ warning appears, read it; the button changes to "Place anyway".': 'راجع ملخص الصفقة: المخاطرة عند الوقف ونسبة العائد إلى المخاطرة. ثم اضغط زر <b>شراء</b> الأخضر. إذا ظهر تحذير ⚠ فاقرأه؛ سيتحوّل الزر إلى "نفّذ على أي حال".',
    'Your trade is live. The hard part is <b>not touching it</b>: the stop or the target will close it automatically. Speed up the market to see the result sooner. (Moving your stop further away would lower your grade.)': 'صفقتك مفتوحة. الجزء الصعب هو <b>ألّا تلمسها</b>: سيغلقها الوقف أو الهدف تلقائيًا. سرّع السوق لترى النتيجة أسرع. (إبعاد الوقف سيخفض تقييمك.)',
    'Your first trade is marked: {grade} for decisions, {pnl} result': 'تم تقييم صفقتك الأولى: {grade} للقرارات، والنتيجة {pnl}',
    'Open the review any time from the History tab. Try another trade on your own: same steps, different stock.': 'افتح المراجعة في أي وقت من تبويب السجل. جرّب صفقة أخرى بنفسك: الخطوات نفسها مع سهم مختلف.',
    'See the review again': 'اعرض المراجعة مجددًا',
    'Back to lessons →': 'العودة إلى الدروس ←',
    'Keep practising': 'واصل التدريب',
    // more settings, sign-up panel, practice header
    Account: 'الحساب',
    'Your trader name': 'اسمك كمتداول',
    Plan: 'الخطة',
    'Free plan': 'الخطة المجانية',
    'Upgrade to Pro': 'الترقية إلى Pro',
    'Save data': 'حفظ البيانات',
    'Export progress': 'تصدير التقدّم',
    'Import progress': 'استيراد التقدّم',
    Reset: 'إعادة الضبط',
    'Reset trading account': 'إعادة ضبط حساب التداول',
    'Reset account': 'إعادة ضبط الحساب',
    'Reset everything': 'إعادة ضبط كل شيء',
    'Online account · progress syncs across devices': 'حساب عبر الإنترنت · يُزامَن تقدّمك بين أجهزتك',
    'Progress saves automatically and syncs to your account.': 'يُحفظ تقدّمك تلقائيًا ويُزامَن مع حسابك.',
    'Back to $10,000, closes all positions and simulator sessions. Keeps XP, lessons, journal and history.': 'يعود الرصيد إلى $10,000 وتُغلق جميع المراكز وجلسات المحاكاة. تبقى النقاط والدروس والدفتر والسجل.',
    'Erases all progress, XP, achievements, journal and trades.': 'يمحو كل التقدّم والنقاط والإنجازات والدفتر والصفقات.',
    'Simulated stocks and $10,000 of virtual money. Nothing here is real, so mistakes cost nothing.': 'أسهم افتراضية و $10,000 من المال الافتراضي. لا شيء هنا حقيقي، لذا لا تكلّف الأخطاء شيئًا.',
    'Learn to trade <em>before</em> you risk real money.': 'تعلّم التداول <em>قبل</em> أن تخاطر بمال حقيقي.',
    'Start from zero': 'ابدأ من الصفر',
    'We explain what a chart even is before anything else.': 'نشرح لك ما هو الرسم البياني قبل أي شيء آخر.',
    '$10,000 of practice money': '$10,000 من المال التدريبي',
    'Every price and trade is simulated. Mistakes cost nothing.': 'كل سعر وكل صفقة افتراضية. الأخطاء لا تكلّف شيئًا.',
    'Learn the habits that matter': 'تعلّم العادات المهمة',
    'A coach grades your discipline, not your luck.': 'يقيّم المدرّب انضباطك، لا حظّك.',
    'Educational simulator only. Not financial advice.': 'محاكي تعليمي فقط. ليس نصيحة مالية.',
    // trade review plan checklist
    'Did you follow the plan?': 'هل التزمت بالخطة؟',
    'Set a stop before buying': 'وضعت وقف خسارة قبل الشراء',
    'Sized the trade to risk 2% or less': 'حجم الصفقة يخاطر بـ 2% أو أقل',
    'Set a target': 'وضعت هدفًا',
    'Kept the stop where it was planned': 'أبقيت الوقف حيث خُطّط له',
    'Closed it by hand': 'أغلقتها يدويًا',
    'Exited where the plan said': 'خرجت حيث حددت الخطة',
    'decision grade': 'تقييم القرار',
    yes: 'نعم',
    no: 'لا',
  };
})();
