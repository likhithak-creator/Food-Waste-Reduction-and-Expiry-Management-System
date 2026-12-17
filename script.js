/* FreshTrack – script.js
   Sections: 1) helpers & storage  2) auth  3) navigation  4) CRUD  5) rendering  6) AI prototype  7) analytics */

// ===== 1. HELPERS & STORAGE =====
const KEY = 'fw_items', USER = 'fw_user';
const $ = id => document.getElementById(id);
const pad = n => String(n).padStart(2, '0');
const fmt = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const offset = n => { const d = new Date(); d.setDate(d.getDate() + n); return fmt(d); };
const todayStr = () => fmt(new Date());
const dayDiff = (a, b) => Math.round((new Date(a) - new Date(b)) / 864e5);
const daysLeft = it => dayDiff(it.expiry, todayStr());
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

function sampleData() {
  const mk = (name, category, qty, buy, exp, location, consumedOn = null) =>
    ({ id: uid(), name, category, qty, purchase: offset(buy), expiry: offset(exp), location, consumedOn: consumedOn === null ? null : offset(consumedOn) });
  return [
    mk('Fresh milk', 'Dairy', 2, -5, 1, 'Fridge'), mk('Spinach', 'Vegetables', 1, -4, 2, 'Fridge'),
    mk('Bread loaf', 'Bakery', 1, -3, 3, 'Counter'), mk('Chicken breast', 'Meat & Fish', 2, -2, 4, 'Freezer'),
    mk('Yogurt', 'Dairy', 4, -6, 6, 'Fridge'), mk('Bananas', 'Fruits', 6, -3, 5, 'Counter'),
    mk('Basmati rice', 'Grains & Pulses', 5, -30, 180, 'Pantry'), mk('Orange juice', 'Beverages', 2, -10, 20, 'Fridge'),
    mk('Tomatoes', 'Vegetables', 8, -9, -2, 'Fridge'), mk('Cheese slices', 'Dairy', 1, -20, -1, 'Fridge'),
    mk('Apples', 'Fruits', 6, -12, -3, 'Fridge', -4), // consumed examples below
    mk('Eggs', 'Dairy', 12, -10, 5, 'Fridge', -1), mk('Paneer', 'Dairy', 1, -8, 2, 'Fridge', -2),
    mk('Carrots', 'Vegetables', 5, -9, 3, 'Fridge', -3), mk('Biscuits', 'Snacks', 3, -14, 10, 'Pantry', -5),
    mk('Mangoes', 'Fruits', 4, -12, 6, 'Counter', -8), mk('Curd', 'Dairy', 2, -15, 8, 'Fridge', -12),
    mk('Lettuce', 'Vegetables', 2, -22, 3, 'Fridge', -20)
  ];
}
function load() {
  try { const d = JSON.parse(localStorage.getItem(KEY)); if (Array.isArray(d)) return d; } catch (e) {}
  const s = sampleData(); localStorage.setItem(KEY, JSON.stringify(s)); return s;
}
let items = load();
const save = () => localStorage.setItem(KEY, JSON.stringify(items));

// Status is calculated every time from the expiry date, so it is always up to date.
function statusOf(it) {
  if (it.consumedOn) return 'consumed';
  const d = daysLeft(it);
  if (d < 0) return 'expired';
  if (d <= 3) return 'critical';
  if (d <= 7) return 'soon';
  return 'fresh';
}
const LABEL = { fresh: 'Fresh', soon: 'Expiring ≤7 days', critical: 'Expiring ≤3 days', expired: 'Expired', consumed: 'Consumed' };
const active = () => items.filter(i => !i.consumedOn);

function toast(msg) {
  const t = $('toast'); t.textContent = msg; t.classList.add('show');
  clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('show'), 2200);
}

// ===== 2. AUTH (front-end demo only) =====
let mode = 'login';
document.querySelectorAll('.tab').forEach(b => b.onclick = () => {
  mode = b.dataset.tab;
  document.querySelectorAll('.tab').forEach(x => x.classList.toggle('active', x === b));
  $('authName').classList.toggle('hidden', mode === 'login');
  $('authName').required = mode === 'register';
  $('authBtn').textContent = mode === 'login' ? 'Log in' : 'Create account';
});
$('authForm').onsubmit = e => {
  e.preventDefault();
  const email = $('authEmail').value.trim();
  const name = mode === 'register' ? $('authName').value.trim() : email.split('@')[0];
  localStorage.setItem(USER, name);
  startApp();
};
$('logoutBtn').onclick = () => { localStorage.removeItem(USER); location.reload(); };
function startApp() {
  const name = localStorage.getItem(USER);
  $('auth').classList.add('hidden'); $('app').classList.remove('hidden');
  $('userChip').textContent = '👤 ' + name;
  $('welcomeText').textContent = 'Welcome back, ' + name + '!';
  go('dashboard');
}

// ===== 3. NAVIGATION =====
function go(page) {
  document.querySelectorAll('.page').forEach(p => p.classList.toggle('active', p.id === 'page-' + page));
  document.querySelectorAll('#sidebar nav a').forEach(a => a.classList.toggle('active', a.dataset.page === page));
  $('sidebar').classList.remove('open');
  if (page === 'add' && !$('editId').value) resetForm();
  render(); window.scrollTo(0, 0);
}
document.querySelectorAll('#sidebar nav a').forEach(a => a.onclick = e => { e.preventDefault(); if (a.dataset.page !== 'add') resetForm(); go(a.dataset.page); });
document.querySelectorAll('[data-go]').forEach(b => b.onclick = () => { resetForm(); go(b.dataset.go); });
$('menuBtn').onclick = () => $('sidebar').classList.toggle('open');

// ===== 4. ADD / EDIT / DELETE =====
function resetForm() {
  $('foodForm').reset(); $('editId').value = '';
  $('fBuy').value = todayStr(); $('formTitle').textContent = 'Add food item'; $('saveBtn').textContent = 'Save item';
}
$('cancelEdit').onclick = () => { resetForm(); go('inventory'); };
$('foodForm').onsubmit = e => {
  e.preventDefault();
  if ($('fExp').value < $('fBuy').value) return toast('⚠️ Expiry date cannot be before purchase date');
  const data = { name: $('fName').value.trim(), category: $('fCat').value, qty: +$('fQty').value, purchase: $('fBuy').value, expiry: $('fExp').value, location: $('fLoc').value };
  const id = $('editId').value;
  if (id) { Object.assign(items.find(i => i.id === id), data); toast('✅ Item updated'); }
  else { items.push({ id: uid(), consumedOn: null, ...data }); toast('✅ Item saved'); }
  save(); resetForm(); go('inventory');
};
function editItem(id) {
  const it = items.find(i => i.id === id);
  $('editId').value = id; $('fName').value = it.name; $('fCat').value = it.category; $('fQty').value = it.qty;
  $('fBuy').value = it.purchase; $('fExp').value = it.expiry; $('fLoc').value = it.location;
  $('formTitle').textContent = 'Edit food item'; $('saveBtn').textContent = 'Update item';
  go('add');
}
function deleteItem(id) {
  if (!confirm('Delete this item?')) return;
  items = items.filter(i => i.id !== id); save(); render(); toast('🗑️ Item deleted');
}
function consumeItem(id) {
  items.find(i => i.id === id).consumedOn = todayStr(); save(); render(); toast('🎉 Marked as consumed. Great job!');
}

// ===== 5. RENDERING =====
function render() {
  renderDashboard(); renderTable(); renderAlerts(); renderAI(); renderAnalytics();
}
const TIPS = [
  ['First in, first out', 'Place newer groceries behind older ones so older food is used first.'],
  ['Plan your meals', 'Write a weekly menu and shop only for what you need.'],
  ['Freeze it', 'Bread, meat and cooked meals freeze well. Freeze them before they expire.'],
  ['Store smartly', 'Keep milk in the cold back of the fridge and fruits away from vegetables.'],
  ['Use leftovers', 'Turn leftover rice into fried rice and ripe bananas into smoothies.'],
  ['Check labels', '"Best before" is about quality. "Use by" is about safety.']
];
function renderDashboard() {
  const a = active(), exp = a.filter(i => statusOf(i) === 'expired').length;
  const soon = a.filter(i => ['critical', 'soon'].includes(statusOf(i))).length;
  const saved = items.filter(i => i.consumedOn && i.consumedOn <= i.expiry).length;
  $('statCards').innerHTML = [
    ['', a.length, '🧺 Total food items'], ['orange', soon, '⏳ Expiring soon (7 days)'],
    ['red', exp, '❌ Already expired'], ['blue', saved, '💚 Saved from wastage']
  ].map(([c, n, l]) => `<div class="stat ${c}"><div class="n">${n}</div><div class="l">${l}</div></div>`).join('');

  const cnt = { fresh: 0, soon: 0, critical: 0, expired: 0 };
  a.forEach(i => cnt[statusOf(i)]++);
  const colors = { fresh: '#22a355', soon: '#e3c21a', critical: '#e8861a', expired: '#d93a3a' };
  const total = a.length || 1; let acc = 0;
  const stops = Object.keys(cnt).map(k => { const s = acc; acc += cnt[k] / total * 100; return `${colors[k]} ${s}% ${acc}%`; }).join(',');
  $('donutBox').innerHTML = `<div class="donut-wrap"><div class="donut" style="background:conic-gradient(${a.length ? stops : '#e6f6ec 0 100%'})"><div>${a.length}</div></div>
    <div class="legend">${Object.keys(cnt).map(k => `<div><span class="dot" style="background:${colors[k]}"></span>${LABEL[k]}: <b>${cnt[k]}</b></div>`).join('')}</div></div>`;

  const done = items.filter(i => i.consumedOn).length, wasted = items.filter(i => !i.consumedOn && statusOf(i) === 'expired').length;
  const rate = done + wasted ? Math.round(saved / (done + wasted) * 100) : 0;
  $('progressBox').innerHTML = `<p>Consumed before expiry: <b>${rate}%</b></p><div class="bar-track"><div class="bar-fill" style="width:${rate}%"></div></div>
    <p class="muted small">Goal: keep this above 80%. Mark items as consumed in the inventory to improve your score.</p>`;
  $('tipsBox').innerHTML = TIPS.slice(0, 3).map(t => `<div class="tip"><b>💡 ${t[0]}</b>${t[1]}</div>`).join('');
}

function fillCategories() {
  const sel = $('filterCat'), cur = sel.value;
  const cats = [...new Set(items.map(i => i.category))].sort();
  sel.innerHTML = '<option value="all">All categories</option>' + cats.map(c => `<option>${esc(c)}</option>`).join('');
  sel.value = cats.includes(cur) ? cur : 'all';
}
function renderTable() {
  fillCategories();
  const q = $('search').value.toLowerCase(), fs = $('filterStatus').value, fc = $('filterCat').value;
  const list = items.filter(i => i.name.toLowerCase().includes(q) && (fs === 'all' || statusOf(i) === fs) && (fc === 'all' || i.category === fc))
    .sort((a, b) => a.expiry.localeCompare(b.expiry));
  $('tableBody').innerHTML = list.length ? list.map(i => {
    const s = statusOf(i), d = daysLeft(i);
    return `<tr><td><b>${esc(i.name)}</b><br><span class="muted small">${esc(i.location)}</span></td><td>${esc(i.category)}</td><td>${i.qty}</td>
    <td>${i.purchase}</td><td>${i.expiry}</td><td>${s === 'consumed' ? '-' : d < 0 ? Math.abs(d) + ' days ago' : d + ' days'}</td>
    <td><span class="pill ${s}">${LABEL[s]}</span></td>
    <td>${s !== 'consumed' ? `<button class="act" title="Mark consumed" onclick="consumeItem('${i.id}')">✅</button>` : ''}
    <button class="act" title="Edit" onclick="editItem('${i.id}')">✏️</button><button class="act" title="Delete" onclick="deleteItem('${i.id}')">🗑️</button></td></tr>`;
  }).join('') : '<tr><td colspan="8" class="empty">No items found. Try another search or add a new food item.</td></tr>';
}
['search', 'filterStatus', 'filterCat'].forEach(id => $(id).oninput = renderTable);

function renderAlerts() {
  const a = active();
  const groups = [
    ['expired', '❌ Already expired', a.filter(i => statusOf(i) === 'expired'), i => `<b>${esc(i.name)}</b> expired ${Math.abs(daysLeft(i))} day(s) ago. Please discard it safely.`],
    ['critical', '🚨 Expiring within 3 days', a.filter(i => statusOf(i) === 'critical'), i => `<b>${esc(i.name)}</b> ${daysLeft(i) === 0 ? 'expires today!' : 'expires in ' + daysLeft(i) + ' day(s).'} Use it now.`],
    ['soon', '⚠️ Expiring within 7 days', a.filter(i => statusOf(i) === 'soon'), i => `<b>${esc(i.name)}</b> expires in ${daysLeft(i)} days. Plan a meal with it.`]
  ];
  $('alertsBox').innerHTML = groups.map(([cls, title, list, msg]) => `<div class="alert-group"><h3>${title} (${list.length})</h3>` +
    (list.length ? list.map(i => `<div class="alert ${cls}">${msg(i)}</div>`).join('') : '<div class="card empty">Nothing here. Well done!</div>') + '</div>').join('');
}

// ===== 6. AI RECOMMENDATIONS (rule-based prototype) =====
const CAT_IDEAS = {
  'Dairy': 'Use in smoothies, pancakes or sauces. Freeze butter and cheese.',
  'Fruits': 'Blend into smoothies, bake into muffins or freeze in slices.',
  'Vegetables': 'Cook into soup, stir-fry or curry. Blanch and freeze extras.',
  'Meat & Fish': 'Cook today or freeze immediately in portions.',
  'Bakery': 'Make toast, croutons or bread pudding. Freeze slices.',
  'Grains & Pulses': 'Cook in bulk and refrigerate for 2 to 3 days.',
  'Beverages': 'Use in cooking or share with family before it expires.',
  'Snacks': 'Pack them for lunch or share with friends.',
  'Other': 'Plan a meal that uses it this week.'
};
function renderAI() {
  const a = active().filter(i => daysLeft(i) >= 0).sort((x, y) => daysLeft(x) - daysLeft(y));
  const expired = active().filter(i => daysLeft(i) < 0).length;
  const urgent = a.filter(i => daysLeft(i) <= 3).length;
  let html = `<div class="card"><h3>📋 Analysis of your inventory</h3><p>${active().length} active items scanned. <b>${urgent}</b> need to be used within 3 days and <b>${expired}</b> have already expired.</p>
    <p class="muted small">${urgent > 2 ? 'Rule triggered: more than 2 urgent items, so a "cook-first" plan is recommended.' : 'Rule triggered: low urgency, so keep following first-in-first-out.'}</p></div>`;
  html += `<div class="card"><h3>🍽️ Consume these first</h3>` + (a.length ? a.slice(0, 5).map((i, n) =>
    `<div class="eat"><div class="rank">${n + 1}</div><div><b>${esc(i.name)}</b><br><span class="muted small">${esc(CAT_IDEAS[i.category] || CAT_IDEAS.Other)}</span></div><span class="pill ${statusOf(i)}">${daysLeft(i)}d left</span></div>`).join('')
    : '<p class="empty">No items to prioritise. Add some food first.</p>') + '</div>';
  const cats = [...new Set(a.filter(i => daysLeft(i) <= 7).map(i => i.category))];
  html += `<div class="card"><h3>💡 Suggestions to reduce waste</h3><div class="grid3">` +
    (expired ? `<div class="tip"><b>Buy less, more often</b>You have ${expired} expired item(s). Try buying smaller quantities.</div>` : '') +
    (cats.length ? `<div class="tip"><b>Focus on: ${cats.map(esc).join(', ')}</b>These categories have items near expiry. Plan meals around them.</div>` : '') +
    `<div class="tip"><b>Move to the front</b>Put items expiring soon at eye level in the fridge or pantry.</div>
    <div class="tip"><b>Freeze early</b>Freeze bread, meat and cooked food 1 to 2 days before expiry.</div></div></div>`;
  $('aiBox').innerHTML = html;
}

// ===== 7. ANALYTICS =====
function barChart(rows) {
  const max = Math.max(1, ...rows.flatMap(r => [r.ok, r.bad]));
  return `<div class="bars">${rows.map(r => `<div class="col"><div class="pair"><div class="b g" style="height:${r.ok / max * 100}%" title="${r.ok} consumed"></div><div class="b r" style="height:${r.bad / max * 100}%" title="${r.bad} expired"></div></div><span>${r.label}</span></div>`).join('')}</div>
  <div class="chart-legend"><span>🟩 Consumed before expiry</span><span>🟥 Expired</span></div>`;
}
function renderAnalytics() {
  const expired = items.filter(i => !i.consumedOn && statusOf(i) === 'expired').length;
  const saved = items.filter(i => i.consumedOn && i.consumedOn <= i.expiry);
  const units = saved.reduce((s, i) => s + i.qty, 0), kg = (units * 0.4).toFixed(1);
  $('anStats').innerHTML = [['red', expired, 'Expired items'], ['', saved.length, 'Consumed before expiry'], ['blue', kg + ' kg', 'Estimated waste reduced*'], ['orange', units, 'Units saved']]
    .map(([c, n, l]) => `<div class="stat ${c}"><div class="n">${n}</div><div class="l">${l}</div></div>`).join('') +
    '<p class="muted small" style="grid-column:1/-1">*Estimate: 0.4 kg per unit saved (demo value).</p>';

  const today = todayStr(), days = [];
  for (let n = 6; n >= 0; n--) {
    const d = offset(-n);
    days.push({ label: new Date(d + 'T00:00').toLocaleDateString('en', { weekday: 'short' }),
      ok: items.filter(i => i.consumedOn === d && i.consumedOn <= i.expiry).length, bad: items.filter(i => !i.consumedOn && i.expiry === d).length });
  }
  $('weekChart').innerHTML = barChart(days);
  const weeks = [];
  for (let w = 3; w >= 0; w--) {
    const from = offset(-(w * 7 + 6)), to = offset(-w * 7);
    weeks.push({ label: w === 0 ? 'This wk' : w + 'w ago',
      ok: items.filter(i => i.consumedOn && i.consumedOn >= from && i.consumedOn <= to && i.consumedOn <= i.expiry).length,
      bad: items.filter(i => !i.consumedOn && i.expiry >= from && i.expiry <= to).length });
  }
  $('monthChart').innerHTML = barChart(weeks);
}

// ===== START =====
resetForm();
if (localStorage.getItem(USER)) startApp();
