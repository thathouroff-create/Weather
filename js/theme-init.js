(function () {
  'use strict';

  var theme = 'dark';
  var hasStored = false;

  try {
    var raw = localStorage.getItem('skycast_v2_set');
    if (raw) {
      var parsed = JSON.parse(raw);
      if (parsed && (parsed.theme === 'light' || parsed.theme === 'dark')) {
        theme = parsed.theme;
        hasStored = true;
      }
    }
  } catch (e) {
    // ignore storage/parse errors
  }

  if (!hasStored) {
    try {
      if (window.matchMedia && window.matchMedia('(prefers-color-scheme: light)').matches) {
        theme = 'light';
      }
    } catch (e) {
      // ignore matchMedia errors
    }
  }

  document.documentElement.setAttribute('data-theme', theme);
  var meta = document.querySelector('meta[name="theme-color"]');
  if (meta) {
    meta.setAttribute('content', theme === 'light' ? '#dbeafe' : '#0f172a');
  }
})();
