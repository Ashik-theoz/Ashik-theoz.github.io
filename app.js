(function () {
  'use strict';

  /* ── Always open at the top of the page ──────────────────────
     Browsers restore the previous scroll position on reload, and
     a stale #hash left in the address bar (…/index.html#contact)
     makes the page open partway down. Fresh visits start at the
     top; links arriving from another page on the site keep their
     anchor, so "All projects" still lands on the project list. */
  if ('scrollRestoration' in history) history.scrollRestoration = 'manual';

  var cameFromSite = !!document.referrer &&
      document.referrer.replace(/[^/]*$/, '') === location.href.replace(/[^/]*$/, '');

  if (location.hash && !cameFromSite) {
    history.replaceState(null, '', location.pathname + location.search);
    window.scrollTo(0, 0);
    window.addEventListener('load', function () { window.scrollTo(0, 0); });
  }

  /* ── PFAS solvent-recovery sensitivity (pfas-lca.html only) ── */
  var s = document.getElementById('recov');
  if (s) {
    var ro = document.getElementById('recovOut'),
        out = document.getElementById('redOut'),
        fill = document.getElementById('redFill');

    // anchored on the study range: 80% recovery -> 57%, 95% -> 86%
    function reduction(r) {
      return r <= 80 ? (57 * r / 80) : (57 + (r - 80) * (29 / 15));
    }
    function sync() {
      var r = +s.value, v = reduction(r);
      ro.textContent = r + '%';
      out.textContent = v.toFixed(0);
      fill.style.width = Math.min(v, 100) + '%';
    }
    s.addEventListener('input', sync);
    sync();
  }

  /* ── scroll reveal (all pages) ── */
  var items = document.querySelectorAll('.rv');
  if (!items.length) return;

  if (!('IntersectionObserver' in window) ||
      window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    Array.prototype.forEach.call(items, function (el) { el.classList.add('on'); });
    return;
  }

  var io = new IntersectionObserver(function (entries) {
    entries.forEach(function (e) {
      if (e.isIntersecting) { e.target.classList.add('on'); io.unobserve(e.target); }
    });
  }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });

  Array.prototype.forEach.call(items, function (el) { io.observe(el); });
})();
