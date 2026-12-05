/* The full dashboard page. It also shows as the new tab page. */
(function () {
  var U = self.PWU, el = U.el, $ = function (id) { return document.getElementById(id); };
  var PAL = ['var(--s1)', 'var(--s2)', '#8a63c9', '#2a9d8f', '#c94f7c'];
  var TILE_IDS = ['inflation', 'core', 'peso', 'policy_rate', 'gir', 'brent', 'import_cover', 'bop', 'deficit', 'debt'];
  var current = null;

  function clear(n) { while (n.firstChild) n.removeChild(n.firstChild); return n; }

  /* ---------- main render ---------- */
  function render(st) {
    current = st;
    $('status').textContent = st.feed ? U.statusText(st) : 'No data yet.';
    if (!st.feed) return;
    var feed = st.feed, a = self.PW.analyze(feed), v = a.verdict;
    var get = function (id) { return a.ind.find(function (x) { return x.id === id; }) || {}; };

    var take = clear($('take'));
    take.append('Right now yearly inflation is ');
    take.appendChild(el('b', null, U.num(get('inflation').value, 1) + '%'));
    take.append(', one US dollar costs ');
    take.appendChild(el('b', null, U.num(get('peso').value, 2)));
    take.append(' pesos, and the central bank’s dollar reserves cover ');
    take.appendChild(el('b', null, U.num(get('import_cover').value, 1)));
    take.append(' months of imports.');

    var card = $('verdict');
    card.className = 'card verdict band-' + v.band_id;
    $('v-score').textContent = v.score;
    $('v-band').textContent = v.band;
    $('v-meaning').textContent = v.meaning;
    $('v-counts').textContent = 'Of ' + v.n_scored + ' signs that can be measured, ' + v.n_red + ' are in alarm, ' +
      v.n_amber + ' are on watch and ' + v.n_green + ' are calm.';
    var log = (feed.score_log || []).slice().sort(function (p, q) { return p.date < q.date ? -1 : 1; });
    var lt = '';
    if (log.length > 1) {
      var p = log[log.length - 2], q = log[log.length - 1], d = q.score - p.score;
      lt = 'Weekly check on ' + q.date + ': ' + q.score + ', ' + (d === 0 ? 'no change' : (d > 0 ? 'up ' : 'down ') + Math.abs(d)) + ' from ' + p.score + ' on ' + p.date + '.';
    } else if (log.length) {
      lt = 'First weekly check on ' + log[0].date + ' scored ' + log[0].score + '. Each Monday adds a new point.';
    }
    $('v-log').textContent = lt;
    var m = clear($('v-meter'));
    m.appendChild(meter(v));
    document.querySelectorAll('.prep').forEach(function (p) { p.hidden = p.dataset.band !== v.band_id; });

    tiles(a.ind);
    signCards(a.signs);
    events(feed.events || []);
    history(feed.history || []);
    thresholds(a.ind);
    sources(feed, a.ind);
    charts(feed);
    settingsForm(st.settings);
    document.title = 'Peso Watch PH: ' + v.score + ' ' + v.band;
  }

  function meter(v) {
    var m = el('div', { class: 'meter', role: 'img', 'aria-label': 'Score ' + v.score + ' on a scale from calm to crisis' });
    var t = el('div', { class: 'track' });
    v.bands.forEach(function (b, i) {
      var end = i < v.bands.length - 1 ? v.bands[i + 1].min : 100;
      var s = el('div', { class: 'seg band-' + b.id }, b.name);
      s.style.width = (end - b.min) + '%';
      t.appendChild(s);
    });
    m.appendChild(t);
    var mk = el('div', { class: 'mk' });
    mk.style.left = Math.min(99, Math.max(1, v.score)) + '%';
    m.appendChild(mk);
    return m;
  }

  function tiles(ind) {
    var root = clear($('tiles'));
    TILE_IDS.forEach(function (id) {
      var r = ind.find(function (x) { return x.id === id; }); if (!r || r.value == null) return;
      var t = el('div', { class: 'tile lv-' + r.cls });
      var head = el('div', { class: 'tl' }, r.label);
      if (r.level >= 0) head.appendChild(el('span', { class: 'chip' }, r.level_name));
      t.appendChild(head);
      var v = el('div');
      v.appendChild(el('span', { class: 'tn' }, U.num(r.value, r.dp)));
      v.appendChild(el('span', { class: 'tu' }, ' ' + r.unit));
      t.appendChild(v);
      if (r.change != null) {
        var c = U.sgn(r.change, r.dp) + (r.change_pct != null ? ' (' + U.sgn(r.change_pct, 1) + '%)' : '') + ' vs ' + r.prev_label;
        t.appendChild(el('div', { class: 'tc' }, c));
      }
      t.appendChild(el('div', { class: 'tf' }, 'As of ' + r.asof));
      if (r.note) t.appendChild(el('div', { class: 'tnote' }, r.note));
      var s = el('div', { class: 'tf' }, 'Source: ');
      s.appendChild(U.link(r.link, r.source));
      t.appendChild(s);
      root.appendChild(t);
    });
  }

  function signCards(signs) {
    var root = clear($('sign-cards'));
    signs.forEach(function (s) {
      var c = el('article', { class: 'sign lv-' + s.cls });
      var top = el('div', { class: 'st' });
      top.appendChild(el('span', { class: 'dot', 'aria-hidden': 'true' }));
      top.appendChild(el('span', { class: 'badge' }, s.status));
      c.appendChild(top);
      c.appendChild(el('h3', null, s.sign));
      c.appendChild(el('p', { class: 'sw' }, s.why));
      c.appendChild(el('p', { class: 'sr-v' }, s.reading));
      if (s.evidence) c.appendChild(el('p', { class: 'se' }, s.evidence));
      var tp = el('p', { class: 'sf' });
      tp.appendChild(el('b', null, 'Turns red when: '));
      tp.append(s.trigger || '');
      c.appendChild(tp);
      var sp = el('p', { class: 'sf' }, 'Source: ');
      sp.appendChild(U.link(s.link, s.source));
      c.appendChild(sp);
      root.appendChild(c);
    });
  }

  function events(rows) {
    var tb = clear($('events'));
    rows.forEach(function (e) {
      var tr = el('tr');
      tr.appendChild(el('td', null, e.when)); tr.appendChild(el('td', null, e.what)); tr.appendChild(el('td', null, e.why));
      tb.appendChild(tr);
    });
  }

  function history(rows) {
    var root = clear($('hist'));
    rows.forEach(function (h) {
      var c = el('article', { class: 'hc' });
      c.appendChild(el('h3', null, h.episode));
      c.appendChild(el('p', { class: 'muted' }, h.years));
      [['What happened: ', h.what_happened], ['Early signs: ', h.early_signs], ['Compared with now: ', h.compare]].forEach(function (x) {
        var p = el('p'); p.appendChild(el('b', null, x[0])); p.append(x[1] || ''); c.appendChild(p);
      });
      c.appendChild(el('p', { class: 'muted' }, h.confidence));
      root.appendChild(c);
    });
  }

  function thresholds(ind) {
    var tb = clear($('thr'));
    ind.filter(function (r) { return r.gauge; }).forEach(function (r) {
      var tr = el('tr', { class: 'lv-' + r.cls });
      tr.appendChild(el('td', null, r.label));
      var now = el('td');
      now.appendChild(el('span', { class: 'dot' })); now.append(' ' + U.num(r.value, r.dp) + ' ' + r.unit);
      tr.appendChild(now);
      tr.appendChild(el('td', null, String(r.warn)));
      tr.appendChild(el('td', null, String(r.alarm)));
      tr.appendChild(el('td', null, r.dir === 'low' ? 'it is lower' : 'it is higher'));
      tb.appendChild(tr);
    });
  }

  function sources(feed, ind) {
    var ul = clear($('srcs'));
    var seen = {};
    ind.concat(feed.signs || []).forEach(function (r) {
      var u = U.safeUrl(r.link); if (!u || seen[u]) return; seen[u] = 1;
      var li = el('li');
      li.appendChild(U.link(u, r.source || u));
      li.append(' (' + (r.label || r.sign) + ')');
      ul.appendChild(li);
    });
    ul.appendChild(el('li', null, 'Monthly series: PSA (inflation), BSP (peso rate, reserves, policy rate), US EIA (Brent). Feed file made on ' + U.niceDate(feed.generated_at) + '.'));
  }

  /* ---------- charts ---------- */
  function lineChart(node, cfg) {
    var P7 = d3.utcParse('%Y-%m'), P10 = d3.utcParse('%Y-%m-%d');
    var px = function (s) { s = String(s); return s.length <= 7 ? d3.utcDay.offset(P7(s), 14) : P10(s); };
    var w = Math.max(260, node.clientWidth || 320), h = cfg.h || 230;
    var m = { t: 22, r: 48, b: 26, l: 40 };
    var root = d3.select(node); root.selectAll('*').remove();
    var xk = cfg.x || 'month';
    var rows = cfg.rows.map(function (r) { return Object.assign({}, r, { _x: px(r[xk]) }); })
      .filter(function (r) { return r._x; }).sort(function (a, b) { return a._x - b._x; });
    var all = [];
    cfg.series.forEach(function (s) { rows.forEach(function (r) { if (r[s.key] != null) all.push(r[s.key]); }); });
    if (!all.length) { root.append('p').attr('class', 'note').text('No data to chart yet.'); return; }
    var svg = root.append('svg').attr('viewBox', '0 0 ' + w + ' ' + h).attr('width', w).attr('height', h)
      .attr('role', 'img').attr('aria-label', cfg.label);
    var lo = d3.min(all), hi = d3.max(all);
    if (cfg.zero) { lo = 0; hi = hi * 1.1; } else { var pad = (hi - lo) * 0.12 || 1; lo -= pad; hi += pad; }
    if (cfg.ymin != null) lo = cfg.ymin;
    if (cfg.ymax != null) hi = cfg.ymax;
    var x0 = d3.min(rows, function (r) { return r._x; }), x1 = d3.max(rows, function (r) { return r._x; });
    if (+x0 === +x1) { x0 = d3.utcDay.offset(x0, -15); x1 = d3.utcDay.offset(x1, 15); }
    var x = d3.scaleUtc().domain([x0, x1]).range([m.l, w - m.r]);
    var y = d3.scaleLinear().domain([lo, hi]).range([h - m.b, m.t]);
    if (cfg.ymax == null && cfg.ymin == null) y.nice();
    var yfmt = d3.format(cfg.yfmt || '.0f'), yt = y.ticks(5);

    if (cfg.band) {
      svg.append('rect').attr('x', m.l).attr('width', w - m.l - m.r).attr('y', y(cfg.band[1]))
        .attr('height', y(cfg.band[0]) - y(cfg.band[1])).style('fill', 'var(--band)');
      svg.append('text').attr('x', m.l + 4).attr('y', y(cfg.band[1]) - 4).text(cfg.bandLabel || '');
    }
    svg.append('g').selectAll('line').data(yt).join('line').attr('x1', m.l).attr('x2', w - m.r)
      .attr('y1', function (d) { return y(d); }).attr('y2', function (d) { return y(d); }).style('stroke', 'var(--grid)');
    svg.append('g').selectAll('text').data(yt).join('text').attr('x', m.l - 6).attr('text-anchor', 'end')
      .attr('y', function (d) { return y(d) + 4; }).text(function (d) { return yfmt(d); });
    var spanDays = (x1 - x0) / 864e5, nt = Math.max(4, Math.floor((w - m.l - m.r) / 80));
    var xt = spanDays < 120 ? x.ticks(Math.min(nt, 5)) : x.ticks(d3.utcMonth.every(Math.max(1, Math.ceil(spanDays / 30 / nt))));
    var xf = d3.utcFormat(spanDays < 120 ? '%b %d' : '%b %y');
    svg.append('g').selectAll('text').data(xt).join('text').attr('x', function (d) { return x(d); }).attr('y', h - 8)
      .attr('text-anchor', 'middle').text(function (d) { return xf(d); });
    (cfg.hlines || []).forEach(function (hl) {
      svg.append('line').attr('x1', m.l).attr('x2', w - m.r).attr('y1', y(hl.y)).attr('y2', y(hl.y))
        .attr('stroke-dasharray', '4 4').style('stroke', 'var(--ref)');
      svg.append('text').attr('x', w - m.r - 4).attr('y', y(hl.y) - 3).attr('text-anchor', 'end').text(hl.label);
    });
    var vl = cfg.vlines || [];
    vl.forEach(function (v) {
      var vx = x(px(v.date)); if (vx < m.l || vx > w - m.r) return;
      svg.append('line').attr('x1', vx).attr('x2', vx).attr('y1', m.t).attr('y2', h - m.b)
        .attr('stroke-dasharray', '3 3').style('stroke', 'var(--ref)');
    });
    if (cfg.vlabel && vl.length) svg.append('text').attr('x', m.l + 4).attr('y', 12).text(cfg.vlabel);

    cfg.series.forEach(function (s, si) {
      var color = PAL[si % PAL.length];
      var pts = rows.filter(function (r) { return r[s.key] != null; });
      var line = d3.line().x(function (r) { return x(r._x); }).y(function (r) { return y(r[s.key]); });
      svg.append('path').datum(pts).style('fill', 'none').style('stroke', color).attr('stroke-width', 2).attr('stroke-linejoin', 'round').attr('d', line);
      if (pts.length <= 40) {
        svg.append('g').selectAll('circle').data(pts).join('circle').attr('r', 2.6)
          .attr('cx', function (r) { return x(r._x); }).attr('cy', function (r) { return y(r[s.key]); }).style('fill', color);
      }
      var last = pts[pts.length - 1];
      if (last && cfg.series.length === 1) svg.append('text').attr('x', x(last._x) + 6).attr('y', y(last[s.key]) + 4).style('fill', color)
        .text(cfg.endfmt ? cfg.endfmt(last[s.key]) : yfmt(last[s.key]));
    });
    if (cfg.series.length > 1) {
      var lx = m.l + 4;
      cfg.series.forEach(function (s, si) {
        svg.append('rect').attr('x', lx).attr('y', 4).attr('width', 12).attr('height', 3).style('fill', PAL[si % PAL.length]);
        svg.append('text').attr('x', lx + 16).attr('y', 9).text(s.name);
        lx += 16 + s.name.length * 6.2 + 14;
      });
    }
    var tip = root.append('div').attr('class', 'tip').style('display', 'none');
    var cur = svg.append('line').attr('y1', m.t).attr('y2', h - m.b).style('stroke', 'var(--ref)').style('display', 'none');
    var bis = d3.bisector(function (r) { return r._x; }).center;
    var tfmt = d3.utcFormat(String(rows[0][xk]).length <= 7 ? '%b %Y' : '%b %d, %Y');
    var move = function (ev) {
      var mx = d3.pointer(ev, svg.node())[0];
      var r = rows[bis(rows, x.invert(mx))]; if (!r) return;
      var cx = x(r._x);
      cur.attr('x1', cx).attr('x2', cx).style('display', null);
      tip.selectAll('*').remove();
      tip.append('div').text(tfmt(r._x));
      cfg.series.forEach(function (s) {
        if (r[s.key] != null) tip.append('div').text(s.name + ': ' + (cfg.tipfmt ? cfg.tipfmt(r[s.key]) : yfmt(r[s.key])));
      });
      var extra = cfg.tipExtra ? cfg.tipExtra(r) : '';
      if (extra) tip.append('div').text(extra);
      tip.style('display', 'block');
      var tw = tip.node().offsetWidth;
      tip.style('left', Math.max(0, (cx + 12 + tw > w) ? cx - 12 - tw : cx + 12) + 'px').style('top', '4px');
    };
    svg.append('rect').attr('x', m.l).attr('y', m.t).attr('width', w - m.l - m.r).attr('height', h - m.t - m.b)
      .style('fill', 'transparent').on('pointermove', move).on('pointerdown', move)
      .on('pointerleave', function () { tip.style('display', 'none'); cur.style('display', 'none'); });
  }

  function charts(feed) {
    var pol = feed.policy || [];
    lineChart($('c-peso'), {
      label: 'Line chart of the monthly average pesos per US dollar, with BSP rate hikes marked',
      rows: feed.peso || [], series: [{ key: 'avg', name: 'Pesos per US$' }], endfmt: d3.format('.2f'), tipfmt: d3.format('.2f'),
      vlines: pol.filter(function (p) { return p.change_bp > 0; }).map(function (p) { return { date: p.month }; }),
      vlabel: 'Dashed lines: BSP rate hikes',
      tipExtra: function (r) {
        var p = pol.find(function (q) { return q.month === r.month; });
        return p ? 'BSP ' + (p.change_bp > 0 ? 'raised' : 'cut') + ' its rate by ' + Math.abs(p.change_bp) + ' bp to ' + p.rate + '%' : '';
      }
    });
    lineChart($('c-infl'), {
      label: 'Line chart of yearly headline and core inflation against the 2 to 4 percent BSP target',
      rows: feed.inflation || [], series: [{ key: 'headline', name: 'Headline' }, { key: 'core', name: 'Core' }],
      zero: true, tipfmt: function (v) { return d3.format('.1f')(v) + '%'; }, band: [2, 4], bandLabel: 'BSP target 2 to 4%'
    });
    lineChart($('c-gir'), {
      label: 'Line chart of monthly dollar reserves in US$ billion',
      rows: feed.reserves || [], series: [{ key: 'gir_bn', name: 'Reserves' }],
      endfmt: d3.format('.1f'), tipfmt: function (v) { return '$' + d3.format('.1f')(v) + 'B'; }
    });
    lineChart($('c-brent'), {
      label: 'Line chart of the Brent oil price in US dollars a barrel',
      rows: feed.brent || [], x: 'date', series: [{ key: 'price', name: 'Brent' }],
      tipfmt: function (v) { return '$' + d3.format('.2f')(v); }, tipExtra: function (r) { return r.kind || ''; }
    });
    lineChart($('c-score'), {
      label: 'Line chart of the stress score at each weekly check, from 0 to 100',
      rows: feed.score_log || [], x: 'date', series: [{ key: 'score', name: 'Stress score' }], ymin: 0, ymax: 100,
      hlines: (feed.bands || []).filter(function (b) { return b.min > 0; }).map(function (b) { return { y: b.min, label: b.name }; }),
      tipExtra: function (r) { return r.band ? 'Level: ' + r.band : ''; }
    });
  }

  /* ---------- my own price log (stored in this browser) ---------- */
  function today() {
    var d = new Date(), p = function (n) { return String(n).padStart(2, '0'); };
    return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate());
  }
  function getPrices() { return chrome.storage.local.get('prices').then(function (s) { return Array.isArray(s.prices) ? s.prices : []; }); }
  function setPrices(list) { return chrome.storage.local.set({ prices: list }); }
  function newId() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }

  function priceSummary(list) {
    var g = {};
    list.forEach(function (e) {
      var k = String(e.item || '').trim(); if (!k || e.price == null || !e.date) return;
      var key = k.toLowerCase(); if (!g[key]) g[key] = { item: k, rows: [] };
      g[key].rows.push(e);
    });
    return Object.keys(g).sort().map(function (key) {
      var rs = g[key].rows.slice().sort(function (a, b) { return a.date < b.date ? -1 : (a.date > b.date ? 1 : 0); });
      var f = rs[0], l = rs[rs.length - 1], first = Number(f.price), last = Number(l.price);
      var days = (Date.parse(l.date) - Date.parse(f.date)) / 864e5;
      var chg = (rs.length > 1 && first > 0) ? (last - first) / first * 100 : null;
      var pace = (chg != null && days >= 30 && last > 0) ? (Math.pow(last / first, 365 / days) - 1) * 100 : null;
      return { item: g[key].item, rows: rs, n: rs.length, first: first, last: last, chg: chg, pace: pace };
    });
  }

  function renderPrices() {
    return getPrices().then(function (list) {
      var sum = priceSummary(list);
      var pc = clear($('pc'));
      if (!sum.length) { var tr0 = el('tr'); tr0.appendChild(el('td', { colspan: '6', class: 'muted' }, 'No entries yet. Add the first one above.')); pc.appendChild(tr0); }
      sum.forEach(function (r) {
        var tr = el('tr');
        tr.appendChild(el('td', null, r.item));
        tr.appendChild(el('td', null, r.n));
        tr.appendChild(el('td', null, U.num(r.first, 2)));
        tr.appendChild(el('td', null, U.num(r.last, 2)));
        tr.appendChild(el('td', { class: r.chg > 0 ? 'up' : (r.chg < 0 ? 'down' : '') }, r.chg == null ? 'n/a' : U.sgn(r.chg, 1) + '%'));
        tr.appendChild(el('td', null, r.pace == null ? 'needs 30+ days' : U.sgn(r.pace, 1) + '% a year'));
        pc.appendChild(tr);
      });
      var pe = clear($('pe'));
      list.slice().sort(function (a, b) { return a.date < b.date ? 1 : (a.date > b.date ? -1 : 0); }).forEach(function (r) {
        var tr = el('tr');
        tr.appendChild(el('td', null, r.date)); tr.appendChild(el('td', null, r.item)); tr.appendChild(el('td', null, U.num(r.price, 2)));
        var td = el('td'), b = el('button', { type: 'button', class: 'x', 'aria-label': 'Delete ' + r.item + ' on ' + r.date }, '×');
        b.addEventListener('click', function () {
          getPrices().then(function (l) { return setPrices(l.filter(function (x) { return x.id !== r.id; })); });
        });
        td.appendChild(b); tr.appendChild(td); pe.appendChild(tr);
      });
      var multi = sum.filter(function (r) { return r.n > 1; }).slice(0, 5);
      var cm = $('c-mine');
      cm.hidden = !multi.length;
      if (multi.length) {
        var byDate = {};
        multi.forEach(function (s, i) {
          s.rows.forEach(function (e) {
            if (!byDate[e.date]) byDate[e.date] = { date: e.date };
            byDate[e.date]['s' + i] = Math.round(Number(e.price) / s.first * 1000) / 10;
          });
        });
        lineChart(cm, {
          label: 'Line chart of your logged prices, each item set to 100 at its first entry',
          rows: Object.keys(byDate).map(function (k) { return byDate[k]; }), x: 'date',
          series: multi.map(function (s, i) { return { key: 's' + i, name: s.item }; }),
          hlines: [{ y: 100, label: 'First price = 100' }], tipfmt: d3.format('.1f')
        });
      }
    });
  }

  function flash(id, text) { $(id).textContent = text; }

  function wirePrices() {
    var form = $('pf');
    var fld = function (n) { return form.elements.namedItem(n); };
    fld('date').value = today();
    form.addEventListener('submit', function (ev) {
      ev.preventDefault();
      var item = fld('item').value.trim(), raw = fld('price').value, price = Number(raw), date = fld('date').value;
      if (!item || raw === '' || !isFinite(price) || price < 0 || !date) { flash('pf-msg', 'Please fill in the item, a price and a date.'); return; }
      getPrices().then(function (l) {
        l.push({ id: newId(), item: item, price: price, date: date });
        return setPrices(l);
      }).then(function () {
        fld('item').value = ''; fld('price').value = '';
        flash('pf-msg', 'Saved ' + item + ' at ₱' + price.toFixed(2) + '.');
      }, function () { flash('pf-msg', 'That was not saved. Try again.'); });
    });
    $('exp').addEventListener('click', function () {
      getPrices().then(function (l) {
        var q = function (s) { s = String(s); return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
        var csv = 'date,item,price\n' + l.map(function (r) { return [r.date, q(r.item), r.price].join(','); }).join('\n') + '\n';
        download('peso-watch-prices-' + today() + '.csv', csv, 'text/csv');
      });
    });
    $('imp').addEventListener('change', function (ev) {
      var f = ev.target.files && ev.target.files[0]; if (!f) return;
      f.text().then(function (text) {
        var rows = d3.csvParse(text), added = [];
        rows.forEach(function (r) {
          var p = Number(r.price);
          if (r.item && r.date && /^\d{4}-\d{2}-\d{2}$/.test(r.date) && isFinite(p) && p >= 0) added.push({ id: newId(), item: String(r.item).slice(0, 60), price: p, date: r.date });
        });
        return getPrices().then(function (l) {
          var key = function (r) { return r.date + '|' + r.item.toLowerCase() + '|' + r.price; };
          var have = {}; l.forEach(function (r) { have[key(r)] = 1; });
          var fresh = added.filter(function (r) { return !have[key(r)]; });
          return setPrices(l.concat(fresh)).then(function () { flash('pf-msg', 'Imported ' + fresh.length + ' new entries.'); });
        });
      }).catch(function () { flash('pf-msg', 'That file could not be read. It needs columns date, item and price.'); });
      ev.target.value = '';
    });
  }

  function download(name, text, type) {
    var url = URL.createObjectURL(new Blob([text], { type: type }));
    var a = el('a', { href: url, download: name });
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 2000);
  }

  /* ---------- settings ---------- */
  function settingsForm(saved) {
    var f = $('sf'); if (f.dataset.touched) return;
    var s = Object.assign({ feedUrl: self.PW_CONFIG.FEED_URL, notify: true }, saved || {});
    f.elements.feedUrl.value = s.feedUrl;
    f.elements.notify.checked = !!s.notify;
  }
  function wireSettings() {
    var f = $('sf');
    f.addEventListener('input', function () { f.dataset.touched = '1'; });
    f.addEventListener('submit', function (ev) {
      ev.preventDefault();
      var url = f.elements.feedUrl.value.trim();
      if (!/^https:\/\//i.test(url)) { flash('sf-msg', 'The address must start with https://'); return; }
      chrome.storage.local.set({ settings: { feedUrl: url, notify: f.elements.notify.checked } }).then(function () {
        delete f.dataset.touched;
        flash('sf-msg', 'Saved. Checking the feed…');
        return chrome.runtime.sendMessage({ type: 'settings-changed' });
      }).then(function (r) { flash('sf-msg', r && r.error ? 'Saved, but the feed could not be read: ' + r.error : 'Saved. The feed works.'); });
    });
    $('reset').addEventListener('click', function () { f.elements.feedUrl.value = self.PW_CONFIG.FEED_URL; f.dataset.touched = '1'; });
    $('refresh').addEventListener('click', function () {
      flash('sf-msg', 'Checking…');
      U.refreshNow().then(function (r) {
        flash('sf-msg', r && r.origin === 'online' ? 'Up to date.' : 'Could not reach the online feed' + (r && r.error ? ': ' + r.error : '.') + ' Showing the last numbers it had.');
      });
    });
    $('dl').addEventListener('click', function () {
      if (current && current.feed) download('peso-watch-data.json', JSON.stringify(current.feed, null, 1), 'application/json');
    });
  }

  /* ---------- start ---------- */
  function load() { return U.state().then(function (st) {
    if (!st.feed) {
      return fetch(chrome.runtime.getURL('data/fallback.json')).then(function (r) { return r.json(); })
        .then(function (f) { st.feed = f; st.origin = 'bundled'; render(st); U.refreshNow(); });
    }
    render(st);
  }); }

  chrome.storage.onChanged.addListener(function (ch, area) {
    if (area !== 'local') return;
    if (ch.prices) renderPrices();
    if (ch.feed || ch.origin || ch.checkedAt || ch.settings) load();
  });
  var rt;
  window.addEventListener('resize', function () {
    clearTimeout(rt);
    rt = setTimeout(function () { if (current && current.feed) charts(current.feed); renderPrices(); }, 200);
  });

  wirePrices();
  wireSettings();
  load().then(renderPrices);
})();
