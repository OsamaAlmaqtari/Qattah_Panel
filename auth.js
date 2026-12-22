// صفحة تعيين كلمة المرور الجديدة (الرابط الذي يصل في الإيميل بعد «نسيت كلمة المرور؟») وصفحة تأكيد البريد.
// تعمل بلا خادم: الرمز في عنوان الصفحة بعد # لا يُرسَل لأي خادم، ولا يُحفظ في المتصفح.
(function () {
  'use strict';
  var L = ((navigator.language || 'ar') + '').toLowerCase().indexOf('ar') === 0 ? 'ar' : 'en';
  var TX = {
    ar: {
      formT: 'كلمة مرور جديدة', formP: 'اكتب كلمة المرور الجديدة لحسابك في قَطّة.',
      pw1: 'كلمة المرور الجديدة', pw2: 'أعد كتابة كلمة المرور', go: 'حفظ كلمة المرور', saving: 'جارٍ الحفظ…',
      short: 'كلمة المرور قصيرة، اكتب 6 أحرف على الأقل', mismatch: 'كلمتا المرور غير متطابقتين',
      same: 'اختر كلمة مرور مختلفة عن القديمة', net: 'تعذّر الاتصال، تأكد من الإنترنت وحاول مرة أخرى', weak: 'كلمة المرور ضعيفة، جرّب أخرى',
      doneT: 'تم تغيير كلمة المرور', doneOk: 'تم الحفظ بنجاح', doneP: 'ارجع إلى تطبيق قَطّة وسجّل الدخول بكلمة المرور الجديدة.',
      expT: 'الرابط لا يعمل', expP: 'انتهت صلاحية الرابط أو استُخدم من قبل (بعض برامج البريد تفتحه تلقائياً قبل أن تضغطه). ارجع إلى التطبيق واضغط «نسيت كلمة المرور؟» مرة أخرى، ثم افتح الرابط الجديد مباشرة.',
      oldT: 'الرابط من نسخة قديمة', oldP: 'حدّث تطبيق قَطّة إلى آخر نسخة، ثم اضغط «نسيت كلمة المرور؟» لطلب رابط جديد.',
      confT: 'تم تأكيد بريدك', confOk: 'تم التأكيد', confP: 'ارجع إلى تطبيق قَطّة وسجّل الدخول.',
      infoT: 'قَطّة', infoP: 'تُفتح هذه الصفحة من الرابط الذي يصلك بالبريد الإلكتروني. افتح الرابط من رسالة قَطّة مباشرة.'
    },
    en: {
      formT: 'New password', formP: 'Type the new password for your Qattah account.',
      pw1: 'New password', pw2: 'Repeat the password', go: 'Save password', saving: 'Saving…',
      short: 'Password is too short, use at least 6 characters', mismatch: "The passwords don't match",
      same: 'Choose a password different from the old one', net: 'Could not connect. Check your internet and try again', weak: 'That password is too weak, try another one',
      doneT: 'Password changed', doneOk: 'Saved successfully', doneP: 'Go back to the Qattah app and sign in with your new password.',
      expT: 'This link does not work', expP: 'The link has expired or was already used (some mail apps open links automatically before you tap them). Go back to the app, tap "Forgot password?" again, then open the new link right away.',
      oldT: 'Link from an old version', oldP: 'Update the Qattah app to the latest version, then tap "Forgot password?" to request a new link.',
      confT: 'Your email is confirmed', confOk: 'Confirmed', confP: 'Go back to the Qattah app and sign in.',
      infoT: 'Qattah', infoP: 'This page opens from the link in the email we send you. Open the link from the Qattah email directly.'
    }
  }[L];
  document.documentElement.lang = L;
  document.documentElement.dir = L === 'ar' ? 'rtl' : 'ltr';

  function $(id) { return document.getElementById(id); }
  function view(name) { $('v-form').classList.toggle('hide', name !== 'form'); $('v-note').classList.toggle('hide', name !== 'note'); }
  function note(title, text, okText) {
    $('t-note').textContent = title;
    $('p-note').textContent = text;
    var ok = $('ok-box');
    ok.textContent = okText || '';
    ok.classList.toggle('hide', !okText);
    view('note');
  }

  var hash = new URLSearchParams((location.hash || '').replace(/^#/, ''));
  var query = new URLSearchParams(location.search || '');
  function pick(k) { return hash.get(k) || query.get(k); }

  // Remove the one-time tokens from the address bar and history as soon as they are read.
  function clean() { try { history.replaceState(null, '', location.pathname); } catch (e) { /* ignore */ } }

  if (pick('error') || pick('error_code') || pick('error_description')) {
    clean();
    return note(TX.expT, TX.expP);
  }
  var type = pick('type');
  if (hash.get('access_token') && type && type !== 'recovery') {
    clean();
    return note(TX.confT, TX.confP, TX.confOk);
  }
  if (!hash.get('access_token') && query.get('code')) {
    clean();
    return note(TX.oldT, TX.oldP);
  }
  if (!hash.get('access_token')) {
    return note(TX.infoT, TX.infoP);
  }

  // type=recovery: a short-lived session comes with the link; it stays in memory only.
  var sb = supabase.createClient(window.QATTAH.url, window.QATTAH.key, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: true, flowType: 'implicit' }
  });
  $('t-form').textContent = TX.formT;
  $('p-form').textContent = TX.formP;
  $('l-pw1').textContent = TX.pw1;
  $('l-pw2').textContent = TX.pw2;
  $('go').textContent = TX.go;

  sb.auth.getSession().then(function (r) {
    clean();
    if (r && r.data && r.data.session) view('form'); else note(TX.expT, TX.expP);
  }).catch(function () { clean(); note(TX.expT, TX.expP); });

  $('f').addEventListener('submit', function (ev) {
    ev.preventDefault();
    var err = $('err');
    err.textContent = '';
    var a = $('pw1').value, b = $('pw2').value;
    if (a.length < 6) { err.textContent = TX.short; return; }
    if (a !== b) { err.textContent = TX.mismatch; return; }
    var btn = $('go');
    btn.disabled = true;
    btn.textContent = TX.saving;
    sb.auth.updateUser({ password: a }).then(function (r) {
      if (r && r.error) throw r.error;
      note(TX.doneT, TX.doneP, TX.doneOk);
      return sb.auth.signOut({ scope: 'local' }).catch(function () {});
    }).catch(function (e) {
      btn.disabled = false;
      btn.textContent = TX.go;
      var m = ((e && e.message) || '') + '';
      var code = (e && (e.code || e.name)) || '';
      if (/different from the old/i.test(m) || code === 'same_password') err.textContent = TX.same;
      else if (/weak|pwned|password should/i.test(m) || code === 'weak_password') err.textContent = TX.weak;
      else if (/session|jwt|expired|not authenticated|AuthSessionMissing/i.test(m + code)) note(TX.expT, TX.expP);
      else err.textContent = TX.net;
    });
  });
})();
