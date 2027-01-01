(function () {
  'use strict';

  var theme = 'dark';

  try {
    var raw = localStorage.getItem('skycast_v2_set');
    if (raw) {
      var parsed = JSON.parse(raw);
      if (parsed && (parsed.theme === 'light' || parsed.theme === 'dark')) {
        theme = parsed.theme;
      }
    }
  } catch (e) {
    // ignore storage/parse errors
  }

  document.documentElement.setAttribute('data-theme', theme);
  var meta = document.querySelector('meta[name="theme-color"]');
  if (meta) {
    meta.setAttribute('content', theme === 'light' ? '#dbeafe' : '#0f172a');
  }
})();
