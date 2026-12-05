/* Settings that ship with the extension. The feed URL can be changed on the dashboard page. */
self.PW_CONFIG = {
  FEED_URL: 'https://raw.githubusercontent.com/Reyreyman/Philippines-Inflation-Tracker-PHIT-/main/data.json',
  REFRESH_MINUTES: 360,
  STALE_DAYS: 14,
  BAND_COLORS: { calm: '#2e7d32', watch: '#b26a00', warning: '#c62828', crisis: '#7f0000' },
  BAND_RANK: { calm: 0, watch: 1, warning: 2, crisis: 3 }
};
