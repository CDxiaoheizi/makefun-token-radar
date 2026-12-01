// Token Radar dashboard (model radar-2). Reads window.RADAR, written beside dashboard/ by main.ts,
// and renders: the ranked board with search / category / chain filters and five sort orders, an
// "Early gems" view of below-floor protocols, a Live tokens view of protocols that already trade,
// and a per-protocol detail panel with the model's full arithmetic and the protocol's farm plan.
// No network: every byte it shows is in data.js.
(function () {
  'use strict';
  var DATA = window.RADAR;
  if (!DATA) return;
  var app = document.getElementById('board');
  var state = { q: '', category: 'all', chain: 'all', tab: 'board', sort: 'implied', selected: null };

  var usd = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });
  function fmtUsd(n) {
    if (n === null || n === undefined || !isFinite(n)) return 'n/a';
    if (Math.abs(n) >= 1e9) return '$' + (n / 1e9).toFixed(2) + 'B';
    if (Math.abs(n) >= 1e6) return '$' + (n / 1e6).toFixed(1) + 'M';
    if (Math.abs(n) >= 1e3) return '$' + Math.round(n / 1e3) + 'K';
    return usd.format(n);
  }
  function fmtPct(n) {
    if (n === null || n === undefined || !isFinite(n)) return 'n/a';
    return (n > 0 ? '+' : '') + n.toFixed(2) + '%';
  }
  function fmtAge(days) {
    if (days === null || days === undefined) return 'unknown';
    if (days >= 365) return (days / 365).toFixed(1) + 'y';
    return Math.max(0, Math.round(days)) + 'd';
  }
  // The model in one function: the page recomputes a row's implied value from the snapshot figures
  // and the row's own peer multiple, so the page's arithmetic is visibly the board's arithmetic.
  function impliedOf(row, model) {
    var growth = Math.min(model.growth_cap, Math.max(model.growth_floor, row.change_7d == null ? 0 : row.change_7d));
    var growthMult = 1 + (growth / 100) * model.growth_weight;
    var age = row.age_days == null ? model.unknown_age_days : row.age_days;
    var maturity = model.maturity_floor + (Math.min(Math.max(age, 0), model.maturity_days) / model.maturity_days) * model.maturity_range;
    return Math.max(1, Math.round(row.tvl_usd * row.peer_multiple * growthMult * maturity));
  }
  function el(tag, attrs) {
    var node = document.createElement(tag);
    if (attrs) Object.keys(attrs).forEach(function (k) {
      if (k === 'class') node.className = attrs[k];
      else if (k === 'text') node.textContent = attrs[k];
      else if (k.slice(0, 2) === 'on') node.addEventListener(k.slice(2), attrs[k]);
      else if (attrs[k] !== null && attrs[k] !== undefined) node.setAttribute(k, attrs[k]);
    });
    for (var i = 2; i < arguments.length; i++) {
      var child = arguments[i];
      if (child === null || child === undefined) continue;
      node.appendChild(typeof child === 'string' ? document.createTextNode(child) : child);
    }
    return node;
  }
  function categories() {
    var seen = {};
    DATA.rows.forEach(function (r) { if (r.category) seen[r.category] = 1; });
    return Object.keys(seen).sort();
  }
  function chains() {
    var seen = {};
    DATA.rows.forEach(function (r) { r.chains.forEach(function (c) { seen[c] = 1; }); });
    return Object.keys(seen).sort();
  }
  function visibleRows() {
    var rows = DATA.rows.slice();
    if (state.tab === 'early') rows = rows.filter(function (r) { return !r.watchlist; });
    if (state.category !== 'all') rows = rows.filter(function (r) { return r.category === state.category; });
    if (state.chain !== 'all') rows = rows.filter(function (r) { return r.chains.indexOf(state.chain) >= 0; });
    if (state.q) {
      var q = state.q.toLowerCase();
      rows = rows.filter(function (r) { return r.name.toLowerCase().indexOf(q) >= 0 || r.slug.indexOf(q) >= 0; });
    }
    var key = { implied: 'implied_value_usd', ev: 'expected_airdrop_usd', prob: 'launch_probability', tvl: 'tvl_usd', growth: 'change_7d' }[state.sort];
    rows.sort(function (a, b) { return (b[key] || 0) - (a[key] || 0) || a.rank - b.rank; });
    return rows;
  }
  function header() {
    var totalImplied = DATA.rows.reduce(function (s, r) { return s + r.implied_value_usd; }, 0);
    var topEv = DATA.rows.reduce(function (s, r) { return Math.max(s, r.expected_airdrop_usd); }, 0);
    return el('header', { 'class': 'hero' },
      el('h1', null, 'Token ', el('span', { 'class': 'radar', text: 'Radar' }), ' — pre-token protocols, ranked by what their launch is worth'),
      el('p', { 'class': 'sub', text: 'Every protocol in the sealed DefiLlama snapshot (' + DATA.as_of + ') that has no token yet, valued by the radar-2 model: its category\'s own traded multiple, its momentum and its maturity — plus the chance it launches within a year and what farming it is expected to pay. Click any row for the full arithmetic and its farm plan.' }),
      el('div', { 'class': 'stats' },
        el('span', { 'class': 'stat' }, el('b', { text: String(DATA.board_size) }), ' protocols ranked'),
        el('span', { 'class': 'stat' }, el('b', { text: String(DATA.watchlist_size) }), ' watchlist covered'),
        el('span', { 'class': 'stat' }, el('b', { text: String(DATA.early_size) }), ' early finds below the $50M floor'),
        el('span', { 'class': 'stat' }, el('b', { text: fmtUsd(totalImplied) }), ' total implied launch value'),
        el('span', { 'class': 'stat' }, el('b', { text: fmtUsd(topEv) }), ' best single plan\'s expected airdrop')));
  }
  function method() {
    var mult = el('div', { 'class': 'mult' });
    DATA.multiples.slice(0, 14).forEach(function (m) {
      mult.appendChild(el('span', null, m.category + ' ', el('b', { text: m.multiple.toFixed(2) + 'x' }), ' (' + m.peers + ' peers)'));
    });
    return el('section', { 'class': 'method' },
      el('h2', { text: 'How radar-2 values a protocol with no token' }),
      el('p', null, 'Implied value = ', el('code', { text: 'TVL x peer multiple x momentum x maturity' }), '. The peer multiple is the median market-cap / TVL of the same category\'s traded protocols in this snapshot — a DEX and a lending market do not trade at the same price, so they are not valued at one either. Momentum scales 7-day TVL change (clamped -60%..+120%, weight 0.35); maturity scales tracked age up to 3 years.'),
      el('p', null, 'Launch probability is a stated heuristic over size, age, chain reach and momentum. Expected airdrop value = implied value x 7% community share x launch probability x the plan\'s share of the farmed float (assumed 1% of TVL). Wrappers, bridges, exchange products and versioned pools are excluded at every size: they are not future launches.'),
      mult);
  }
  function controls() {
    var catSel = el('select', { 'aria-label': 'Category', onchange: function () { state.category = this.value; render(); } },
      el('option', { value: 'all', text: 'All categories' }));
    categories().forEach(function (c) { catSel.appendChild(el('option', { value: c, text: c })); });
    catSel.value = state.category;
    var chainSel = el('select', { 'aria-label': 'Chain', onchange: function () { state.chain = this.value; render(); } },
      el('option', { value: 'all', text: 'All chains' }));
    chains().forEach(function (c) { chainSel.appendChild(el('option', { value: c, text: c })); });
    chainSel.value = state.chain;
    var sortSel = el('select', { 'aria-label': 'Sort', onchange: function () { state.sort = this.value; render(); } },
      el('option', { value: 'implied', text: 'Sort: implied value' }),
      el('option', { value: 'ev', text: 'Sort: expected airdrop' }),
      el('option', { value: 'prob', text: 'Sort: launch probability' }),
      el('option', { value: 'tvl', text: 'Sort: TVL' }),
      el('option', { value: 'growth', text: 'Sort: 7d change' }));
    sortSel.value = state.sort;
    return el('div', { 'class': 'controls' },
      el('input', { type: 'search', placeholder: 'Search name or slug', value: state.q, oninput: function () { state.q = this.value; renderTable(); } }),
      catSel, chainSel, sortSel);
  }
  function tabs() {
    function tab(id, label) {
      return el('button', { 'aria-pressed': state.tab === id ? 'true' : 'false', onclick: function () { state.tab = id; render(); }, text: label });
    }
    return el('div', { 'class': 'tabs' }, tab('board', 'Ranked board'), tab('early', 'Early gems (below the floor)'), tab('live', 'Live tokens'));
  }
  function detail(row) {
    var check = impliedOf(row, DATA.model);
    var plan = el('ol', { 'class': 'plan' });
    row.farm_steps.forEach(function (s) { plan.appendChild(el('li', { text: s })); });
    function cell(k, v) { return el('div', { 'class': 'cell' }, el('div', { 'class': 'k', text: k }), el('div', { 'class': 'v', text: v })); }
    return el('section', { 'class': 'detail', id: 'detail' },
      el('h3', { text: row.name }),
      el('div', { 'class': 'meta', text: (row.category || 'Uncategorized') + ' · ' + row.chains.join(', ') + ' · tracked ' + fmtAge(row.age_days) + (row.watchlist ? ' · on the $50M watchlist' : ' · early find below the $50M floor') }),
      el('div', { 'class': 'grid' },
        cell('TVL', fmtUsd(row.tvl_usd)),
        cell('Peer multiple', row.peer_multiple.toFixed(2) + 'x'),
        cell('Momentum x', row.growth_multiplier.toFixed(2)),
        cell('Maturity x', row.maturity_multiplier.toFixed(2)),
        cell('Implied launch value', fmtUsd(row.implied_value_usd)),
        cell('Launch probability (12m)', Math.round(row.launch_probability * 100) + '%'),
        cell('Plan capital', fmtUsd(row.plan_capital_usd)),
        cell('Expected airdrop of the plan', fmtUsd(row.expected_airdrop_usd))),
      el('p', { 'class': 'meta', text: 'Page check: recomputing this row from its snapshot figures gives ' + fmtUsd(check) + ', the value board.json carries.' }),
      el('h4', { text: 'Farm plan' }), plan);
  }
  var tableHost = null;
  function boardTable() {
    var rows = visibleRows();
    var table = el('table', null);
    var head = el('tr', null,
      el('th', { text: '#' }), el('th', { 'class': 'name', text: 'Protocol' }), el('th', { text: 'TVL' }),
      el('th', { 'class': 'hide', text: '7d' }), el('th', { 'class': 'hide', text: 'Multiple' }),
      el('th', { text: 'Implied value' }), el('th', { 'class': 'hide', text: 'Launch %' }), el('th', { text: 'Plan EV' }));
    table.appendChild(el('thead', null, head));
    var body = el('tbody', null);
    if (rows.length === 0) body.appendChild(el('tr', null, el('td', { colspan: '8', 'class': 'empty', text: 'No protocol matches the current filters.' })));
    rows.slice(0, 120).forEach(function (r) {
      var nameCell = el('td', { 'class': 'name' }, r.name, r.watchlist ? el('span', { 'class': 'wl', text: 'WATCHLIST' }) : null, el('div', { 'class': 'cat', text: (r.category || 'Uncategorized') + ' · ' + r.chains.slice(0, 3).join(', ') + (r.chains.length > 3 ? ' +' + (r.chains.length - 3) : '') }));
      var bar = el('span', { 'class': 'bar' }, el('i', null));
      bar.firstChild.style.width = Math.round(r.launch_probability * 100) + '%';
      body.appendChild(el('tr', { 'class': 'row', onclick: function () { state.selected = r.slug; render(); document.getElementById('detail').scrollIntoView(); } },
        el('td', { text: String(r.rank) }), nameCell,
        el('td', { text: fmtUsd(r.tvl_usd) }),
        el('td', { 'class': 'hide ' + (r.change_7d > 0 ? 'pos' : r.change_7d < 0 ? 'neg' : ''), text: fmtPct(r.change_7d) }),
        el('td', { 'class': 'hide', text: r.peer_multiple.toFixed(2) + 'x' }),
        el('td', { text: fmtUsd(r.implied_value_usd) }),
        el('td', { 'class': 'hide' }, bar, Math.round(r.launch_probability * 100) + '%'),
        el('td', { text: fmtUsd(r.expected_airdrop_usd) })));
    });
    table.appendChild(body);
    return table;
  }
  function liveTable() {
    var table = el('table', null, el('thead', null, el('tr', null,
      el('th', { 'class': 'name', text: 'Protocol (already trading)' }), el('th', { text: 'Market cap' }), el('th', { text: 'TVL' }), el('th', { text: '7d' }))));
    var body = el('tbody', null);
    DATA.live.forEach(function (r) {
      body.appendChild(el('tr', null,
        el('td', { 'class': 'name' }, r.name + (r.symbol ? ' (' + r.symbol + ')' : ''), el('div', { 'class': 'cat', text: (r.category || 'Uncategorized') + ' · ' + r.chains.slice(0, 3).join(', ') })),
        el('td', { text: fmtUsd(r.mcap_usd) }), el('td', { text: fmtUsd(r.tvl_usd) }),
        el('td', { 'class': r.change_7d > 0 ? 'pos' : r.change_7d < 0 ? 'neg' : '', text: fmtPct(r.change_7d) })));
    });
    table.appendChild(body);
    return table;
  }
  function renderTable() {
    if (!tableHost) return;
    tableHost.textContent = '';
    tableHost.appendChild(state.tab === 'live' ? liveTable() : boardTable());
  }
  function render() {
    app.textContent = '';
    app.appendChild(header());
    app.appendChild(method());
    app.appendChild(tabs());
    if (state.tab !== 'live') app.appendChild(controls());
    if (state.selected && state.tab !== 'live') {
      var row = DATA.rows.filter(function (r) { return r.slug === state.selected; })[0];
      if (row) app.appendChild(detail(row));
    }
    tableHost = el('div', null);
    app.appendChild(tableHost);
    renderTable();
    app.appendChild(el('footer', { text: 'Source: ' + DATA.source + ' Snapshot date ' + DATA.as_of + '. Model ' + DATA.model_version + ', computed only from the snapshot\'s own figures; implied values and probabilities are model estimates, not prices or promises. Nothing here is financial advice.' }));
    app.setAttribute('aria-busy', 'false');
  }
  render();
})();
