(function () {
  var root = document.documentElement;
  var btn = document.querySelector('[data-theme-toggle]');
  var reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');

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

  // Home page interactive quota dispatch matcher + 7-day cycle gauge
  var homeSlider = document.getElementById('home-quota-slider');
  var homeReadout = document.getElementById('home-quota-val');
  var homeGauge = document.getElementById('home-wg-fill');
  var homeTier = document.getElementById('home-quota-tier');
  var homeOffers = document.querySelectorAll('[data-offer-cost]');
  if (homeSlider && homeReadout) {
    function syncHomeMatcher() {
      var val = parseInt(homeSlider.value, 10);
      homeReadout.textContent = val + '%';
      if (homeGauge) {
        homeGauge.style.transform = 'scaleX(' + (Math.min(1, Math.max(0.14, val / 45))).toFixed(3) + ')';
      }
      if (homeTier) {
        if (val >= 25) {
          homeTier.textContent = 'Eligible for multi-checkpoint continuations, fresh implementations, and reviews.';
        } else if (val >= 15) {
          homeTier.textContent = 'Eligible for single-issue implementations and independent pull-request reviews.';
        } else {
          homeTier.textContent = 'Compact window: matched exclusively to fast independent pull-request reviews.';
        }
      }
      homeOffers.forEach(function (item) {
        var req = parseInt(item.getAttribute('data-offer-cost'), 10);
        item.classList.toggle('dimmed', val < req);
      });
    }
    homeSlider.addEventListener('input', syncHomeMatcher);
    syncHomeMatcher();
  }

  // Homepage live Swiss railway backpressure signalling board (scrubbable WAAPI + CSS offset-path)
  var railSvg = document.getElementById('railway-svg');
  if (railSvg) {
    var capBtn = document.getElementById('rail-cap-toggle');
    var sendBtn = document.getElementById('rail-dispatch-once');
    var lamp = document.getElementById('rail-lamp');
    var statusTitle = document.getElementById('rail-status-title');
    var statusNote = document.getElementById('rail-status-note');
    var grpBuild = document.getElementById('rail-group-build');
    var grpReview = document.getElementById('rail-group-review');
    var train = document.getElementById('rail-train');
    var mergeBox = document.getElementById('rail-merge-box');

    var atCap = false;
    var userPinned = false;
    var inView = true;
    var trainAnim = null;

    function applyRailState(capState) {
      atCap = capState;
      railSvg.classList.toggle('at-cap', atCap);
      if (lamp) lamp.classList.toggle('at-cap', atCap);
      if (grpBuild) {
        grpBuild.classList.toggle('is-active', !atCap);
        grpBuild.classList.toggle('is-standby', atCap);
      }
      if (grpReview) {
        grpReview.classList.toggle('is-active', atCap);
        grpReview.classList.toggle('is-standby', !atCap);
      }
      if (statusTitle && statusNote) {
        if (atCap) {
          statusTitle.textContent = '2 of 2 PR bays occupied — Diverted to review track';
          statusNote.textContent = 'New builds pause; donors audit the 2 open PRs until staff merges.';
        } else {
          statusTitle.textContent = '1 of 2 PR bays occupied — Build track active';
          statusNote.textContent = 'New donor sessions route into PR Bay 2.';
        }
      }
      if (capBtn) {
        capBtn.setAttribute('aria-pressed', atCap ? 'true' : 'false');
        capBtn.textContent = atCap ? 'Merge 1 PR (reopen build track)' : 'Simulate reaching 2/2 PR cap';
      }
    }

    function runSingleDispatch(onDone) {
      if (reducedMotionQuery.matches || !train || typeof train.animate !== 'function') {
        if (onDone) onDone();
        return;
      }
      if (trainAnim) {
        try { trainAnim.cancel(); } catch (e) {}
      }
      trainAnim = train.animate([
        { offsetDistance: '0%', opacity: 0, offset: 0 },
        { offsetDistance: '4%', opacity: 1, offset: 0.08 },
        { offsetDistance: '96%', opacity: 1, offset: 0.90 },
        { offsetDistance: '100%', opacity: 0, offset: 1 }
      ], {
        duration: 760,
        easing: 'cubic-bezier(0.76, 0, 0.24, 1)',
        fill: 'forwards'
      });
      trainAnim.onfinish = function () {
        trainAnim = null;
        if (mergeBox && !reducedMotionQuery.matches && typeof mergeBox.animate === 'function') {
          mergeBox.animate([
            { transform: 'scale(1)' },
            { transform: 'scale(1.032)' },
            { transform: 'scale(1)' }
          ], { duration: 200, easing: 'cubic-bezier(0.16, 1, 0.3, 1)' });
        }
        if (onDone) onDone();
      };
    }

    var autoTimer = null;
    function scheduleAutoLoop() {
      if (autoTimer) clearTimeout(autoTimer);
      if (userPinned || reducedMotionQuery.matches || document.hidden || !inView) return;
      autoTimer = setTimeout(function () {
        if (userPinned || reducedMotionQuery.matches || document.hidden || !inView) return;
        runSingleDispatch(function () {
          if (!userPinned) {
            setTimeout(function () {
              if (!userPinned) applyRailState(!atCap);
              scheduleAutoLoop();
            }, 600);
          }
        });
      }, 1400);
    }

    if ('IntersectionObserver' in window) {
      var io = new IntersectionObserver(function (entries) {
        inView = entries[0] && entries[0].isIntersecting;
        if (inView) scheduleAutoLoop();
      }, { threshold: 0.25 });
      io.observe(railSvg);
    }
    document.addEventListener('visibilitychange', function () {
      if (!document.hidden && inView) scheduleAutoLoop();
    });

    if (capBtn) {
      capBtn.addEventListener('click', function () {
        userPinned = true;
        if (autoTimer) clearTimeout(autoTimer);
        applyRailState(!atCap);
        runSingleDispatch();
      });
    }
    if (sendBtn) {
      sendBtn.addEventListener('click', function () {
        userPinned = true;
        if (autoTimer) clearTimeout(autoTimer);
        runSingleDispatch();
      });
    }

    applyRailState(false);
    scheduleAutoLoop();
  }

  // How-it-works interactive trust-boundary wire inspector
  var trustBtns = document.querySelectorAll('[data-trust-filter]');
  if (trustBtns.length) {
    var wireGh = document.getElementById('trust-wire-github');
    var wireIdx = document.getElementById('trust-wire-index');
    var trustNote = document.getElementById('trust-path-note');
    trustBtns.forEach(function (b) {
      b.addEventListener('click', function () {
        var mode = b.getAttribute('data-trust-filter');
        trustBtns.forEach(function (x) {
          x.setAttribute('aria-pressed', x === b ? 'true' : 'false');
        });
        if (wireGh) wireGh.classList.toggle('is-dimmed', mode === 'index');
        if (wireIdx) wireIdx.classList.toggle('is-dimmed', mode === 'github');
        if (trustNote) {
          if (mode === 'index') {
            trustNote.textContent = 'Anonymous read-only GET to api.probonocode.org — zero credentials or usage stats sent.';
          } else if (mode === 'github') {
            trustNote.textContent = 'Direct HTTPS calls from your machine to api.github.com signed by your local gh auth token.';
          } else {
            trustNote.textContent = 'AI plan keys and GitHub tokens stay inside your workstation.';
          }
        }
      });
    });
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
