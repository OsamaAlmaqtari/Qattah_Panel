// الأقسام: الإعلانات والإعدادات، اللغات والترجمات، الأنواع وطرق التسليم، المدراء
(() => {
  'use strict';
  const { h } = Q;
  const V = (Q.views = Q.views || {});

  // ======================= الإعلانات والإعدادات =======================
  const AD_RE = /^ca-app-pub-\d{16}\/\d{10}$/;
  const GROUPS = [
    { title: 'الإعلانات', note: 'التغيير يصل للمستخدمين عند فتح التطبيق من جديد. لا تنقر أبداً على إعلاناتك الحقيقية (خطر إيقاف حساب AdMob).', fields: [
      { key: 'ads_enabled', type: 'bool', label: 'تفعيل الإعلانات', help: 'إيقافه يخفي البانر وإعلان المكافأة عند الجميع.' },
      { key: 'ad_unit_banner_android', type: 'adunit', label: 'وحدة البانر (أندرويد)', help: 'تبدأ بـ ca-app-pub- وفيها شرطة مائلة /' },
      { key: 'ad_unit_rewarded_android', type: 'adunit', label: 'وحدة إعلان المكافأة (أندرويد)', help: 'لا تضع الحقيقية قبل أن تعمل وحدة البانر وتُراجَع من AdMob.' },
    ] },
    { title: 'السجلات والمكافآت', note: 'السجلات حدّ لعدد المصاريف في كل سكن. أوقفها الآن إلى أن تعمل الإعلانات: عندها تبقى إضافة المصاريف مفتوحة بلا حد وتختفي السجلات من التطبيق.', fields: [
      { key: 'records_enabled', type: 'bool', label: 'تفعيل نظام السجلات', help: 'مُوقف = إضافة المصاريف مفتوحة بلا حد ولا خصم، ولا يظهر رصيد السجلات ولا إعلان المكافأة. يصل التغيير خلال دقيقة تقريباً من فتح شاشة السكن.' },
      { key: 'initial_records', type: 'int', label: 'سجلات السكن الجديد', help: 'عدد السجلات التي يبدأ بها كل سكن جديد.' },
      { key: 'ad_reward_records', type: 'int', label: 'سجلات كل إعلان مكافأة', help: 'تُضاف للسكن عند إكمال العضو لإعلان المكافأة.' },
      { key: 'ad_daily_limit', type: 'int', label: 'حد إعلانات المكافأة اليومي لكل سكن' },
      { key: 'grace_records', type: 'int', label: 'سجلات مجانية يومياً بعد بلوغ الحد', help: 'تُمنح مرة واحدة يومياً لمن استنفد إعلاناته.' },
    ] },
    { title: 'تذكير الديون', fields: [
      { key: 'reminder_days_default', type: 'int', label: 'أيام التذكير قبل الاستحقاق (للمساكن الجديدة)', help: 'الصفر يوقف التذكير التلقائي في السكن.' },
      { key: 'reminder_cooldown_hours', type: 'int', label: 'أقل مدة بين تذكيرين يدويين لنفس الدين (بالساعات)', help: 'زر «ذكّره» في المستحقات. الصفر = بلا حد.' },
      { key: 'reminder_overdue_every_days', type: 'int', label: 'التذكير التلقائي بعد التأخر: كل كم يوم', help: 'الأدنى يوم واحد.' },
      { key: 'reminder_overdue_max', type: 'int', label: 'أقصى عدد تذكيرات تلقائية للدين الواحد بعد التأخر' },
    ] },
    { title: 'عام', fields: [
      { key: 'sms_verification_enabled', type: 'bool', label: 'التحقق من الجوال برسالة SMS', help: 'اتركه متوقفاً ما دمت لا تملك مزوّد رسائل.' },
      { key: 'app_share_url', type: 'url', label: 'رابط مشاركة التطبيق', help: 'رابط التطبيق في Google Play (يظهر في الدعوات).' },
      { key: 'privacy_url', type: 'url', label: 'رابط سياسة الخصوصية' },
    ] },
    { title: 'Firebase (الإشعارات)', note: 'هذه قيم عامة وآمنة. ملف الحساب السري (service account) لا يوضع هنا أبداً — مكانه أسرار Edge Function فقط.', fields: [
      { key: 'firebase_api_key', type: 'text', label: 'apiKey' },
      { key: 'firebase_app_id', type: 'text', label: 'appId' },
      { key: 'firebase_sender_id', type: 'text', label: 'messagingSenderId' },
      { key: 'firebase_project_id', type: 'text', label: 'projectId' },
    ] },
  ];

  V.ads = async (root) => {
    const rows = await Q.q(Q.db.from('app_config').select('key,value').order('key'));
    const cfg = new Map(rows.map((r) => [r.key, r.value]));

    const groupCard = (g) => {
      const inputs = new Map();
      const status = h('span', { class: 'muted' });
      const adHint = (key) => h('span', { class: 'badge', id: `hint-${key}` });
      const refreshHint = (f, el) => {
        const hint = el.parentElement && el.parentElement.querySelector('.badge');
        if (!hint) return;
        const v = el.value.trim();
        hint.className = 'badge';
        if (!v) { hint.textContent = ''; return; }
        if (!AD_RE.test(v)) { hint.textContent = 'صيغة غير صحيحة'; hint.classList.add('bad'); return; }
        if (v.includes('3940256099942544')) { hint.textContent = 'تجريبي من Google (لا يُدرّ مالاً)'; hint.classList.add('warn'); }
        else { hint.textContent = 'وحدة حقيقية'; hint.classList.add('ok'); }
      };
      const fieldNodes = g.fields.map((f) => {
        const cur = cfg.get(f.key);
        let el;
        if (f.type === 'bool') el = h('input', { type: 'checkbox', checked: cur === true, role: 'switch' });
        else if (f.type === 'int') el = h('input', { type: 'number', min: '0', step: '1', value: cur == null ? '' : cur, dir: 'ltr' });
        else el = h('input', { type: 'text', value: cur == null ? '' : String(cur), dir: 'ltr', spellcheck: 'false', autocomplete: 'off' });
        inputs.set(f.key, { f, el });
        if (f.type === 'bool') return h('div', { class: 'field' }, Q.toggle(cur === true, (v) => { el.checked = v; }, f.label), f.help ? h('small', { class: 'help' }, f.help) : null, cfg.has(f.key) ? null : h('small', { class: 'help warn-t' }, 'غير موجود في القاعدة — سيُنشأ عند الحفظ.'));
        const wrap = Q.field(f.label, h('div', { class: 'in-hint' }, el, f.type === 'adunit' ? adHint(f.key) : null), f.help);
        if (f.type === 'adunit') { el.addEventListener('input', () => refreshHint(f, el)); queueMicrotask(() => refreshHint(f, el)); }
        if (!cfg.has(f.key)) wrap.appendChild(h('small', { class: 'help warn-t' }, 'غير موجود في القاعدة — سيُنشأ عند الحفظ.'));
        return wrap;
      });
      const save = h('button', { class: 'btn primary', onclick: (e) => Q.busy(e.target, async () => {
        const out = [];
        for (const { f, el } of inputs.values()) {
          let v, raw = el.type === 'checkbox' ? el.checked : el.value.trim();
          if (f.type === 'bool') v = !!raw;
          else if (f.type === 'int') {
            if (raw === '') throw new Error(`«${f.label}»: اكتب رقماً.`);
            v = Number(raw); if (!Number.isInteger(v) || v < 0 || v > 1e9) throw new Error(`«${f.label}»: يجب أن يكون عدداً صحيحاً موجباً.`);
          } else if (f.type === 'adunit') {
            if (!AD_RE.test(raw)) throw new Error(`«${f.label}»: الصيغة الصحيحة ca-app-pub-0000000000000000/0000000000`);
            v = raw;
          } else if (f.type === 'url') {
            if (raw && !/^https:\/\/\S+$/i.test(raw)) throw new Error(`«${f.label}»: يجب أن يبدأ بـ https://`);
            v = raw;
          } else v = raw;
          if (JSON.stringify(cfg.get(f.key)) !== JSON.stringify(v)) out.push({ key: f.key, value: v });
        }
        if (!out.length) { Q.toast('لا توجد تغييرات للحفظ'); return; }
        if (out.some((o) => o.key === 'ad_unit_rewarded_android' && !String(o.value).includes('3940256099942544')) &&
            !(await Q.confirm('ستضع وحدة إعلان مكافأة حقيقية. إن لم تُفعَّل في AdMob بعد فلن يظهر الإعلان ولن يحصل المستخدم على السجلات. متأكد؟', { okText: 'نعم، احفظ' }))) return;
        await Q.q(Q.db.from('app_config').upsert(out, { onConflict: 'key' }));
        out.forEach((o) => cfg.set(o.key, o.value));
        status.textContent = `تم حفظ ${out.length} تغيير ✓`; Q.toast('تم الحفظ');
      }) }, 'حفظ');
      return h('section', { class: 'card' }, h('h3', null, g.title), g.note ? h('p', { class: 'note' }, g.note) : null,
        h('div', { class: 'form-grid' }, fieldNodes), h('div', { class: 'row gap' }, save, status));
    };

    // محرر المفاتيح الخام
    const known = new Set(GROUPS.flatMap((g) => g.fields.map((f) => f.key)));
    const rawBox = h('div');
    const renderRaw = () => {
      const entries = [...cfg.entries()].sort((a, b) => a[0].localeCompare(b[0]));
      const newKey = h('input', { type: 'text', placeholder: 'اسم المفتاح', dir: 'ltr' });
      const newVal = h('input', { type: 'text', placeholder: 'القيمة بصيغة JSON، مثال: 5 أو true أو "نص"', dir: 'ltr' });
      Q.mount(rawBox,
        h('p', { class: 'note' }, 'للخبراء: كل صفوف جدول app_config. القيمة يجب أن تكون JSON صحيحاً (النص بين علامتي اقتباس). حذف مفتاح يستعمله التطبيق قد يعطّل ميزة.'),
        Q.table([
          { h: 'المفتاح', c: ([k]) => h('span', null, Q.ltr(k), known.has(k) ? null : Q.badge('إضافي')) },
          { h: 'القيمة (JSON)', c: ([k, v]) => { const i = h('input', { type: 'text', value: JSON.stringify(v), dir: 'ltr', 'data-k': k, 'aria-label': k }); return i; } },
          { h: '', c: ([k]) => h('div', { class: 'row gap nowrap' },
            h('button', { class: 'btn sm', onclick: (e) => Q.busy(e.target, async () => {
              const inp = rawBox.querySelector(`input[data-k="${CSS.escape(k)}"]`); let v;
              try { v = JSON.parse(inp.value); } catch (_) { throw new Error('القيمة ليست JSON صحيحاً.'); }
              await Q.q(Q.db.from('app_config').upsert({ key: k, value: v }, { onConflict: 'key' })); cfg.set(k, v); Q.toast('تم الحفظ');
            }) }, 'حفظ'),
            h('button', { class: 'btn sm danger', onclick: (e) => Q.busy(e.target, async () => {
              if (!(await Q.confirm(`حذف المفتاح «${k}» نهائياً؟`, { danger: true, okText: 'احذف' }))) return;
              await Q.q(Q.db.from('app_config').delete().eq('key', k)); cfg.delete(k); renderRaw(); Q.toast('تم الحذف');
            }) }, 'حذف')) },
        ], entries),
        h('div', { class: 'row gap wrap add-row' }, newKey, newVal, h('button', { class: 'btn primary', onclick: (e) => Q.busy(e.target, async () => {
          const k = newKey.value.trim(); if (!/^[a-z0-9_.-]{2,60}$/i.test(k)) throw new Error('اسم المفتاح: حروف إنجليزية وأرقام و _ فقط.');
          let v; try { v = JSON.parse(newVal.value); } catch (_) { throw new Error('القيمة ليست JSON صحيحاً.'); }
          await Q.q(Q.db.from('app_config').upsert({ key: k, value: v }, { onConflict: 'key' })); cfg.set(k, v); renderRaw(); Q.toast('تمت الإضافة');
        }) }, 'إضافة مفتاح')));
    };
    renderRaw();
    Q.mount(root, h('div', { class: 'page-head' }, h('h2', null, 'الإعلانات والإعدادات')),
      h('div', { class: 'stack' }, GROUPS.map(groupCard),
        h('details', { class: 'card' }, h('summary', null, 'كل الإعدادات الخام (متقدم)'), rawBox)));
  };

  // ======================= اللغات والترجمات =======================
  async function fetchAllTr(code) {
    const out = [];
    for (let from = 0; ; from += 1000) {
      const data = await Q.q(Q.db.from('translations').select('key,value').eq('lang_code', code).order('key').range(from, from + 999));
      out.push(...data);
      if (data.length < 1000) break;
    }
    return out;
  }
  async function upsertTr(code, pairs) {
    for (let i = 0; i < pairs.length; i += 200) {
      const chunk = pairs.slice(i, i + 200).map(([key, value]) => ({ lang_code: code, key, value }));
      await Q.q(Q.db.from('translations').upsert(chunk, { onConflict: 'lang_code,key' }));
    }
  }

  V.i18n = async (root) => {
    const st = { langs: [], target: null, ref: null, tgt: new Map(), refm: new Map(), edits: new Map(), q: '', missingOnly: false, editedOnly: false, page: 0, per: 40 };
    const langBox = h('div'), edBox = h('div');
    Q.mount(root, h('div', { class: 'page-head' }, h('h2', null, 'اللغات والترجمات')), h('div', { class: 'stack' }, langBox, edBox));

    async function loadLangs() {
      st.langs = await Q.q(Q.db.from('languages').select('*').order('code'));
      const counts = await Promise.all(st.langs.map((l) => Q.db.from('translations').select('key', { count: 'exact', head: true }).eq('lang_code', l.code)));
      st.langs.forEach((l, i) => { l.count = counts[i].count || 0; });
      if (!st.ref) st.ref = (st.langs.find((l) => l.is_default) || st.langs[0] || {}).code;
      if (!st.target || !st.langs.find((l) => l.code === st.target)) st.target = (st.langs.find((l) => l.code !== st.ref) || st.langs[0] || {}).code;
      renderLangs();
    }

    function renderLangs() {
      const maxCount = Math.max(0, ...st.langs.map((l) => l.count));
      const addCode = h('input', { type: 'text', placeholder: 'fr', maxlength: '8', dir: 'ltr', 'aria-label': 'رمز اللغة' });
      const addName = h('input', { type: 'text', placeholder: 'Français', 'aria-label': 'اسم اللغة بلغتها' });
      const addDir = h('select', { 'aria-label': 'الاتجاه' }, h('option', { value: 'ltr' }, 'من اليسار لليمين'), h('option', { value: 'rtl' }, 'من اليمين لليسار'));
      const addFrom = h('select', { 'aria-label': 'نسخ من' }, st.langs.map((l) => h('option', { value: l.code, selected: l.code === st.ref }, `${l.name_native} (${l.code})`)));
      Q.mount(langBox, h('section', { class: 'card' }, h('h3', null, 'اللغات'),
        Q.table([
          { h: 'الرمز', c: (l) => Q.ltr(l.code) },
          { h: 'الاسم', c: (l) => h('b', null, l.name_native) },
          { h: 'الاتجاه', c: (l) => (l.direction === 'rtl' ? 'يمين←يسار' : 'يسار←يمين') },
          { h: 'النصوص', c: (l) => h('span', null, Q.num(l.count), l.count < maxCount ? Q.badge(`ناقص ${Q.num(maxCount - l.count)}`, 'warn') : null), cls: 'num' },
          { h: 'ظاهرة للمستخدمين', c: (l) => Q.toggle(l.enabled, (v, el) => Q.busy(el, async () => {
            if (!v && l.is_default) { el.checked = true; throw new Error('لا يمكن إخفاء اللغة الافتراضية.'); }
            try { await Q.q(Q.db.from('languages').update({ enabled: v }).eq('code', l.code)); l.enabled = v; Q.toast('تم'); }
            catch (e) { el.checked = !v; throw e; }
          })) },
          { h: 'الافتراضية', c: (l) => (l.is_default ? Q.badge('افتراضية', 'ok') : h('button', { class: 'btn sm ghost', onclick: (e) => Q.busy(e.target, async () => {
            if (!(await Q.confirm(`جعل «${l.name_native}» اللغة الافتراضية للتطبيق؟`))) return;
            const old = st.langs.find((x) => x.is_default);
            if (old) await Q.q(Q.db.from('languages').update({ is_default: false }).eq('code', old.code));
            try { await Q.q(Q.db.from('languages').update({ is_default: true, enabled: true }).eq('code', l.code)); }
            catch (err) { if (old) await Q.db.from('languages').update({ is_default: true }).eq('code', old.code); throw err; }
            Q.toast('تم'); await loadLangs();
          }) }, 'اجعلها افتراضية')) },
          { h: '', c: (l) => h('div', { class: 'row gap nowrap' },
            h('button', { class: 'btn sm ghost', onclick: () => { st.target = l.code; st.page = 0; st.edits.clear(); loadEditor(); document.getElementById('ed-anchor').scrollIntoView({ behavior: 'smooth' }); } }, 'تحرير النصوص'),
            h('button', { class: 'btn sm ghost', onclick: () => editLang(l) }, 'اسم/اتجاه'),
            l.is_default ? null : h('button', { class: 'btn sm danger', onclick: (e) => Q.busy(e.target, async () => {
              if (!(await Q.confirm(`حذف اللغة «${l.name_native}» وكل ترجماتها (${Q.num(l.count)})؟ لا رجوع.`, { danger: true, okText: 'احذف' }))) return;
              await Q.q(Q.db.from('languages').delete().eq('code', l.code)); Q.toast('تم الحذف'); if (st.target === l.code) st.target = null; await loadLangs(); loadEditor();
            }) }, 'حذف')) },
        ], st.langs),
        h('h4', null, 'إضافة لغة جديدة'),
        h('p', { class: 'note' }, 'تُنسخ كل نصوص اللغة المختارة كنقطة بداية، ثم تترجمها من محرر النصوص أدناه (أو صدّر الملف ثم استورده بعد ترجمته). الأرقام تبقى كما هي.'),
        h('div', { class: 'form-grid' }, Q.field('رمز اللغة', addCode, 'حرفان إنجليزيان صغيران مثل fr أو ur'), Q.field('اسمها بلغتها', addName), Q.field('الاتجاه', addDir), Q.field('نسخ النصوص من', addFrom)),
        h('button', { class: 'btn primary', onclick: (e) => Q.busy(e.target, async () => {
          const code = addCode.value.trim().toLowerCase(), name = addName.value.trim();
          if (!/^[a-z]{2,3}(-[a-z]{2,4})?$/.test(code)) throw new Error('رمز اللغة غير صحيح (مثل fr أو pt-br).');
          if (!name) throw new Error('اكتب اسم اللغة.');
          if (st.langs.some((l) => l.code === code)) throw new Error('هذه اللغة موجودة.');
          await Q.q(Q.db.from('languages').insert({ code, name_native: name, direction: addDir.value, enabled: false }));
          const src = await fetchAllTr(addFrom.value);
          await upsertTr(code, src.map((r) => [r.key, r.value]));
          Q.toast(`أُضيفت اللغة ونُسخ ${Q.num(src.length)} نصاً. هي مخفية عن المستخدمين حتى تفعّلها.`);
          st.target = code; st.page = 0; st.edits.clear(); await loadLangs(); loadEditor();
        }) }, 'إضافة اللغة')));
    }

    function editLang(l) {
      const name = h('input', { type: 'text', value: l.name_native });
      const dir = h('select', null, h('option', { value: 'ltr', selected: l.direction === 'ltr' }, 'من اليسار لليمين'), h('option', { value: 'rtl', selected: l.direction === 'rtl' }, 'من اليمين لليسار'));
      const m = Q.modal(`تعديل ${l.code}`, h('div', null, Q.field('الاسم بلغتها', name), Q.field('الاتجاه', dir),
        h('div', { class: 'row end' }, h('button', { class: 'btn primary', onclick: (e) => Q.busy(e.target, async () => {
          if (!name.value.trim()) throw new Error('الاسم فارغ.');
          await Q.q(Q.db.from('languages').update({ name_native: name.value.trim(), direction: dir.value }).eq('code', l.code)); m.close(); Q.toast('تم'); await loadLangs();
        }) }, 'حفظ'))));
    }

    async function loadEditor() {
      if (!st.target) { Q.mount(edBox, h('div', { id: 'ed-anchor' })); return; }
      Q.mount(edBox, h('div', { id: 'ed-anchor' }), Q.loading());
      try {
        const [t, r] = await Promise.all([fetchAllTr(st.target), st.ref && st.ref !== st.target ? fetchAllTr(st.ref) : Promise.resolve([])]);
        st.tgt = new Map(t.map((x) => [x.key, x.value])); st.refm = new Map(r.map((x) => [x.key, x.value]));
        renderEditor();
      } catch (e) { Q.mount(edBox, Q.empty(Q.errText(e))); }
    }

    function renderEditor() {
      const tl = st.langs.find((l) => l.code === st.target) || {};
      const keys = [...new Set([...st.tgt.keys(), ...st.refm.keys()])].sort();
      const missing = keys.filter((k) => !(st.tgt.get(k) || '').trim());
      const q = st.q.trim().toLowerCase();
      let view = keys.filter((k) => {
        if (st.missingOnly && !missing.includes(k)) return false;
        if (st.editedOnly && !st.edits.has(k)) return false;
        if (!q) return true;
        return k.toLowerCase().includes(q) || (st.tgt.get(k) || '').toLowerCase().includes(q) || (st.refm.get(k) || '').toLowerCase().includes(q);
      });
      const pages = Math.max(1, Math.ceil(view.length / st.per));
      st.page = Math.min(st.page, pages - 1);
      const slice = view.slice(st.page * st.per, st.page * st.per + st.per);

      const sel = (value, onchange, label) => h('select', { 'aria-label': label, onchange }, st.langs.map((l) => h('option', { value: l.code, selected: l.code === value }, `${l.name_native} (${l.code})`)));
      const dirty = h('span', { class: 'badge warn', hidden: st.edits.size === 0 }, `${st.edits.size} تعديل غير محفوظ`);
      const saveAll = h('button', { class: 'btn primary', disabled: st.edits.size === 0, onclick: (e) => Q.busy(e.target, async () => {
        const pairs = [...st.edits.entries()].filter(([, v]) => v.trim());
        const blanks = st.edits.size - pairs.length;
        if (!pairs.length) throw new Error('كل التعديلات فارغة — النص لا يمكن أن يكون فارغاً.');
        await upsertTr(st.target, pairs);
        pairs.forEach(([k, v]) => st.tgt.set(k, v));
        pairs.forEach(([k]) => st.edits.delete(k));
        if (blanks) { Q.toast(`حُفظ ${pairs.length} وتُرك ${blanks} فارغ`, 'err'); } else Q.toast(`تم حفظ ${pairs.length} نصاً. سيحمّلها التطبيق تلقائياً.`);
        renderEditor(); loadLangs();
      }) }, 'حفظ التعديلات');

      const rowsEl = slice.map((k) => {
        const cur = st.edits.has(k) ? st.edits.get(k) : (st.tgt.get(k) || '');
        const orig = st.tgt.get(k) || '';
        const ta = h('textarea', { rows: String(Math.min(5, Math.max(1, Math.ceil(cur.length / 46)))), dir: tl.direction || 'auto', 'aria-label': k, class: st.edits.has(k) ? 'dirty' : '' }, cur);
        ta.addEventListener('input', () => {
          if (ta.value === orig) st.edits.delete(k); else st.edits.set(k, ta.value);
          ta.classList.toggle('dirty', st.edits.has(k));
          dirty.hidden = st.edits.size === 0; dirty.textContent = `${st.edits.size} تعديل غير محفوظ`; saveAll.disabled = st.edits.size === 0;
        });
        return h('tr', { class: !orig.trim() ? 'miss' : '' },
          h('td', { class: 'key' }, Q.ltr(k), !orig.trim() ? Q.badge('ناقص', 'warn') : null),
          h('td', { class: 'refcol' }, st.refm.get(k) || '—'),
          h('td', null, ta));
      });

      const search = h('input', { type: 'search', value: st.q, placeholder: 'بحث في المفاتيح والنصوص…', 'aria-label': 'بحث', oninput: Q.debounce((e) => { st.q = e.target.value; st.page = 0; renderEditor(); const s = edBox.querySelector('input[type=search]'); if (s) { s.focus(); s.setSelectionRange(s.value.length, s.value.length); } }, 350) });
      Q.mount(edBox, h('div', { id: 'ed-anchor' }), h('section', { class: 'card' },
        h('h3', null, 'محرر النصوص'),
        h('div', { class: 'row gap wrap' },
          Q.field('اللغة التي تحرّرها', sel(st.target, async (e) => { if (st.edits.size && !(await Q.confirm('لديك تعديلات غير محفوظة ستضيع. تابع؟'))) { renderEditor(); return; } st.target = e.target.value; st.edits.clear(); st.page = 0; loadEditor(); }, 'اللغة')),
          Q.field('اللغة المرجعية (للمقارنة)', sel(st.ref, (e) => { st.ref = e.target.value; loadEditor(); }, 'المرجع'))),
        h('div', { class: 'row gap wrap toolbar' }, search,
          Q.toggle(st.missingOnly, (v) => { st.missingOnly = v; st.page = 0; renderEditor(); }, `الناقص فقط (${Q.num(missing.length)})`),
          Q.toggle(st.editedOnly, (v) => { st.editedOnly = v; st.page = 0; renderEditor(); }, 'المعدَّل فقط')),
        h('div', { class: 'row gap wrap' },
          h('button', { class: 'btn ghost sm', disabled: !missing.length || !st.refm.size, onclick: (e) => Q.busy(e.target, async () => {
            const fill = missing.filter((k) => (st.refm.get(k) || '').trim()).map((k) => [k, st.refm.get(k)]);
            if (!(await Q.confirm(`إضافة ${Q.num(fill.length)} نصاً ناقصاً منسوخاً من المرجع (لتترجمه بعد ذلك)؟`))) return;
            await upsertTr(st.target, fill); Q.toast('تمت الإضافة'); await loadEditor(); loadLangs();
          }) }, 'ملء الناقص من المرجع'),
          h('button', { class: 'btn ghost sm', onclick: () => Q.download(`translations-${st.target}.json`, JSON.stringify(Object.fromEntries([...st.tgt.entries()].sort()), null, 2)) }, 'تصدير JSON'),
          h('label', { class: 'btn ghost sm' }, 'استيراد JSON', h('input', { type: 'file', accept: 'application/json,.json', hidden: true, onchange: (e) => Q.busy(null, async () => {
            const f = e.target.files[0]; e.target.value = ''; if (!f) return;
            let obj; try { obj = JSON.parse(await f.text()); } catch (_) { throw new Error('الملف ليس JSON صحيحاً.'); }
            if (!obj || typeof obj !== 'object' || Array.isArray(obj)) throw new Error('يجب أن يكون الملف كائناً: {"المفتاح": "النص"}');
            const pairs = Object.entries(obj).filter(([k, v]) => typeof v === 'string' && v.trim() && k.length < 200);
            if (!pairs.length) throw new Error('لا توجد نصوص صالحة في الملف.');
            if (!(await Q.confirm(`استيراد ${Q.num(pairs.length)} نصاً إلى «${tl.name_native}»؟ ستحلّ محل الموجود بنفس المفتاح.`))) return;
            await upsertTr(st.target, pairs); Q.toast('تم الاستيراد'); st.edits.clear(); await loadEditor(); loadLangs();
          }) })),
          dirty, saveAll),
        h('div', { class: 'table-wrap' }, h('table', { class: 'tbl tr-tbl' },
          h('thead', null, h('tr', null, h('th', null, 'المفتاح'), h('th', null, 'المرجع'), h('th', null, `ترجمة ${tl.name_native || ''}`))),
          h('tbody', null, rowsEl.length ? rowsEl : h('tr', null, h('td', { colspan: '3' }, Q.empty('لا توجد نتائج'))))),
        ),
        view.length > st.per ? Q.pager(view.length, st.page * st.per, st.per, (o) => { st.page = o / st.per; renderEditor(); document.getElementById('ed-anchor').scrollIntoView(); }) : null));
    }

    await loadLangs();
    await loadEditor();
  };

  // ======================= الأنواع الافتراضية وطرق التسليم =======================
    const APPR = { auto: 'تلقائي', manager: 'يحتاج موافقة المدير' };
  const REFR = { none: 'بدون رقم مرجعي', optional: 'رقم مرجعي اختياري', required: 'رقم مرجعي إلزامي' };

  V.defaults = async (root) => {  // التصنيفات الافتراضية وطرق التسليم
    const langs = await Q.q(Q.db.from('languages').select('code,name_native').eq('enabled', true).order('code'));
    const box = h('div', { class: 'stack' });
    Q.mount(root, h('div', { class: 'page-head' }, h('h2', null, 'التصنيفات الافتراضية وطرق التسليم')),
      h('p', { class: 'note' }, 'هذه القوائم تظهر لكل المساكن. التصنيف مجرد تصنيف للمصروف (إيجار، كهرباء...)؛ والتكرار يحدده المستخدم عند إضافة المصروف نفسه. المدير داخل كل سكن يستطيع إضافة تصنيفاته الخاصة وإخفاء ما لا يريده. تعطيل عنصر أفضل من حذفه إن كان مستخدماً.'), box);

    const nameInputs = (names) => langs.map((l) => ({ code: l.code, el: h('input', { type: 'text', value: (names && names[l.code]) || '', dir: 'auto', 'aria-label': l.name_native }), lbl: `الاسم (${l.name_native})` }));
    const collectNames = (old, inputs) => {
      const out = { ...(old || {}) };
      inputs.forEach(({ code, el }) => { const v = el.value.trim(); if (v) out[code] = v; else delete out[code]; });
      if (!Object.keys(out).length) throw new Error('اكتب الاسم بلغة واحدة على الأقل.');
      return out;
    };
    const nm = (names) => (names && (names.ar || names.en || Object.values(names)[0])) || '—';

    async function load() {
      Q.mount(box, Q.loading());
      try {
        const [types, methods] = await Promise.all([
          Q.q(Q.db.from('expense_types').select('*').is('housing_id', null).order('sort_order').order('id')),
          Q.q(Q.db.from('delivery_methods').select('*').is('housing_id', null).order('sort_order').order('id')),
        ]);
        Q.mount(box,
          h('section', { class: 'card' }, h('div', { class: 'row between' }, h('h3', null, 'تصنيفات المصاريف'), h('button', { class: 'btn primary sm', onclick: () => typeModal(null, types) }, '+ تصنيف جديد')),
            types.length ? Q.table([
              { h: 'الترتيب', c: (t) => Q.num(t.sort_order), cls: 'num' },
              { h: 'الاسم', c: (t) => h('b', null, nm(t.names)) },
              { h: 'الموافقة (للدوري التلقائي)', c: (t) => APPR[t.approval] },
              { h: 'فعّال', c: (t) => Q.toggle(t.active, (v, el) => Q.busy(el, async () => { try { await Q.q(Q.db.from('expense_types').update({ active: v }).eq('id', t.id)); t.active = v; } catch (e) { el.checked = !v; throw e; } })) },
              { h: '', c: (t) => h('div', { class: 'row gap nowrap' }, h('button', { class: 'btn sm ghost', onclick: () => typeModal(t, types) }, 'تعديل'), h('button', { class: 'btn sm danger', onclick: (e) => del('expense_types', t, e.target) }, 'حذف')) },
            ], types) : Q.empty('لا توجد تصنيفات افتراضية.')),
          h('section', { class: 'card' }, h('div', { class: 'row between' }, h('h3', null, 'طرق التسليم'), h('button', { class: 'btn primary sm', onclick: () => methodModal(null, methods) }, '+ طريقة جديدة')),
            methods.length ? Q.table([
              { h: 'الترتيب', c: (t) => Q.num(t.sort_order), cls: 'num' },
              { h: 'الاسم', c: (t) => h('span', null, h('b', null, nm(t.names)), t.is_other ? Q.badge('خيار «أخرى» ثابت') : null) },
              { h: 'الرقم المرجعي', c: (t) => REFR[t.reference_rule] },
              { h: 'فعّالة', c: (t) => (t.is_other ? Q.badge('دائماً', 'ok') : Q.toggle(t.active, (v, el) => Q.busy(el, async () => { try { await Q.q(Q.db.from('delivery_methods').update({ active: v }).eq('id', t.id)); t.active = v; } catch (e) { el.checked = !v; throw e; } }))) },
              { h: '', c: (t) => h('div', { class: 'row gap nowrap' }, h('button', { class: 'btn sm ghost', onclick: () => methodModal(t, methods) }, 'تعديل'), t.is_other ? null : h('button', { class: 'btn sm danger', onclick: (e) => del('delivery_methods', t, e.target) }, 'حذف')) },
            ], methods) : Q.empty('لا توجد طرق.')));
      } catch (e) { Q.mount(box, Q.empty(Q.errText(e))); }
    }
    const del = (table, row, btn) => Q.busy(btn, async () => {
      if (!(await Q.confirm(`حذف «${nm(row.names)}»؟ إن كان مستخدماً في مصاريف سابقة سيرفض النظام الحذف، وحينها عطّله.`, { danger: true, okText: 'احذف' }))) return;
      await Q.q(Q.db.from(table).delete().eq('id', row.id)); Q.toast('تم الحذف'); load();
    });

    function typeModal(t, all) {
      const names = nameInputs(t && t.names);
      const fixed = h('input', { type: 'number', min: '1', step: '1', value: t && t.fixed_amount_minor != null ? t.fixed_amount_minor : '', dir: 'ltr' });
      const appr = h('select', null, Object.entries(APPR).map(([k, v]) => h('option', { value: k, selected: (t ? t.approval : 'auto') === k }, v)));
      const sort = h('input', { type: 'number', step: '1', value: t ? t.sort_order : Math.max(0, ...all.map((x) => x.sort_order)) + 1, dir: 'ltr' });
      const active = h('input', { type: 'checkbox', checked: t ? t.active : true });
      const m = Q.modal(t ? 'تعديل تصنيف' : 'تصنيف جديد', h('div', null,
        h('div', { class: 'form-grid' }, names.map((n) => Q.field(n.lbl, n.el)),
          Q.field('الموافقة على المصاريف الدورية التلقائية', appr, 'ما يضيفه المدير بنفسه يُسجَّل فوراً دائماً.'),
          Q.field('الترتيب', sort, 'الأصغر يظهر أولاً'),
          Q.field('مبلغ مقترح (بالوحدة الصغرى)', fixed, 'اختياري. مثال 10000 = 100.00')),
        Q.toggle(active.checked, (v) => { active.checked = v; }, 'فعّال'),
        h('div', { class: 'row end' }, h('button', { class: 'btn primary', onclick: (e) => Q.busy(e.target, async () => {
          const row = { names: collectNames(t && t.names, names), approval: appr.value, sort_order: parseInt(sort.value || '0', 10), active: active.checked,
            fixed_amount_minor: fixed.value ? parseInt(fixed.value, 10) : null };
          if (row.fixed_amount_minor != null && row.fixed_amount_minor <= 0) throw new Error('المبلغ المقترح يجب أن يكون موجباً.');
          if (t) await Q.q(Q.db.from('expense_types').update(row).eq('id', t.id)); else await Q.q(Q.db.from('expense_types').insert({ ...row, recurrence: 'once', housing_id: null }));
          m.close(); Q.toast('تم الحفظ'); load();
        }) }, 'حفظ'))));
    }

    function methodModal(t, all) {
      const names = nameInputs(t && t.names);
      const rule = h('select', null, Object.entries(REFR).map(([k, v]) => h('option', { value: k, selected: (t ? t.reference_rule : 'optional') === k }, v)));
      const sort = h('input', { type: 'number', step: '1', value: t ? t.sort_order : Math.max(0, ...all.map((x) => x.sort_order)) + 1, dir: 'ltr' });
      const active = h('input', { type: 'checkbox', checked: t ? t.active : true });
      const m = Q.modal(t ? 'تعديل طريقة تسليم' : 'طريقة تسليم جديدة', h('div', null,
        h('div', { class: 'form-grid' }, names.map((n) => Q.field(n.lbl, n.el)), Q.field('الرقم المرجعي', rule), Q.field('الترتيب', sort)),
        t && t.is_other ? null : Q.toggle(active.checked, (v) => { active.checked = v; }, 'فعّالة'),
        h('div', { class: 'row end' }, h('button', { class: 'btn primary', onclick: (e) => Q.busy(e.target, async () => {
          const row = { names: collectNames(t && t.names, names), reference_rule: rule.value, sort_order: parseInt(sort.value || '0', 10) };
          if (!(t && t.is_other)) row.active = active.checked;
          if (t) await Q.q(Q.db.from('delivery_methods').update(row).eq('id', t.id)); else await Q.q(Q.db.from('delivery_methods').insert({ ...row, housing_id: null }));
          m.close(); Q.toast('تم الحفظ'); load();
        }) }, 'حفظ'))));
    }
    await load();
  };

  // ======================= المدراء =======================
  V.admins = async (root) => {
    const box = h('div');
    const email = h('input', { type: 'email', placeholder: 'بريد مستخدم مسجّل في التطبيق', dir: 'ltr', 'aria-label': 'البريد' });
    Q.mount(root, h('div', { class: 'page-head' }, h('h2', null, 'المدراء')),
      h('p', { class: 'note' }, 'المدير يرى كل المستخدمين والمساكن ويغيّر كل الإعدادات. أضف فقط من تثق به تماماً.'),
      h('section', { class: 'card' }, h('h3', null, 'إضافة مدير'), h('div', { class: 'row gap wrap' }, email, h('button', { class: 'btn primary', onclick: (e) => Q.busy(e.target, async () => {
        const v = email.value.trim(); if (!v) throw new Error('اكتب البريد.');
        if (!(await Q.confirm(`تعيين ${v} مديراً؟`, { okText: 'تعيين' }))) return;
        await Q.rpc('admin_add_admin', { p_email: v }); email.value = ''; Q.toast('تمت الإضافة'); load();
      }) }, 'إضافة'))), box);
    async function load() {
      try {
        const list = await Q.rpc('admin_list_admins');
        Q.mount(box, h('section', { class: 'card' }, h('h3', null, `المدراء الحاليون (${list.length})`), Q.table([
          { h: 'الاسم', c: (a) => h('span', null, h('b', null, a.name || '—'), a.me ? Q.badge('أنت', 'ok') : null) },
          { h: 'البريد', c: (a) => Q.ltr(a.email) }, { h: 'الجوال', c: (a) => Q.ltr(a.phone) },
          { h: '', c: (a) => (a.me ? null : h('button', { class: 'btn sm danger', onclick: (e) => Q.busy(e.target, async () => {
            if (!(await Q.confirm(`إزالة ${a.name || a.email} من المدراء؟`, { danger: true, okText: 'أزل' }))) return;
            await Q.rpc('admin_remove_admin', { p_user: a.user_id }); Q.toast('تمت الإزالة'); load();
          }) }, 'إزالة')) },
        ], list)));
      } catch (e) { Q.mount(box, Q.empty(Q.errText(e))); }
    }
    await load();
  };
})();
