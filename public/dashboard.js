'use strict';
// Ungal Kural — officials' dashboard: tickets, filters, status updates, cluster alerts, demo clock.

(() => {
  const $ = (id) => document.getElementById(id);
  const DAY_MS = 86400000;
  let catalog = { categories: {}, statuses: {} };
  const knownAreas = new Set();

  const el = (tag, props = {}, children = []) => {
    const node = Object.assign(document.createElement(tag), props);
    node.append(...children);
    return node;
  };
  const fmtDate = (t) => new Date(t).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
  const areaOf = (t) => (t.ward ? `Ward ${t.ward}` : t.panchayat ? `${t.panchayat} panchayat` : '—');

  async function api(path, options = {}) {
    const res = await fetch(path, { headers: { 'Content-Type': 'application/json' }, ...options });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
    return data;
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
      add('filed', 'Reopen');
    } else {
      add('in_progress', 'In progress');
      add('resolved', 'Resolved');
    }
    return wrap;
  }

  function renderRows(list, now) {
    for (const t of list) knownAreas.add(t.ward || t.panchayat);
    syncAreaFilter();
    const body = $('rows');
    body.replaceChildren();
    for (const t of list) {
      const due = el('span', { textContent: fmtDate(t.deadline) });
      if (t.overdue) due.append(el('span', { className: 'overdue', textContent: ' overdue' }));
      else if (t.status !== 'resolved') due.append(el('span', { className: 'caption', textContent: ` ${Math.max(0, Math.ceil((t.deadline - now) / DAY_MS))}d left` }));
      const row = el('tr', { className: t.overdue ? 'is-overdue' : '' }, [
        el('td', {}, [el('strong', { textContent: t.id }), el('span', { className: 'caption', textContent: fmtDate(t.createdAt) })]),
        el('td', {}, [el('span', { textContent: t.categoryLabel.en }), el('span', { className: 'caption', textContent: t.department.en })]),
        el('td', { textContent: areaOf(t) }),
        el('td', {}, [el('span', { textContent: t.landmark || '—' }), ...(t.landmarkEn ? [el('span', { className: 'caption', textContent: t.landmarkEn })] : [])]),
        el('td', {}, [statusBadge(t), ...(t.urgency === 'high' ? [el('span', { className: 'urgent', textContent: 'Urgent' })] : [])]),
        el('td', {}, [due]),
        el('td', {}, [actionButtons(t)]),
      ]);
      row.title = t.description || '';
      body.append(row);
    }
    $('empty').hidden = list.length > 0;
    $('count').textContent = `${list.length} complaint${list.length === 1 ? '' : 's'}`;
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
    try { catalog = await api('/api/catalog'); } catch { /* filters fall back to codes */ }
    fillSelect($('f-category'), Object.entries(catalog.categories).map(([k, c]) => [k, c.en]));
    fillSelect($('f-status'), Object.entries(catalog.statuses).map(([k, s]) => [k, s.en]));
    for (const id of ['f-ward', 'f-category', 'f-status']) $(id).addEventListener('change', refresh);
    $('skip-btn').addEventListener('click', skip);
    $('reset-btn').addEventListener('click', reset);
    await refresh();
    setInterval(() => { if (!document.hidden) refresh(); }, 5000); // new voice complaints appear live
  }

  init();
})();
