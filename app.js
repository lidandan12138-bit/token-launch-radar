const D = window.RADAR;
const $ = (s) => document.querySelector(s);
const money = (n) => n >= 1e9 ? '$' + (n / 1e9).toFixed(2) + 'B'
  : n >= 1e6 ? '$' + (n / 1e6).toFixed(1) + 'M' : '$' + Math.round(n / 1e3) + 'K';
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

let sortKey = 'rank', sortDir = 1, selected = null;

function stats() {
  const total = D.rows.reduce((a, r) => a + r.implied_value_usd, 0);
  const cards = [
    [D.rows.length, 'protocols ranked'],
    [D.watchlist_count + '/' + D.watchlist_count, 'watchlist covered'],
    [money(total), 'combined implied value'],
    [D.as_of, 'snapshot date'],
  ];
  $('#stats').innerHTML = cards.map(([v, l]) =>
    `<div class="stat"><b>${esc(v)}</b><span>${esc(l)}</span></div>`).join('');
}

function fillFilters() {
  const cats = [...new Set(D.rows.map((r) => r.category))].sort();
  $('#cat').innerHTML = '<option value="">All categories</option>' +
    cats.map((c) => `<option>${esc(c)}</option>`).join('');
  const chains = [...new Set(D.rows.flatMap((r) => r.chains))].sort();
  $('#chain').innerHTML = '<option value="">All chains</option>' +
    chains.map((c) => `<option>${esc(c)}</option>`).join('');
}

function visible() {
  const q = $('#q').value.trim().toLowerCase();
  const cat = $('#cat').value, chain = $('#chain').value, tier = $('#tier').value;
  const watchOnly = $('#watchOnly').checked;
  let rows = D.rows.filter((r) =>
    (!q || (r.name + ' ' + r.slug + ' ' + r.category + ' ' + r.chains.join(' ')).toLowerCase().includes(q)) &&
    (!cat || r.category === cat) && (!chain || r.chains.includes(chain)) &&
    (!tier || r.tier === tier) && (!watchOnly || r.watchlist));
  rows.sort((a, b) => {
    const x = a[sortKey], y = b[sortKey];
    const c = typeof x === 'string' ? x.localeCompare(y) : (x ?? -1e18) - (y ?? -1e18);
    return c * sortDir || a.rank - b.rank;
  });
  return rows;
}

function render() {
  const rows = visible();
  $('#count').textContent = rows.length + ' shown';
  $('#board tbody').innerHTML = rows.map((r) => `
    <tr data-slug="${esc(r.slug)}" class="${selected === r.slug ? 'sel' : ''}">
      <td class="rank">${r.rank}</td>
      <td class="name"><span class="tier">${r.tier}</span> ${esc(r.name)}${r.watchlist ? '<span class="badge watch">watchlist</span>' : ''}
        <span class="slug">${esc(r.slug)} · ${r.chains.length} chain${r.chains.length === 1 ? '' : 's'} · ${r.age_years}y no token</span></td>
      <td>${esc(r.category)}</td>
      <td class="num">${money(r.tvl_usd)}</td>
      <td class="num ${r.change_7d == null ? '' : r.change_7d >= 0 ? 'pos' : 'neg'}">${r.change_7d == null ? '—' : (r.change_7d >= 0 ? '+' : '') + r.change_7d.toFixed(1) + '%'}</td>
      <td class="num">${r.multiple.toFixed(2)}×</td>
      <td class="num"><strong>${money(r.implied_value_usd)}</strong></td>
      <td class="num">${r.score}<div class="bar"><i style="width:${r.score}%"></i></div></td>
    </tr>`).join('');
  document.querySelectorAll('#board tbody tr').forEach((tr) =>
    tr.addEventListener('click', () => select(tr.dataset.slug)));
}

function select(slug) {
  selected = slug;
  const r = D.rows.find((x) => x.slug === slug) || D.rows[0];
  $('#detail').innerHTML = `
    <h2>${esc(r.name)}</h2>
    <div class="meta">#${r.rank} · Tier ${r.tier} · ${esc(r.category)}${r.watchlist ? ' · on the house watchlist' : ' · below the $50M floor — found by the radar'}</div>
    <div class="chips">${r.chains.map((c) => `<span class="chip">${esc(c)}</span>`).join('')}</div>
    <dl class="kv">
      <dt>Implied value</dt><dd>${money(r.implied_value_usd)}</dd>
      <dt>TVL</dt><dd>${money(r.tvl_usd)}</dd>
      <dt>Peer multiple (mcap/TVL)</dt><dd>${r.multiple.toFixed(3)}×</dd>
      <dt>7-day TVL change</dt><dd>${r.change_7d == null ? 'unreported' : r.change_7d.toFixed(2) + '%'}</dd>
      <dt>Tracked since</dt><dd>${esc(r.listed_at || 'unknown')} (${r.age_years} years)</dd>
      <dt>Radar score</dt><dd>${r.score}/100</dd>
    </dl>
    <p class="meta">Value check: ${money(r.tvl_usd)} TVL × ${r.multiple.toFixed(2)}× peer multiple,
    adjusted for 7-day growth, ${r.age_years} years with no token recorded and ${r.chains.length}-chain breadth
    gives ${money(r.implied_value_usd)} — the board's claim if a token launched on today's record.</p>
    <h3>Farm plan</h3>
    <ol>${r.farm_steps.map((s) => `<li>${esc(s)}</li>`).join('')}</ol>`;
  render();
}

function traded() {
  $('#tradedGrid').innerHTML = D.traded.slice(0, 12).map((t) => `
    <div class="tcard"><b>${esc(t.name)}</b> <span class="badge">${esc(t.symbol || '')}</span>
    <span>${esc(t.category)} · mcap ${money(t.mcap_usd)} · TVL ${money(t.tvl_usd)} · ratio ${t.ratio.toFixed(2)}×</span></div>`).join('');
}

document.querySelectorAll('th[data-k]').forEach((th) => th.addEventListener('click', () => {
  const k = th.dataset.k;
  if (sortKey === k) sortDir *= -1; else { sortKey = k; sortDir = k === 'name' || k === 'category' ? 1 : -1; }
  if (k === 'rank') sortDir = 1;
  render();
}));
['q', 'cat', 'chain', 'tier', 'watchOnly'].forEach((id) =>
  document.getElementById(id).addEventListener('input', render));

const params = new URLSearchParams(location.search);
stats(); fillFilters(); traded();
if (params.get('q')) $('#q').value = params.get('q');
if (params.get('cat')) $('#cat').value = params.get('cat');
if (params.get('watch')) $('#watchOnly').checked = true;
select(params.get('detail') || D.rows[0].slug);
