/* Stress score, worked out the same way as the Claude dashboard.
   Each measured sign scores 0 (calm), 1 (watch) or 2 (alarm).
   Score = points / most points possible x 100. */
(function () {
  var NAMES = { '-2': 'Not tracked', '-1': 'For context', '0': 'Calm', '1': 'Watch', '2': 'Alarm' };
  var CLS = { '-2': 'na', '-1': 'info', '0': 'ok', '1': 'watch', '2': 'alarm' };

  function rd(x, dp) { return (x == null || isNaN(x)) ? null : Math.round(x * Math.pow(10, dp)) / Math.pow(10, dp); }
  function byMonth(a, k) {
    return (a || []).filter(function (r) { return r[k] != null; })
      .sort(function (p, q) { return p.month < q.month ? -1 : (p.month > q.month ? 1 : 0); });
  }

  function readings(feed) {
    var indicators = feed.indicators || [];
    var infl = byMonth(feed.inflation, 'headline'), pes = byMonth(feed.peso, 'avg'), gir = byMonth(feed.reserves, 'gir_bn');
    var get = function (id) { var r = indicators.find(function (x) { return x.id === id; }); return r ? r.value : null; };
    var derived = {};
    var streak = 0;
    for (var i = infl.length - 1; i > 0; i--) { if (infl[i].headline > infl[i - 1].headline) streak++; else break; }
    if (infl.length) derived.infl_streak = streak;
    if (pes.length > 3) { var a = pes[pes.length - 1].avg, b = pes[pes.length - 4].avg; derived.peso_3m = (a - b) / b * 100; }
    if (gir.length) {
      var peak = Math.max.apply(null, gir.slice(-13).map(function (r) { return r.gir_bn; }));
      derived.gir_drop = (peak - gir[gir.length - 1].gir_bn) / peak * 100;
    }
    if (get('policy_rate') != null && get('inflation') != null) derived.real_rate = get('policy_rate') - get('inflation');
    return indicators.map(function (r) {
      var dp = r.dp == null ? 1 : r.dp;
      var v = r.derived ? (derived[r.id] != null ? derived[r.id] : null) : r.value;
      v = rd(v, dp);
      var lv = -1;
      if (r.warn != null) {
        if (v == null) lv = -2;
        else if (r.dir === 'low') lv = v <= r.alarm ? 2 : (v < r.warn ? 1 : 0);
        else lv = v >= r.alarm ? 2 : (v >= r.warn ? 1 : 0);
      }
      var prev = r.prev == null ? null : r.prev;
      var change = (v != null && prev != null) ? rd(v - prev, dp) : null;
      var pct = (r.show_pct && v != null && prev != null && prev > 0 && v > 0) ? rd((v - prev) / prev * 100, 1) : null;
      return Object.assign({}, r, { value: v, level: lv, level_name: NAMES[String(lv)], cls: CLS[String(lv)], change: change, change_pct: pct, dp: dp });
    });
  }

  function signs(feed, ind) {
    var manual = { ok: 0, watch: 1, alarm: 2, unknown: -2 };
    var rows = (feed.signs || []).map(function (s) {
      var i = ind.find(function (x) { return x.id === s.indicator; });
      var level = -2;
      if (s.manual_status && manual[s.manual_status] != null) level = manual[s.manual_status];
      else if (i) level = i.level;
      var reading = s.reading_text ? s.reading_text : ((i && i.value != null) ? Number(i.value).toFixed(i.dp) + ' ' + i.unit : 'No reading');
      return {
        n: s.n, sign: s.sign, why: s.why, level: level, cls: CLS[String(level)],
        status: s.status_label ? s.status_label : NAMES[String(level)],
        reading: reading, evidence: s.evidence, trigger: s.trigger, source: s.source, link: s.link, manual: !!s.manual_status
      };
    });
    rows.sort(function (a, b) {
      var x = a.level === -2 ? -9 : a.level, y = b.level === -2 ? -9 : b.level;
      return (y - x) || (a.n - b.n);
    });
    return rows;
  }

  function verdict(feed, ind, sg) {
    var lv = [];
    ind.forEach(function (r) { if (r.gauge && r.level >= 0) lv.push(r.level); });
    sg.forEach(function (s) { if (s.manual && s.level >= 0) lv.push(s.level); });
    var n = lv.length, sum = lv.reduce(function (p, q) { return p + q; }, 0);
    var score = n ? Math.round(sum / (2 * n) * 100) : 0;
    var bands = (feed.bands || []).slice().sort(function (p, q) { return p.min - q.min; });
    var band = bands[0] || { id: 'calm', name: 'Calm', tone: 'ok', meaning: '' };
    bands.forEach(function (b) { if (score >= b.min) band = b; });
    return {
      score: score, band: band.name, band_id: band.id, tone: band.tone, meaning: band.meaning, n_scored: n,
      n_red: lv.filter(function (x) { return x === 2; }).length,
      n_amber: lv.filter(function (x) { return x === 1; }).length,
      n_green: lv.filter(function (x) { return x === 0; }).length,
      bands: bands
    };
  }

  function analyze(feed) {
    var ind = readings(feed), sg = signs(feed, ind);
    return { ind: ind, signs: sg, verdict: verdict(feed, ind, sg) };
  }

  function validFeed(f) {
    return !!(f && typeof f === 'object' && Array.isArray(f.indicators) && f.indicators.length &&
      Array.isArray(f.bands) && f.bands.length && Array.isArray(f.signs));
  }

  self.PW = { analyze: analyze, validFeed: validFeed, NAMES: NAMES, CLS: CLS };
})();
