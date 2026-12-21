// أدوات مشتركة: بناء العناصر، النوافذ، التنبيهات، التنسيق، الرسم البياني.
// ملاحظة أمان: كل النصوص القادمة من قاعدة البيانات (أسماء، ترجمات...) تدخل الصفحة عبر
// document.createTextNode فقط، ولا نستعمل innerHTML أبداً مع بيانات.
(() => {
  'use strict';
  const Q = (window.Q = {});
  Q.db = supabase.createClient(window.QATTAH.url, window.QATTAH.key, {
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false },
  });

  // ---------- DOM ----------
  function append(el, k) {
    if (k == null || k === false || k === true) return;
    if (Array.isArray(k)) return k.forEach((x) => append(el, x));
    el.appendChild(k instanceof Node ? k : document.createTextNode(String(k)));
  }
  Q.h = (tag, props, ...kids) => {
    const el = document.createElement(tag);
    let value;
    for (const [k, v] of Object.entries(props || {})) {
      if (v == null || v === false) continue;
      if (k === 'class') el.className = v;
      else if (k === 'value') value = v;
      else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2), v);
      else if (k === 'checked' || k === 'disabled' || k === 'selected' || k === 'readOnly') el[k] = true;
      else el.setAttribute(k, v === true ? '' : v);
    }
    kids.forEach((k) => append(el, k));
    if (value !== undefined) el.value = value;
    return el;
  };
  const h = Q.h;
  Q.clear = (el) => { while (el.firstChild) el.removeChild(el.firstChild); return el; };
  Q.mount = (root, ...kids) => { Q.clear(root); kids.forEach((k) => append(root, k)); };
  Q.debounce = (fn, ms) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; };

  // ---------- تنسيق ----------
  const DATE = new Intl.DateTimeFormat('ar-SA-u-ca-gregory-nu-latn', { timeZone: 'Asia/Riyadh', dateStyle: 'medium', timeStyle: 'short' });
  const DAY = new Intl.DateTimeFormat('ar-SA-u-ca-gregory-nu-latn', { timeZone: 'Asia/Riyadh', dateStyle: 'medium' });
  Q.fmtDate = (iso) => (iso ? DATE.format(new Date(iso)) : '—');
  Q.fmtDay = (iso) => (iso ? DAY.format(new Date(iso)) : '—');
  Q.num = (n) => (n == null ? '—' : Number(n).toLocaleString('en'));
  Q.money = (minor, cur) => {
    try {
      const f = new Intl.NumberFormat('en', { style: 'currency', currency: cur || 'SAR' });
      const d = f.resolvedOptions().maximumFractionDigits;
      return f.format(Number(minor) / 10 ** d);
    } catch (_) { return `${Number(minor) / 100} ${cur || ''}`; }
  };
  Q.ago = (iso) => {
    if (!iso) return 'لم يدخل بعد';
    const s = (Date.now() - new Date(iso).getTime()) / 1000;
    if (s < 3600) return 'قبل دقائق';
    if (s < 86400) return `قبل ${Math.floor(s / 3600)} ساعة`;
    return `قبل ${Math.floor(s / 86400)} يوماً`;
  };

  const ERR = {
    NOT_ADMIN: 'هذا الحساب ليس مديراً (ليس في جدول admins).',
    USER_NOT_FOUND: 'لا يوجد مستخدم مسجّل بهذا البريد.',
    NOT_FOUND: 'العنصر غير موجود.',
    BAD_AMOUNT: 'المقدار غير صالح: يجب أن يكون عدداً صحيحاً غير صفر وأقل من 100000.',
    RECORDS_NEGATIVE: 'الخصم أكبر من رصيد السجلات الحالي لهذا السكن.',
    CANNOT_REMOVE_SELF: 'لا يمكنك إزالة نفسك من المدراء (حتى لا تُقفل اللوحة على الجميع).',
    'Invalid login credentials': 'بيانات الدخول غير صحيحة.',
    'Failed to fetch': 'تعذّر الاتصال بالإنترنت أو بالخادم.',
  };
  Q.errText = (e) => {
    const m = String((e && (e.message || e.error_description)) || e || 'خطأ غير معروف');
    for (const k of Object.keys(ERR)) if (m.includes(k)) return ERR[k];
    if (e && e.code === '23503') return 'لا يمكن الحذف لأن عناصر أخرى مرتبطة به. عطّله بدلاً من حذفه.';
    if (e && e.code === '23505') return 'موجود مسبقاً بنفس القيمة.';
    if (e && e.code === '42501') return 'مرفوض من قاعدة البيانات: الحساب ليس مديراً.';
    return m;
  };

  // ---------- طلبات ----------
  Q.rpc = async (fn, args) => {
    const { data, error } = await Q.db.rpc(fn, args || {});
    if (error) throw error;
    return data;
  };
  Q.q = async (promise) => {
    const { data, error } = await promise;
    if (error) throw error;
    return data;
  };

  // ---------- تنبيه ----------
  let toastTimer;
  Q.toast = (msg, kind = 'ok') => {
    const t = document.getElementById('toast');
    Q.mount(t, h('div', { class: `toast ${kind}` }, msg));
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => Q.clear(t), kind === 'err' ? 7000 : 3500);
  };
  // يشغّل دالة غير متزامنة ويعطّل الزر أثناءها، وأي خطأ يظهر كتنبيه.
  Q.busy = async (btn, fn) => {
    const old = btn && btn.disabled;
    if (btn) btn.disabled = true;
    try { return await fn(); }
    catch (e) { Q.toast(Q.errText(e), 'err'); }
    finally { if (btn) btn.disabled = old; }
  };

  // ---------- نوافذ ----------
  Q.modal = (title, content, opts = {}) => {
    const root = document.getElementById('modal-root');
    const prevFocus = document.activeElement;
    const close = () => { back.remove(); document.removeEventListener('keydown', onKey); if (prevFocus && prevFocus.focus) prevFocus.focus(); if (opts.onClose) opts.onClose(); };
    const onKey = (e) => { if (e.key === 'Escape' && root.lastElementChild === back) close(); };
    const box = h('div', { class: `modal${opts.wide ? ' wide' : ''}`, role: 'dialog', 'aria-modal': 'true', 'aria-label': title },
      h('div', { class: 'modal-head' }, h('h3', null, title), h('button', { class: 'icon-btn', 'aria-label': 'إغلاق', onclick: close }, '✕')),
      h('div', { class: 'modal-body' }, content));
    const back = h('div', { class: 'backdrop', onmousedown: (e) => { if (e.target === back) close(); } }, box);
    root.appendChild(back);
    document.addEventListener('keydown', onKey);
    const first = box.querySelector('input,select,textarea,button.primary');
    if (first) first.focus();
    return { close, box };
  };
  Q.confirm = (message, { okText = 'تأكيد', danger = false, title = 'تأكيد' } = {}) =>
    new Promise((resolve) => {
      let done = false;
      const finish = (v) => { if (!done) { done = true; m.close(); resolve(v); } };
      const body = h('div', null,
        h('p', { class: 'confirm-msg' }, message),
        h('div', { class: 'row end' },
          h('button', { class: 'btn ghost', onclick: () => finish(false) }, 'إلغاء'),
          h('button', { class: `btn ${danger ? 'danger' : 'primary'}`, onclick: () => finish(true) }, okText)));
      const m = Q.modal(title, body, { onClose: () => finish(false) });
    });

  // ---------- عناصر جاهزة ----------
  Q.field = (label, input, help) => h('label', { class: 'field' }, h('span', { class: 'lbl' }, label), input, help ? h('small', { class: 'help' }, help) : null);
  Q.badge = (text, kind = '') => h('span', { class: `badge ${kind}` }, text);
  Q.ltr = (text) => h('span', { class: 'ltr' }, text == null || text === '' ? '—' : text);
  Q.empty = (text) => h('div', { class: 'empty' }, text);
  Q.loading = () => h('div', { class: 'loading' }, 'جارٍ التحميل…');
  Q.copy = async (text) => {
    try { await navigator.clipboard.writeText(text); Q.toast('تم النسخ'); }
    catch (_) {
      const ta = h('textarea', { style: 'position:fixed;opacity:0' }, text); document.body.appendChild(ta); ta.select();
      try { document.execCommand('copy'); Q.toast('تم النسخ'); } catch (e) { Q.toast('تعذّر النسخ', 'err'); }
      ta.remove();
    }
  };
  Q.table = (cols, rows, opts = {}) => {
    const body = rows.map((r) => {
      const tr = h('tr', { class: opts.onRow ? 'click' : '', tabindex: opts.onRow ? '0' : null },
        cols.map((c) => h('td', { class: c.cls || '', 'data-label': c.h }, c.c(r))));
      if (opts.onRow) {
        tr.addEventListener('click', (e) => { if (!e.target.closest('button,a,input,select,label')) opts.onRow(r); });
        tr.addEventListener('keydown', (e) => { if (e.key === 'Enter') opts.onRow(r); });
      }
      return tr;
    });
    return h('div', { class: 'table-wrap' }, h('table', { class: 'tbl' },
      h('thead', null, h('tr', null, cols.map((c) => h('th', { class: c.cls || '' }, c.h)))),
      h('tbody', null, body)));
  };
  Q.pager = (total, offset, limit, onChange) => {
    const pages = Math.max(1, Math.ceil(total / limit));
    const page = Math.floor(offset / limit) + 1;
    return h('div', { class: 'pager' },
      h('button', { class: 'btn sm ghost', disabled: page <= 1, onclick: () => onChange((page - 2) * limit) }, 'السابق'),
      h('span', null, `صفحة ${page} من ${pages} · ${Q.num(total)} نتيجة`),
      h('button', { class: 'btn sm ghost', disabled: page >= pages, onclick: () => onChange(page * limit) }, 'التالي'));
  };
  Q.toggle = (checked, onChange, label) => {
    const inp = h('input', { type: 'checkbox', checked: !!checked, role: 'switch', onchange: (e) => onChange(e.target.checked, e.target) });
    return h('label', { class: 'switch' }, inp, h('span', { class: 'track' }), label ? h('span', { class: 'sw-lbl' }, label) : null);
  };
  Q.download = (name, text, type = 'application/json') => {
    const url = URL.createObjectURL(new Blob([text], { type: `${type};charset=utf-8` }));
    const a = h('a', { href: url, download: name }); document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  };

  // ---------- الرسم البياني (أعمدة يومية لآخر 30 يوماً) ----------
  Q.dayRange = (n) => {
    const today = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Riyadh' });
    const [y, m, d] = today.split('-').map(Number);
    const base = Date.UTC(y, m - 1, d);
    return Array.from({ length: n }, (_, i) => new Date(base - (n - 1 - i) * 864e5).toISOString().slice(0, 10));
  };
  const SVGNS = 'http://www.w3.org/2000/svg';
  const sv = (tag, attrs) => { const el = document.createElementNS(SVGNS, tag); for (const [k, v] of Object.entries(attrs || {})) el.setAttribute(k, v); return el; };
  const niceMax = (max) => { const p = 10 ** Math.floor(Math.log10(max)); const f = max / p; return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 5 ? 5 : 10) * p; };
  const topRounded = (x, y, w, hh, r) => {
    r = Math.min(r, w / 2, hh);
    if (hh <= 0) return '';
    return `M${x},${y + hh}V${y + r}Q${x},${y} ${x + r},${y}H${x + w - r}Q${x + w},${y} ${x + w},${y + r}V${y + hh}Z`;
  };
  Q.barChart = (title, rows, unit) => {
    const days = Q.dayRange(30);
    const map = new Map((rows || []).map((r) => [r.day, r.n]));
    const vals = days.map((d) => map.get(d) || 0);
    const total = vals.reduce((a, b) => a + b, 0);
    const top = niceMax(Math.max(1, ...vals));
    const W = 640, H = 176, L = 34, R = 6, T = 10, B = 22;
    const pw = W - L - R, ph = H - T - B, step = pw / days.length, bw = Math.max(5, step * 0.6);
    const y = (v) => T + ph - (v / top) * ph;
    const svg = sv('svg', { viewBox: `0 0 ${W} ${H}`, class: 'chart-svg', role: 'img', 'aria-label': `${title}: المجموع ${total}` });
    const ticks = top % 2 === 0 && top >= 4 ? [0, top / 2, top] : [0, top];
    ticks.forEach((t) => {
      svg.appendChild(sv('line', { x1: L, x2: W - R, y1: y(t), y2: y(t), class: t === 0 ? 'axis' : 'grid' }));
      const tx = sv('text', { x: L - 6, y: y(t) + 4, class: 'tick', 'text-anchor': 'end' }); tx.textContent = Q.num(t); svg.appendChild(tx);
    });
    [0, 14, 29].forEach((i) => {
      const tx = sv('text', { x: L + step * i + step / 2, y: H - 6, class: 'tick', 'text-anchor': i === 0 ? 'start' : i === 29 ? 'end' : 'middle' });
      tx.textContent = days[i].slice(5); svg.appendChild(tx);
    });
    const tip = h('div', { class: 'chart-tip', hidden: true });
    const wrap = h('div', { class: 'chart-box' }, svg, tip);
    days.forEach((d, i) => {
      const x = L + step * i + (step - bw) / 2, v = vals[i];
      if (v > 0) svg.appendChild(sv('path', { d: topRounded(x, y(v), bw, T + ph - y(v), 4), class: 'bar' }));
      const hit = sv('rect', { x: L + step * i, y: T, width: step, height: ph, class: 'hit', tabindex: '0', 'aria-label': `${d}: ${v}` });
      const show = () => {
        tip.hidden = false;
        tip.textContent = `${Q.fmtDay(d + 'T12:00:00Z')} — ${Q.num(v)} ${unit}`;
        const cx = ((L + step * i + step / 2) / W) * 100;
        tip.style.left = `${Math.min(88, Math.max(12, cx))}%`;
        tip.style.top = `${(Math.min(y(v), y(top / 2)) / H) * 100 - 4}%`;
      };
      hit.addEventListener('mouseenter', show); hit.addEventListener('focus', show);
      hit.addEventListener('mouseleave', () => { tip.hidden = true; }); hit.addEventListener('blur', () => { tip.hidden = true; });
      svg.appendChild(hit);
    });
    const tableView = h('div', { class: 'table-wrap short', hidden: true },
      h('table', { class: 'tbl' }, h('thead', null, h('tr', null, h('th', null, 'اليوم'), h('th', null, unit))),
        h('tbody', null, days.map((d, i) => h('tr', null, h('td', null, d), h('td', null, Q.num(vals[i])))).reverse())));
    const btn = h('button', { class: 'btn sm ghost', onclick: () => { const showT = tableView.hidden; tableView.hidden = !showT; wrap.hidden = showT; btn.textContent = showT ? 'عرض كرسم' : 'عرض كجدول'; } }, 'عرض كجدول');
    return h('section', { class: 'card chart' },
      h('div', { class: 'chart-head' }, h('div', null, h('h3', null, title), h('div', { class: 'muted' }, `آخر 30 يوماً · المجموع ${Q.num(total)} ${unit}`)), btn),
      wrap, tableView);
  };
})();
