/* The small window that opens from the toolbar icon. */
(function () {
  var U = self.PWU, el = U.el;
  var POP_IDS = ['inflation', 'peso', 'policy_rate', 'gir'];

  function render(st) {
    var app = document.getElementById('app');
    app.textContent = '';
    if (!st.feed) {
      app.appendChild(el('p', { class: 'empty' }, 'No data yet. Press Refresh.'));
      app.appendChild(actions());
      return;
    }
    var a = self.PW.analyze(st.feed), v = a.verdict;
    var top = el('div', { class: 'top' });
    top.appendChild(el('p', { class: 'brand' }, 'Peso Watch PH · stress level'));
    app.appendChild(top);

    var head = el('div', { class: 'head band-' + v.band_id });
    var sc = el('p', { class: 'score' }, v.score);
    sc.appendChild(el('small', null, ' / 100'));
    head.appendChild(sc);
    head.appendChild(el('p', { class: 'band' }, v.band));
    app.appendChild(head);

    app.appendChild(meter(v));
    app.appendChild(el('p', { class: 'meaning' }, v.meaning));

    var nums = el('div', { class: 'nums' });
    POP_IDS.forEach(function (id) {
      var r = a.ind.find(function (x) { return x.id === id; }); if (!r) return;
      var n = el('div', { class: 'n lv-' + r.cls, title: r.label + ', as of ' + r.asof });
      n.appendChild(el('div', { class: 'l' }, r.label));
      var vv = el('div', { class: 'v' }, U.num(r.value, r.dp));
      vv.appendChild(el('span', { class: 'u' }, ' ' + r.unit));
      n.appendChild(vv);
      nums.appendChild(n);
    });
    app.appendChild(nums);

    app.appendChild(el('h2', null, 'Signs to watch'));
    var ul = el('ul', { class: 'signs' });
    var worst = a.signs.filter(function (s) { return s.level >= 1; }).slice(0, 4);
    if (!worst.length) worst = a.signs.slice(0, 3);
    worst.forEach(function (s) {
      var li = el('li', { class: 'lv-' + s.cls, title: s.evidence || '' });
      li.appendChild(el('span', { class: 'dot', 'aria-hidden': 'true' }));
      li.appendChild(el('span', null, s.sign));
      li.appendChild(el('span', { class: 'st' }, s.status));
      ul.appendChild(li);
    });
    app.appendChild(ul);

    app.appendChild(el('p', { class: 'status' }, U.statusText(st)));
    app.appendChild(actions());
    if (st.lastError && st.origin !== 'online') app.appendChild(el('p', { class: 'err' }, 'Last online check failed: ' + st.lastError));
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

  function actions() {
    var row = el('div', { class: 'actions' });
    var open = el('button', { class: 'btn', type: 'button' }, 'Open dashboard');
    open.addEventListener('click', function () {
      chrome.tabs.create({ url: chrome.runtime.getURL('dashboard.html') });
      window.close();
    });
    var ref = el('button', { class: 'btn ghost', type: 'button' }, 'Refresh');
    ref.addEventListener('click', function () {
      ref.disabled = true; ref.textContent = 'Checking…';
      U.refreshNow().then(load, load);
    });
    row.appendChild(open); row.appendChild(ref);
    return row;
  }

  function load() { U.state().then(render); }
  load();
})();
