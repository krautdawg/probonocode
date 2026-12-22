(function () {
  var root = document.documentElement;
  var btn = document.querySelector('[data-theme-toggle]');

  function currentTheme() {
    return root.dataset.theme || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
  }
  function updateThemeLabel() {
    if (!btn) return;
    var c = currentTheme();
    btn.textContent = c === 'dark' ? 'Light' : 'Dark';
    btn.setAttribute('aria-label', 'Switch to ' + (c === 'dark' ? 'light' : 'dark') + ' colour theme');
  }
  if (btn) {
    btn.addEventListener('click', function () {
      var next = currentTheme() === 'dark' ? 'light' : 'dark';
      root.dataset.theme = next;
      try { localStorage.setItem('pbc-theme', next); } catch (e) {}
      updateThemeLabel();
    });
    updateThemeLabel();
  }

  // Copy-to-clipboard buttons
  document.querySelectorAll('[data-copy]').forEach(function (b) {
    b.addEventListener('click', function () {
      var target = document.querySelector(b.dataset.copy);
      if (!target || !navigator.clipboard) return;
      navigator.clipboard.writeText(target.textContent).then(function () {
        var orig = b.textContent;
        b.textContent = 'Copied';
        setTimeout(function () { b.textContent = orig; }, 1500);
      });
    });
  });

  // Home page interactive quota dispatch matcher
  var homeSlider = document.getElementById('home-quota-slider');
  var homeReadout = document.getElementById('home-quota-val');
  var homeOffers = document.querySelectorAll('[data-offer-cost]');
  if (homeSlider && homeReadout) {
    function syncHomeMatcher() {
      var val = parseInt(homeSlider.value, 10);
      homeReadout.textContent = val + '%';
      homeOffers.forEach(function (item) {
        var req = parseInt(item.getAttribute('data-offer-cost'), 10);
        item.classList.toggle('dimmed', val < req);
      });
    }
    homeSlider.addEventListener('input', syncHomeMatcher);
    syncHomeMatcher();
  }

  // Projects directory filter: quota slider + job type checkboxes
  var list = document.querySelector('[data-rows]');
  if (!list) return;
  var rows = [].slice.call(list.children);
  var q = document.getElementById('quota');
  var out = document.querySelector('[data-qval]');
  var count = document.querySelector('[data-count]');
  var empty = document.querySelector('[data-empty]');
  var costMap = { S: 5, M: 15, L: 35 };

  function checkedValues(name) {
    return [].slice.call(document.querySelectorAll('input[name="' + name + '"]:checked')).map(function (i) {
      return i.value;
    });
  }
  function applyFilters() {
    var left = q ? +q.value : 100;
    var kinds = checkedValues('kind');
    var shown = 0;
    if (out) out.textContent = left + '% remaining';
    rows.forEach(function (r) {
      var rowCost = costMap[r.dataset.size] || 5;
      var matchesKind = !kinds.length || kinds.indexOf(r.dataset.kind) > -1;
      var fits = rowCost <= left && matchesKind;
      r.hidden = !fits;
      if (fits) shown++;
    });
    if (count) {
      count.textContent = 'Showing ' + shown + ' of ' + rows.length + (rows.length === 1 ? ' open issue' : ' open issues') + ' matching your remaining window';
    }
    if (empty) empty.hidden = shown > 0;
  }
  document.querySelectorAll('.filters input, #quota').forEach(function (input) {
    input.addEventListener('input', applyFilters);
  });
  applyFilters();
})();
