// الأقسام: الإحصائيات، المستخدمون، المساكن
(() => {
  'use strict';
  const { h } = Q;
  const V = (Q.views = Q.views || {});

  // ---------------- الإحصائيات ----------------
  V.dashboard = async (root) => {
    const s = await Q.rpc('admin_stats');
    const kpi = (label, value, sub, kind) => h('div', { class: `kpi ${kind || ''}` }, h('div', { class: 'kpi-v' }, Q.num(value)), h('div', { class: 'kpi-l' }, label), sub ? h('div', { class: 'kpi-s' }, sub) : null);
    Q.mount(root,
      h('div', { class: 'page-head' }, h('h2', null, 'نظرة عامة'), h('button', { class: 'btn ghost sm', onclick: () => V.dashboard(root).catch((e) => Q.toast(Q.errText(e), 'err')) }, '↻ تحديث')),
      h('div', { class: 'kpis' },
        kpi('المستخدمون', s.users, `+${Q.num(s.users_7d)} هذا الأسبوع · +${Q.num(s.users_30d)} هذا الشهر`),
        kpi('نشطون خلال 7 أيام', s.active_7d, `${Q.num(s.active_30d)} خلال 30 يوماً`),
        kpi('المساكن', s.housings, `+${Q.num(s.housings_30d)} هذا الشهر`),
        kpi('الأعضاء النشطون في المساكن', s.members_active),
        kpi('المصاريف المسجّلة', s.expenses, `+${Q.num(s.expenses_30d)} خلال 30 يوماً`),
        kpi('الدفعات المؤكدة', s.payments_confirmed, `${Q.num(s.payments_waiting)} بانتظار التأكيد`),
        kpi('إعلانات المكافأة اليوم', s.ad_rewards_today, `${Q.num(s.ad_rewards_7d)} خلال 7 أيام · ${Q.num(s.ad_rewards_total)} إجمالاً`),
        kpi('أجهزة مسجّلة للإشعارات', s.devices),
        kpi('مجموع رصيد السجلات', s.records_total, `${Q.num(s.housings_low_records)} سكن رصيده أقل من 10`, s.housings_low_records > 0 ? 'warn' : '')),
      h('div', { class: 'charts' },
        Q.barChart('مستخدمون جدد', s.signups_by_day, 'مستخدم'),
        Q.barChart('مصاريف جديدة', s.expenses_by_day, 'مصروف'),
        Q.barChart('إعلانات المكافأة المكتملة', s.rewards_by_day, 'إعلان')),
      h('section', { class: 'card' }, h('h3', null, 'العملات المستخدمة في المساكن'),
        s.currencies.length
          ? h('div', { class: 'chips' }, s.currencies.map((c) => h('span', { class: 'chip' }, h('b', null, c.currency), ` · ${Q.num(c.n)} سكن`)))
          : Q.empty('لا توجد مساكن بعد.')));
  };

  // ---------------- المستخدمون ----------------
  V.users = async (root) => {
    const st = { q: '', off: 0, lim: 25 };
    const list = h('div');
    const search = h('input', { type: 'search', placeholder: 'ابحث بالاسم أو البريد أو الجوال…', 'aria-label': 'بحث', oninput: Q.debounce((e) => { st.q = e.target.value; st.off = 0; load(); }, 300) });
    Q.mount(root, h('div', { class: 'page-head' }, h('h2', null, 'المستخدمون')), h('div', { class: 'toolbar' }, search), list);
    async function load() {
      Q.mount(list, Q.loading());
      try {
        const r = await Q.rpc('admin_users', { p_search: st.q.trim() || null, p_limit: st.lim, p_offset: st.off });
        Q.mount(list,
          r.rows.length ? Q.table([
            { h: 'الاسم', c: (u) => h('b', null, u.name) },
            { h: 'البريد', c: (u) => Q.ltr(u.email) },
            { h: 'الجوال', c: (u) => Q.ltr(u.phone) },
            { h: 'المساكن', c: (u) => Q.num(u.housings), cls: 'num' },
            { h: 'الأجهزة', c: (u) => Q.num(u.devices), cls: 'num' },
            { h: 'التسجيل', c: (u) => Q.fmtDay(u.created_at) },
            { h: 'آخر دخول', c: (u) => Q.ago(u.last_sign_in_at) },
          ], r.rows, { onRow: (u) => V.userModal(u.id) }) : Q.empty('لا توجد نتائج.'),
          r.total > st.lim ? Q.pager(r.total, st.off, st.lim, (o) => { st.off = o; load(); }) : null);
      } catch (e) { Q.mount(list, Q.empty(Q.errText(e))); }
    }
    await load();
  };

  const ROLE = { manager: 'مدير', member: 'عضو' };
  const MSTATUS = { active: 'نشط', left: 'غادر', pending: 'بانتظار', removed: 'أُزيل', invited: 'مدعو' };
  const ESTATUS = { draft: 'مسودة', pending_approval: 'بانتظار الموافقة', posted: 'مسجّل', rejected: 'مرفوض', voided: 'ملغى' };
  const LEDGER = { initial: 'رصيد ابتدائي', expense: 'مصروف جديد', ad_reward: 'مكافأة إعلان', daily_grace: 'سجلات يومية مجانية', admin: 'من المالك' };

  V.userModal = async (id) => {
    const body = h('div', null, Q.loading());
    const m = Q.modal('تفاصيل المستخدم', body, { wide: true });
    try {
      const d = await Q.rpc('admin_user_detail', { p_user: id });
      const p = d.profile;
      const kv = (k, v) => h('div', { class: 'kv' }, h('span', null, k), h('b', null, v));
      const addAdmin = h('button', { class: 'btn sm', onclick: (e) => Q.busy(e.target, async () => {
        if (!(await Q.confirm(`تعيين «${p.name}» مديراً؟ سيستطيع دخول هذه اللوحة وتغيير كل الإعدادات.`, { okText: 'تعيين مديراً' }))) return;
        await Q.rpc('admin_add_admin', { p_email: p.email }); Q.toast('تم التعيين'); m.close(); V.userModal(id);
      }) }, 'تعيينه مديراً');
      Q.mount(body,
        h('div', { class: 'row wrap gap' }, h('h3', null, p.name), p.is_admin ? Q.badge('مدير اللوحة', 'ok') : null, p.push_enabled ? null : Q.badge('الإشعارات متوقفة', 'warn')),
        h('div', { class: 'kvs' },
          kv('البريد', Q.ltr(p.email)), kv('الجوال', Q.ltr(p.phone)), kv('اللغة', p.lang),
          kv('تاريخ التسجيل', Q.fmtDate(p.created_at)), kv('آخر دخول', Q.fmtDate(p.last_sign_in_at)),
          kv('الأجهزة المسجّلة', Q.num(d.devices)), kv('مصاريف أنشأها', Q.num(d.expenses_created)), kv('دفعات سجّلها', Q.num(d.payments_made))),
        h('div', { class: 'row gap' },
          h('button', { class: 'btn sm ghost', onclick: () => Q.copy(p.id) }, 'نسخ المعرّف'),
          p.is_admin ? null : addAdmin),
        h('h4', null, 'مساكنه'),
        d.housings.length ? Q.table([
          { h: 'السكن', c: (x) => h('b', null, x.name) },
          { h: 'الدور', c: (x) => ROLE[x.role] || x.role },
          { h: 'الحالة', c: (x) => Q.badge(MSTATUS[x.status] || x.status, x.status === 'active' ? 'ok' : '') },
          { h: 'انضم', c: (x) => Q.fmtDay(x.joined_at) },
          { h: '', c: (x) => h('button', { class: 'btn sm ghost', onclick: () => V.housingModal(x.housing_id) }, 'فتح السكن') },
        ], d.housings) : Q.empty('ليس عضواً في أي سكن.'));
    } catch (e) { Q.mount(body, Q.empty(Q.errText(e))); }
  };

  // ---------------- المساكن ----------------
  V.housings = async (root) => {
    const st = { q: '', off: 0, lim: 25 };
    const list = h('div');
    const search = h('input', { type: 'search', placeholder: 'ابحث باسم السكن…', 'aria-label': 'بحث', oninput: Q.debounce((e) => { st.q = e.target.value; st.off = 0; load(); }, 300) });
    Q.mount(root, h('div', { class: 'page-head' }, h('h2', null, 'المساكن')), h('div', { class: 'toolbar' }, search), list);
    async function load() {
      Q.mount(list, Q.loading());
      try {
        const r = await Q.rpc('admin_housings', { p_search: st.q.trim() || null, p_limit: st.lim, p_offset: st.off });
        Q.mount(list,
          r.rows.length ? Q.table([
            { h: 'السكن', c: (x) => h('b', null, x.name) },
            { h: 'المدراء', c: (x) => x.managers || '—' },
            { h: 'الأعضاء', c: (x) => Q.num(x.members), cls: 'num' },
            { h: 'المصاريف', c: (x) => Q.num(x.expenses), cls: 'num' },
            { h: 'العملة', c: (x) => x.currency },
            { h: 'السجلات', c: (x) => Q.badge(Q.num(x.records_balance), x.records_balance < 10 ? 'warn' : ''), cls: 'num' },
            { h: 'أُنشئ', c: (x) => Q.fmtDay(x.created_at) },
          ], r.rows, { onRow: (x) => V.housingModal(x.id) }) : Q.empty('لا توجد نتائج.'),
          r.total > st.lim ? Q.pager(r.total, st.off, st.lim, (o) => { st.off = o; load(); }) : null);
      } catch (e) { Q.mount(list, Q.empty(Q.errText(e))); }
    }
    await load();
  };

  V.housingModal = async (id) => {
    const body = h('div', null, Q.loading());
    const m = Q.modal('تفاصيل السكن', body, { wide: true });
    try {
      const d = await Q.rpc('admin_housing_detail', { p_housing: id });
      const hs = d.housing;
      const kv = (k, v) => h('div', { class: 'kv' }, h('span', null, k), h('b', null, v));
      const amount = h('input', { type: 'number', step: '1', min: '-100000', max: '100000', placeholder: 'مثال: 50 أو -20', 'aria-label': 'عدد السجلات', dir: 'ltr' });
      const gift = h('button', { class: 'btn primary', onclick: (e) => Q.busy(e.target, async () => {
        const n = Number(amount.value);
        if (!Number.isInteger(n) || n === 0) throw new Error('BAD_AMOUNT');
        if (!(await Q.confirm(`${n > 0 ? 'إضافة' : 'خصم'} ${Q.num(Math.abs(n))} سجل ${n > 0 ? 'إلى' : 'من'} «${hs.name}»؟`, { okText: 'نفّذ', danger: n < 0 }))) return;
        const nb = await Q.rpc('admin_add_records', { p_housing: id, p_delta: n });
        Q.toast(`تم. الرصيد الآن ${Q.num(nb)} سجل`); m.close(); V.housingModal(id);
      }) }, 'تنفيذ');
      Q.mount(body,
        h('h3', null, hs.name),
        h('div', { class: 'kvs' },
          kv('العملة', hs.currency), kv('رصيد السجلات', Q.num(hs.records_balance)), kv('أنشأه', hs.created_by_name || '—'),
          kv('تاريخ الإنشاء', Q.fmtDate(hs.created_at)), kv('إعلانات المكافأة', Q.num(d.ad_rewards)), kv('تذكير الديون (أيام)', Q.num(hs.reminder_days)),
          kv('طلبات الأعضاء', hs.allow_member_requests ? 'مسموحة' : 'غير مسموحة')),
        h('section', { class: 'card inner' }, h('h4', null, 'هدية سجلات (أو خصم)'),
          h('p', { class: 'muted' }, 'اكتب رقماً موجباً للإضافة أو سالباً للخصم. تُسجَّل العملية في دفتر السجلات باسم «من المالك».'),
          h('div', { class: 'row gap' }, amount, gift)),
        h('h4', null, `الأعضاء (${d.members.length})`),
        Q.table([
          { h: 'الاسم', c: (x) => h('b', null, x.name || '—') },
          { h: 'الجوال', c: (x) => Q.ltr(x.phone) },
          { h: 'الدور', c: (x) => ROLE[x.role] || x.role },
          { h: 'الحالة', c: (x) => Q.badge(MSTATUS[x.status] || x.status, x.status === 'active' ? 'ok' : '') },
          { h: 'انضم', c: (x) => Q.fmtDay(x.joined_at) },
          { h: '', c: (x) => h('button', { class: 'btn sm ghost', onclick: () => V.userModal(x.user_id) }, 'المستخدم') },
        ], d.members),
        h('h4', null, 'آخر المصاريف'),
        d.expenses.length ? Q.table([
          { h: 'المصروف', c: (x) => x.title || '—' },
          { h: 'المبلغ', c: (x) => Q.money(x.total_minor, hs.currency), cls: 'num' },
          { h: 'الحالة', c: (x) => Q.badge(ESTATUS[x.status] || x.status, x.status === 'posted' ? 'ok' : '') },
          { h: 'التاريخ', c: (x) => Q.fmtDate(x.created_at) },
        ], d.expenses) : Q.empty('لا توجد مصاريف.'),
        h('h4', null, 'دفتر السجلات'),
        d.ledger.length ? Q.table([
          { h: 'السبب', c: (x) => LEDGER[x.reason] || x.reason },
          { h: 'التغيّر', c: (x) => h('span', { class: x.delta >= 0 ? 'pos' : 'neg' }, `${x.delta > 0 ? '+' : ''}${x.delta}`), cls: 'num' },
          { h: 'التاريخ', c: (x) => Q.fmtDate(x.created_at) },
        ], d.ledger) : Q.empty('لا توجد حركات.'),
        h('h4', null, 'آخر النشاط'),
        d.activity.length ? Q.table([
          { h: 'الحدث', c: (x) => Q.ltr(x.action) },
          { h: 'بواسطة', c: (x) => x.actor || '—' },
          { h: 'التاريخ', c: (x) => Q.fmtDate(x.created_at) },
        ], d.activity) : Q.empty('لا يوجد نشاط.'));
    } catch (e) { Q.mount(body, Q.empty(Q.errText(e))); }
  };
})();
