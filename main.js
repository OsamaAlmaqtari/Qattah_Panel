// الدخول، الهيكل العام، والتنقل بين الأقسام.
(() => {
  'use strict';
  const { h } = Q;
  const app = document.getElementById('app');
  const NAV = [
    ['dashboard', 'الإحصائيات', '📊'],
    ['users', 'المستخدمون', '👤'],
    ['housings', 'المساكن', '🏠'],
    ['ads', 'الإعلانات والإعدادات', '📢'],
    ['i18n', 'اللغات والترجمات', '🌐'],
    ['defaults', 'التصنيفات وطرق التسليم', '🧾'],
    ['admins', 'المدراء', '🔑'],
  ];
  let renderToken = 0;

  function normPhone(input) {
    let s = String(input).trim();
    const ar = '٠١٢٣٤٥٦٧٨٩';
    s = s.replace(/[٠-٩]/g, (c) => String(ar.indexOf(c)));
    const plus = s.startsWith('+') || s.startsWith('00');
    const d = s.replace(/[^0-9]/g, '').replace(/^00/, '');
    const full = `+${d}`;
    return plus && /^\+[1-9][0-9]{7,14}$/.test(full) ? full : null;
  }

  async function signIn(id, pw) {
    id = id.trim();
    let email = id;
    if (!id.includes('@')) {
      const phone = normPhone(id);
      if (!phone) throw new Error('اكتب الجوال مع رمز الدولة مثل +967771234567، أو استعمل البريد الإلكتروني.');
      const found = await Q.rpc('email_for_phone', { p_phone: phone });
      if (!found) throw new Error('لا يوجد حساب بهذا الرقم.');
      email = found;
    }
    const { error } = await Q.db.auth.signInWithPassword({ email, password: pw });
    if (error) throw error;
  }

  function loginView(note) {
    const id = h('input', { type: 'text', autocomplete: 'username', placeholder: 'البريد الإلكتروني أو الجوال', dir: 'ltr', required: true });
    const pw = h('input', { type: 'password', autocomplete: 'current-password', placeholder: 'كلمة السر', dir: 'ltr', required: true });
    const btn = h('button', { class: 'btn primary block', type: 'submit' }, 'دخول');
    const form = h('form', { class: 'login-card card', onsubmit: (e) => { e.preventDefault(); Q.busy(btn, async () => { await signIn(id.value, pw.value); await boot(); }); } },
      h('div', { class: 'brand big' }, h('span', { class: 'logo' }, 'قَطّة'), h('small', null, 'لوحة تحكم المالك')),
      note ? h('div', { class: 'note-box' }, note) : null,
      Q.field('الحساب', id), Q.field('كلمة السر', pw), btn,
      h('p', { class: 'muted small' }, 'الدخول بنفس حسابك في التطبيق. لا يعمل إلا إذا كان الحساب مضافاً إلى المدراء.'));
    Q.mount(app, h('div', { class: 'login-wrap' }, form));
    id.focus();
  }

  function notAdminView(user) {
    const sql = `insert into admins (user_id) values ('${user.id}');`;
    Q.mount(app, h('div', { class: 'login-wrap' }, h('div', { class: 'login-card card wide' },
      h('h2', null, 'هذا الحساب ليس مديراً بعد'),
      h('p', null, `سجّلت الدخول باسم ${user.email}، لكنه غير موجود في جدول المدراء. لتجعله مديراً شغّل هذا الأمر مرة واحدة في Supabase ← SQL Editor:`),
      h('pre', { class: 'code', dir: 'ltr' }, sql),
      h('div', { class: 'row gap' },
        h('button', { class: 'btn', onclick: () => Q.copy(sql) }, 'نسخ الأمر'),
        h('button', { class: 'btn primary', onclick: () => boot() }, 'جرّبت، أعد الفحص'),
        h('button', { class: 'btn ghost', onclick: () => Q.db.auth.signOut() }, 'تسجيل الخروج')))));
  }

  function shell(user, profileName) {
    const nav = h('nav', { class: 'nav', 'aria-label': 'الأقسام' }, NAV.map(([k, label, ic]) => h('a', { href: `#/${k}`, 'data-k': k }, h('span', { class: 'ic', 'aria-hidden': 'true' }, ic), label)));
    const main = h('main', { id: 'main', tabindex: '-1' });
    Q.mount(app, h('div', { class: 'shell' },
      h('header', { class: 'top' }, h('div', { class: 'brand' }, h('span', { class: 'logo' }, 'قَطّة'), h('small', null, 'لوحة المالك')),
        h('div', { class: 'row gap' }, h('span', { class: 'who' }, profileName || user.email), h('button', { class: 'btn sm ghost', onclick: () => Q.db.auth.signOut() }, 'خروج'))),
      nav, main));
    return main;
  }

  async function route() {
    const main = document.getElementById('main');
    if (!main) return;
    const key = (location.hash.match(/^#\/([a-z0-9]+)/) || [])[1];
    const k = NAV.some((n) => n[0] === key) ? key : 'dashboard';
    document.querySelectorAll('.nav a').forEach((a) => a.classList.toggle('on', a.dataset.k === k));
    const my = ++renderToken;
    Q.mount(main, Q.loading());
    const holder = h('div');
    try {
      await Q.views[k](holder);
      if (my === renderToken) { Q.mount(main, holder); main.scrollTop = 0; window.scrollTo(0, 0); }
    } catch (e) {
      if (my !== renderToken) return;
      const m = String(e && e.message || e);
      if (/jwt|NOT_ADMIN|not authenticated/i.test(m) || (e && (e.status === 401 || e.code === 'PGRST301'))) { await Q.db.auth.signOut(); return; }
      Q.mount(main, h('div', { class: 'card' }, h('h3', null, 'تعذّر تحميل القسم'), h('p', null, Q.errText(e)), h('button', { class: 'btn', onclick: route }, 'إعادة المحاولة')));
    }
  }

  async function boot() {
    const { data } = await Q.db.auth.getSession();
    const session = data && data.session;
    if (!session) { loginView(); return; }
    let isAdmin = false;
    try { isAdmin = (await Q.rpc('is_admin')) === true; } catch (e) { Q.toast(Q.errText(e), 'err'); }
    if (!isAdmin) { notAdminView(session.user); return; }
    let name = '';
    try { const p = await Q.q(Q.db.from('profiles').select('name').eq('id', session.user.id).maybeSingle()); name = p && p.name; } catch (_) { /* الاسم اختياري */ }
    Q.clear(document.getElementById('toast'));
    shell(session.user, name);
    await route();
  }

  window.addEventListener('hashchange', route);
  Q.db.auth.onAuthStateChange((ev) => { if (ev === 'SIGNED_OUT') loginView(); });
  boot();
})();
