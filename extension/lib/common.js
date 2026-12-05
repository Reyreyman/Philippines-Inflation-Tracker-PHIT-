/* Small helpers shared by the popup and the dashboard page. */
(function () {
  function num(x, dp) { return (x == null || isNaN(Number(x))) ? '…' : Number(x).toFixed(dp == null ? 1 : dp); }
  function sgn(x, dp) {
    if (x == null || isNaN(Number(x))) return '…';
    var s = Number(x).toFixed(dp == null ? 1 : dp);
    return Number(x) > 0 ? '+' + s : s;
  }
  function safeUrl(u) { return (typeof u === 'string' && /^https?:\/\//i.test(u)) ? u : ''; }
  function el(tag, attrs, text) {
    var e = document.createElement(tag);
    if (attrs) Object.keys(attrs).forEach(function (k) {
      if (k === 'class') e.className = attrs[k];
      else if (attrs[k] != null) e.setAttribute(k, attrs[k]);
    });
    if (text != null) e.textContent = String(text);
    return e;
  }
  function link(url, text) {
    var u = safeUrl(url);
    if (!u) return el('span', null, text);
    return el('a', { href: u, target: '_blank', rel: 'noopener noreferrer' }, text);
  }
  function ago(iso) {
    if (!iso) return 'never';
    var s = (Date.now() - Date.parse(iso)) / 1000;
    if (s < 90) return 'just now';
    if (s < 5400) return Math.round(s / 60) + ' min ago';
    if (s < 129600) return Math.round(s / 3600) + ' h ago';
    return Math.round(s / 86400) + ' days ago';
  }
  function niceDate(iso) {
    if (!iso) return 'unknown date';
    var d = new Date(iso);
    return d.toLocaleDateString('en-PH', { year: 'numeric', month: 'short', day: 'numeric' });
  }
  function state() {
    return chrome.storage.local.get(['feed', 'origin', 'checkedAt', 'lastOkAt', 'lastError', 'settings']);
  }
  function refreshNow() { return chrome.runtime.sendMessage({ type: 'refresh' }); }
  function statusText(st) {
    var f = st.feed || {};
    var age = f.generated_at ? (Date.now() - Date.parse(f.generated_at)) / 864e5 : null;
    var parts = ['Numbers from ' + niceDate(f.generated_at) + '.'];
    if (st.origin === 'bundled') parts.push('Using the copy built into the extension, because the online feed could not be reached.');
    else parts.push('Checked online ' + ago(st.lastOkAt || st.checkedAt) + '.');
    if (age != null && age > self.PW_CONFIG.STALE_DAYS) parts.push('These numbers are ' + Math.round(age) + ' days old, so treat them with care.');
    return parts.join(' ');
  }
  self.PWU = { num: num, sgn: sgn, safeUrl: safeUrl, el: el, link: link, ago: ago, niceDate: niceDate, state: state, refreshNow: refreshNow, statusText: statusText };
})();
