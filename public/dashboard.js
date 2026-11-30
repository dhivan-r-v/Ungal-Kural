'use strict';
// Ungal Kural — officials' dashboard: tickets, filters, status updates, cluster alerts, demo clock.

(() => {
  const $ = (id) => document.getElementById(id);
  const DAY_MS = 86400000;
  let catalog = { categories: {}, statuses: {} };
  const OPEN = new Set(['filed', 'sent', 'in_progress', 'escalated', 'redirected', 'reopened']);
  const knownAreas = new Set();

  const el = (tag, props = {}, children = []) => {
    const node = Object.assign(document.createElement(tag), props);
    node.append(...children);
    return node;
  };
  const fmtDate = (t) => new Date(t).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
  const areaOf = (t) => (t.ward ? `Ward ${t.ward}` : t.panchayat ? `${t.panchayat} panchayat` : '—');

  async function api(path, options = {}) {
    const res = await fetch(path, { headers: { 'Content-Type': 'application/json' }, credentials: 'same-origin', ...options });
    const data = await res.json().catch(() => ({}));
    if (res.status === 401 && !path.startsWith('/api/officer/')) showLogin(); // session expired
    if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
    return data;
  }

  // ------------------------------------------------------------ officer sign-in
  let started = false;
  async function showLogin() {
    $('officer-area').hidden = true;
    $('logout-btn').hidden = true;
    $('login').hidden = false;
    try {
      const me = await api('/api/officer/me');
      $('demo-pin').hidden = !me.demoPin;
      $('demo-pin').textContent = me.demoPin ? `Demo: the PIN is ${me.demoPin}. Set OFFICER_PIN to choose your own before real use.` : '';
    } catch { /* offline */ }
    $('pin-input').focus();
  }
  async function onLogin(e) {
    e.preventDefault();
    $('login-msg').hidden = true;
    try {
      await api('/api/officer/login', { method: 'POST', body: JSON.stringify({ pin: $('pin-input').value }) });
      $('pin-input').value = '';
      showOfficerArea();
    } catch (err) {
      $('login-msg').textContent = err.message === 'wrong PIN' ? 'Wrong PIN. Try again.' : err.message;
      $('login-msg').hidden = false;
    }
  }
  async function onLogout() {
    try { await api('/api/officer/logout', { method: 'POST' }); } catch { /* ignore */ }
    showLogin();
  }
  async function showOfficerArea() {
    $('login').hidden = true;
    $('officer-area').hidden = false;
    $('logout-btn').hidden = false;
    if (!started) { started = true; await start(); } else refresh();
  }

  function fillSelect(select, entries) {
    for (const [value, label] of entries) select.append(el('option', { value, textContent: label }));
  }

  function query() {
    const q = new URLSearchParams();
    for (const [k, id] of [['ward', 'f-ward'], ['category', 'f-category'], ['status', 'f-status']]) {
      if ($(id).value) q.set(k, $(id).value);
    }
    return q.toString();
  }

  async function refresh() {
    let data;
    try { data = await api(`/api/tickets?${query()}`); } catch (err) { showMsg(`Could not load tickets: ${err.message}`); return; }
    renderClock(data.now);
    renderClusters(data.clusters);
    renderAccountability(data.accountability || []);
    renderOutbox(data.outbox || [], data.sms);
    renderRows(data.tickets, data.now);
  }

  function renderClock(now) {
    $('clock-now').textContent = fmtDate(now);
    const ahead = Math.round((now - Date.now()) / DAY_MS);
    $('clock-offset').textContent = ahead > 0 ? `(${ahead} days ahead of today)` : '(today)';
  }

  function renderClusters(clusters) {
    const box = $('clusters');
    box.replaceChildren();
    for (const c of clusters) {
      const area = /^\d+$/.test(c.area) ? `Ward ${c.area}` : c.area;
      box.append(el('div', { className: 'cluster' }, [
        el('strong', { textContent: `Cluster alert: ${c.count} open ${c.categoryLabel.en.toLowerCase()} complaints in ${area}` }),
        el('span', { className: 'caption', lang: 'ta', textContent: `${area}-ல் ${c.count} ${c.categoryLabel.ta} புகார்கள் — ஒரே காரணமாக இருக்கலாம். ஒரு குழுவை அனுப்பவும்.` }),
        el('span', { className: 'caption', textContent: 'Likely one root cause: send one team instead of handling them one by one.' }),
      ]));
    }
  }

  /** Claimed vs citizen-confirmed fixes per department, and open tickets nobody has forwarded yet. */
  function renderAccountability(rows) {
    const box = $('accountability');
    box.replaceChildren();
    const shown = rows.filter((r) => r.claimed || r.notSent);
    if (!shown.length) return;
    const head = el('tr', {}, ['Department', 'Not sent yet', 'Marked fixed', 'Citizen confirmed', 'Citizen: not fixed', 'Awaiting citizen', 'Confirmed rate']
      .map((h) => el('th', { textContent: h })));
    const body = shown.map((r) => el('tr', { className: r.notFixed ? 'has-disputes' : '' }, [
      el('td', { textContent: r.department }),
      el('td', { textContent: String(r.notSent), className: r.notSent ? 'warn' : '' }),
      el('td', { textContent: String(r.claimed) }),
      el('td', { textContent: String(r.confirmed) }),
      el('td', { textContent: String(r.notFixed), className: r.notFixed ? 'warn' : '' }),
      el('td', { textContent: String(r.awaiting) }),
      el('td', { textContent: r.confirmedRate == null ? '—' : `${r.confirmedRate}%` }),
    ]));
    box.append(
      el('h2', { textContent: 'Accountability: marked fixed vs confirmed by citizens' }),
      el('p', { className: 'caption', textContent: 'A ticket is closed only when the citizen says it is really fixed. "Not fixed" answers reopen the ticket and escalate it one level.' }),
      el('div', { className: 'table-wrap' }, [el('table', { className: 'acct' }, [el('thead', {}, [head]), el('tbody', {}, body)])]),
    );
  }

  /** What the citizen was (or, without an SMS provider, was not) told by SMS. */
  function renderOutbox(list, sms) {
    const notSent = list.filter((m) => m.status === 'not_sent').length;
    $('outbox-count').textContent = list.length ? `${list.length} recent${notSent ? ` · ${notSent} not sent` : ''}` : '';
    $('outbox-note').textContent = sms
      ? 'Sent through the configured SMS provider.'
      : 'No SMS provider is configured (SMS_WEBHOOK_URL), so these were NOT sent. Call the citizen for anything important.';
    $('outbox-rows').replaceChildren(...list.map((m) => el('tr', {}, [
      el('td', { textContent: new Date(m.createdAt).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) }),
      el('td', { textContent: m.ticketId }),
      el('td', { textContent: m.to }),
      el('td', { textContent: m.body }),
      el('td', { className: m.status === 'sent' ? '' : 'warn', textContent: m.status === 'not_sent' ? 'Not sent' : m.status, title: m.detail || '' }),
    ])));
  }

  function sentCaption(t) {
    if (!t.sentAt) return OPEN.has(t.status) ? 'Not sent to department yet' : '';
    return `Sent by ${t.sentViaLabel ? t.sentViaLabel.en : t.sentVia} on ${fmtDate(t.sentAt)}${t.officialRef ? ` · Dept. no. ${t.officialRef}` : ' · no dept. number yet'}`;
  }

  function statusBadge(t) {
    const label = `${t.statusLabel.en}${t.status === 'escalated' && t.escalationLevel ? ` (level ${t.escalationLevel})` : ''}`;
    return el('span', { className: `status s-${t.status}`, textContent: label, title: t.statusLabel.ta });
  }

  function actionButtons(t) {
    const wrap = el('div', { className: 'row-actions' });
    const add = (status, text) => {
      if (t.status === status) return;
      const b = el('button', { type: 'button', className: 'btn small', textContent: text });
      b.addEventListener('click', () => setStatus(t.id, status, b));
      wrap.append(b);
    };
    if (t.status === 'resolved') {
      wrap.append(el('span', { className: 'caption', textContent: 'Waiting for the citizen to confirm' }));
      add('in_progress', 'Back to in progress');
    } else if (t.status !== 'closed') {
      add('in_progress', 'In progress');
      add('resolved', 'Resolved');
    }

    // Registered is not sent: record how the ticket was forwarded, and the department's own number.
    if (!t.sentAt && t.status !== 'closed') {
      const send = el('select', { title: 'Record how this ticket was sent to the department', ariaLabel: `Mark ${t.id} as sent` });
      send.append(el('option', { value: '', textContent: 'Mark sent via…' }));
      for (const [k, v] of Object.entries(catalog.sentVia || {})) send.append(el('option', { value: k, textContent: v.en }));
      send.addEventListener('change', () => { if (send.value) markSent(t, send.value, send); });
      wrap.append(send);
    } else if (t.sentAt && !t.officialRef) {
      const ref = el('button', { type: 'button', className: 'btn small', textContent: 'Add dept. no.' });
      ref.addEventListener('click', () => markSent(t, t.sentVia, ref));
      wrap.append(ref);
    }

    // Wrong department: complaints can be moved to another complaint category.
    if (t.recordType === 'complaint') {
      const move = el('select', { title: 'Move to another department', ariaLabel: `Move ${t.id} to another department` });
      move.append(el('option', { value: '', textContent: 'Move dept…' }));
      for (const k of catalog.complaintCategories || []) {
        if (k !== t.category) move.append(el('option', { value: k, textContent: catalog.categories[k]?.en || k }));
      }
      move.addEventListener('change', () => { if (move.value) redirect(t, { category: move.value }, move); });
      wrap.append(move);
    }
    const fix = el('button', { type: 'button', className: 'btn small', textContent: 'Fix ward' });
    fix.addEventListener('click', () => {
      const ward = prompt(`${t.id} is in ${areaOf(t)}. Correct ward number:`);
      if (!ward || !ward.trim()) return;
      redirect(t, { ward: ward.trim() }, fix);
    });
    wrap.append(fix);
    wrap.append(el('a', {
      className: 'btn small', href: `/petition.html?id=${encodeURIComponent(t.id)}`, target: '_blank', rel: 'noopener',
      textContent: 'Petition / Email',
    }));
    return wrap;
  }

  async function markSent(t, via, control) {
    const ref = prompt(`${t.id}: the department's own complaint number, if they gave one (optional):`, '');
    if (ref === null) { if (control.tagName === 'SELECT') control.value = ''; return; }
    control.disabled = true;
    try {
      const { ticket } = await api(`/api/tickets/${encodeURIComponent(t.id)}/sent`, {
        method: 'PATCH', body: JSON.stringify({ via, ref: ref.trim() }),
      });
      showMsg(`${t.id}: ${sentCaption(ticket)}. The citizen hears this the next time they open the app.`);
    } catch (err) {
      showMsg(`Could not mark ${t.id} as sent: ${err.message}`);
    }
    refresh();
  }

  async function redirect(t, change, control) {
    const reason = prompt('Reason (optional, saved in the routing history):', change.category ? 'Wrong department' : 'Ward correction');
    if (reason === null) { if (control.tagName === 'SELECT') control.value = ''; return; }
    control.disabled = true;
    try {
      const { ticket } = await api(`/api/tickets/${encodeURIComponent(t.id)}/redirect`, {
        method: 'PATCH', body: JSON.stringify({ ...change, reason }),
      });
      showMsg(`${t.id} redirected to ${ticket.department.en}, ${areaOf(ticket)}. New deadline ${fmtDate(ticket.deadline)}. The citizen hears this the next time they open the app.`);
    } catch (err) {
      showMsg(`Could not redirect ${t.id}: ${err.message}`);
    }
    refresh();
  }

  function renderRows(list, now) {
    for (const t of list) knownAreas.add(t.ward || t.panchayat);
    syncAreaFilter();
    const body = $('rows');
    body.replaceChildren();
    for (const t of list) {
      const due = el('span', { textContent: fmtDate(t.deadline) });
      if (t.overdue) due.append(el('span', { className: 'overdue', textContent: ' overdue' }));
      else if (OPEN.has(t.status)) due.append(el('span', { className: 'caption', textContent: ` ${Math.max(0, Math.ceil((t.deadline - now) / DAY_MS))}d left` }));
      const row = el('tr', { className: t.overdue ? 'is-overdue' : '' }, [
        el('td', {}, [
          el('strong', { textContent: t.id }),
          ...(t.recordType === 'certificate' ? [el('span', { className: 'kind', textContent: 'Certificate' })] : []),
          el('span', { className: 'caption', textContent: fmtDate(t.createdAt) }),
          el('span', { className: 'caption', textContent: t.phone, title: 'Phone number, masked. The full number is on the petition.' }),
        ]),
        el('td', {}, t.recordType === 'certificate' ? [
          el('span', { textContent: t.certificateLabel ? t.certificateLabel.en : t.categoryLabel.en }),
          el('span', { textContent: t.applicantName || '—' }),
          el('span', { className: 'caption', textContent: `${t.department.en} · ${t.kycLabel.en}${t.idRef ? ` (${t.idRef})` : ''}` }),
        ] : [
          el('span', { textContent: t.categoryLabel.en }),
          el('span', { className: 'caption', textContent: t.office && t.office.localBody ? t.office.shortName : t.department.en }),
          ...(t.office && t.office.email ? [el('span', { className: 'caption', textContent: t.office.email })] : []),
        ]),
        el('td', {}, [
          el('span', { textContent: areaOf(t) }),
          ...(t.district ? [el('span', { className: 'caption', textContent: `${t.district} district` })] : []),
        ]),
        el('td', {}, [el('span', { textContent: t.landmark || '—' }), ...(t.landmarkEn ? [el('span', { className: 'caption', textContent: t.landmarkEn })] : [])]),
        el('td', {}, [
          statusBadge(t),
          ...(t.urgency === 'high' ? [el('span', { className: 'urgent', textContent: 'Urgent' })] : []),
          ...(sentCaption(t) ? [el('span', { className: `caption sent-note${t.sentAt ? '' : ' not-sent'}`, textContent: sentCaption(t) })] : []),
          ...(t.reopenCount ? [el('span', { className: 'redirect-note', textContent: `Citizen said not fixed ${t.reopenCount === 1 ? 'once' : `${t.reopenCount} times`}` })] : []),
          ...(t.redirectNote ? [el('span', { className: 'redirect-note', textContent: t.redirectNote })] : []),
        ]),
        el('td', {}, [due]),
        el('td', {}, [actionButtons(t)]),
      ]);
      row.title = t.description || '';
      body.append(row);
    }
    $('empty').hidden = list.length > 0;
    $('count').textContent = `${list.length} ticket${list.length === 1 ? '' : 's'}`;
  }

  function syncAreaFilter() {
    const select = $('f-ward');
    const have = new Set([...select.options].map((o) => o.value));
    const sorted = [...knownAreas].filter(Boolean).sort((a, b) => (Number(a) || 1e9) - (Number(b) || 1e9) || String(a).localeCompare(b));
    for (const a of sorted) {
      if (!have.has(a)) select.append(el('option', { value: a, textContent: /^\d+$/.test(a) ? `Ward ${a}` : a }));
    }
  }

  async function setStatus(id, status, button) {
    button.disabled = true;
    try {
      await api(`/api/tickets/${encodeURIComponent(id)}`, { method: 'PATCH', body: JSON.stringify({ status }) });
      showMsg(`${id} marked ${catalog.statuses[status]?.en.toLowerCase() || status}. The citizen hears this the next time they open the app.`);
    } catch (err) {
      showMsg(`Could not update ${id}: ${err.message}`);
    }
    refresh();
  }

  let msgTimer = null;
  function showMsg(text) {
    $('clock-msg').textContent = text;
    $('clock-msg').hidden = false;
    clearTimeout(msgTimer);
    msgTimer = setTimeout(() => { $('clock-msg').hidden = true; }, 6000);
  }

  async function skip() {
    $('skip-btn').disabled = true;
    try {
      const r = await api('/api/demo/skip', { method: 'POST', body: JSON.stringify({ days: 7 }) });
      showMsg(r.escalated
        ? `Skipped 7 days. ${r.escalated} overdue complaint${r.escalated === 1 ? ' was' : 's were'} escalated to a senior officer.`
        : 'Skipped 7 days. Nothing was overdue.');
    } catch (err) { showMsg(`Skip failed: ${err.message}`); }
    $('skip-btn').disabled = false;
    refresh();
  }

  async function reset() {
    if (!confirm('Reset the demo? This deletes every complaint and restores the 6 sample ones.')) return;
    try {
      await api('/api/demo/reset', { method: 'POST' });
      knownAreas.clear();
      $('f-ward').replaceChildren(el('option', { value: '', textContent: 'All areas' }));
      showMsg('Demo reset: 6 sample complaints, clock back to today.');
    } catch (err) { showMsg(`Reset failed: ${err.message}`); }
    refresh();
  }

  async function init() {
    $('login-form').addEventListener('submit', onLogin);
    $('logout-btn').addEventListener('click', onLogout);
    let me = { officer: false };
    try { me = await api('/api/officer/me'); } catch { /* offline */ }
    if (me.officer) showOfficerArea(); else showLogin();
  }

  async function start() {
    try { catalog = await api('/api/catalog'); } catch { /* filters fall back to codes */ }
    fillSelect($('f-category'), Object.entries(catalog.categories).map(([k, c]) => [k, c.en]));
    fillSelect($('f-status'), Object.entries(catalog.statuses).map(([k, s]) => [k, s.en]));
    for (const id of ['f-ward', 'f-category', 'f-status']) $(id).addEventListener('change', refresh);
    $('skip-btn').addEventListener('click', skip);
    $('reset-btn').addEventListener('click', reset);
    await refresh();
    setInterval(() => { if (!document.hidden && !$('officer-area').hidden) refresh(); }, 5000); // new voice complaints appear live
  }

  init();
})();
