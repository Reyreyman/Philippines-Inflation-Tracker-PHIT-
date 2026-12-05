/* Runs in the background. Fetches the data feed every few hours, sets the badge,
   and sends a notification when the stress level goes up. */
importScripts('lib/config.js', 'lib/score.js');

var C = self.PW_CONFIG;

chrome.runtime.onInstalled.addListener(function () { schedule(); refresh('install'); });
chrome.runtime.onStartup.addListener(function () { schedule(); refresh('startup'); });
chrome.alarms.onAlarm.addListener(function (a) { if (a.name === 'refresh') refresh('alarm'); });

chrome.runtime.onMessage.addListener(function (msg, sender, reply) {
  if (msg && msg.type === 'refresh') { refresh('manual').then(reply); return true; }
  if (msg && msg.type === 'settings-changed') { refresh('settings').then(reply); return true; }
  return false;
});

chrome.notifications.onClicked.addListener(function (id) {
  chrome.tabs.create({ url: chrome.runtime.getURL('dashboard.html') });
  chrome.notifications.clear(id);
});

function schedule() {
  chrome.alarms.create('refresh', { periodInMinutes: C.REFRESH_MINUTES, delayInMinutes: 1 });
}

async function bundled() {
  var r = await fetch(chrome.runtime.getURL('data/fallback.json'));
  return r.json();
}

async function refresh(reason) {
  var st = await chrome.storage.local.get(['feed', 'settings', 'lastBand']);
  var settings = Object.assign({ feedUrl: C.FEED_URL, notify: true }, st.settings || {});
  var feed = st.feed || null, origin = st.feed ? 'saved' : null, error = null;
  try {
    var url = settings.feedUrl + (settings.feedUrl.indexOf('?') < 0 ? '?' : '&') + 't=' + Date.now();
    var res = await fetch(url, { cache: 'no-store' });
    if (!res.ok) throw new Error('The feed answered ' + res.status + '.');
    var f = await res.json();
    if (!self.PW.validFeed(f)) throw new Error('The feed file is not in the right shape.');
    var keepOld = feed && feed.generated_at && f.generated_at && f.generated_at < feed.generated_at;
    if (!keepOld) { feed = f; origin = 'online'; }
  } catch (e) {
    error = String(e && e.message || e);
  }
  if (!feed) {
    try { feed = await bundled(); origin = 'bundled'; } catch (e2) { error = error || String(e2); }
  } else if (origin === 'saved') {
    /* A newer bundled copy wins over an old saved one (after an extension update). */
    try {
      var b = await bundled();
      if (b.generated_at && (!feed.generated_at || b.generated_at > feed.generated_at)) { feed = b; origin = 'bundled'; }
    } catch (e3) { /* keep saved */ }
  }
  var now = new Date().toISOString();
  var out = { feed: feed, origin: origin, checkedAt: now, lastError: error };
  if (error == null) out.lastOkAt = now;
  await chrome.storage.local.set(out);
  if (feed) await badgeAndNotify(feed, settings, st.lastBand);
  return { ok: !!feed, origin: origin, error: error };
}

async function badgeAndNotify(feed, settings, lastBand) {
  var v = self.PW.analyze(feed).verdict;
  var color = C.BAND_COLORS[v.band_id] || '#555555';
  var ageDays = feed.generated_at ? (Date.now() - Date.parse(feed.generated_at)) / 864e5 : null;
  var stale = ageDays != null && ageDays > C.STALE_DAYS;
  await chrome.action.setBadgeText({ text: String(v.score) });
  await chrome.action.setBadgeBackgroundColor({ color: stale ? '#6b6b6b' : color });
  if (chrome.action.setBadgeTextColor) await chrome.action.setBadgeTextColor({ color: '#ffffff' });
  await chrome.action.setTitle({
    title: 'Peso Watch PH: ' + v.score + ' of 100, ' + v.band +
      (stale ? '\nData is ' + Math.round(ageDays) + ' days old.' : '')
  });
  var rank = C.BAND_RANK[v.band_id], before = lastBand ? C.BAND_RANK[lastBand] : null;
  if (settings.notify && before != null && rank != null && rank !== before) {
    var up = rank > before;
    chrome.notifications.create('level-' + Date.now(), {
      type: 'basic', iconUrl: 'icons/icon128.png', priority: up ? 2 : 0,
      title: 'Peso Watch: level went ' + (up ? 'up' : 'down') + ' to ' + v.band,
      message: 'Stress score is now ' + v.score + ' of 100. ' + (v.meaning || '') + ' Click to open the dashboard.'
    });
  }
  await chrome.storage.local.set({ lastBand: v.band_id });
}
