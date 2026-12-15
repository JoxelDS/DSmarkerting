(function () {
  var d = document, root = d.documentElement, w = window;
  var hasIO = 'IntersectionObserver' in w;
  var calm = w.matchMedia && w.matchMedia('(prefers-reduced-motion: reduce)').matches;
  function all(sel, el) { return [].slice.call((el || d).querySelectorAll(sel)); }

  /* ---- Language. The other language ships inside the page, so the switch is instant. ---- */
  var lang = root.lang === 'es' ? 'es' : 'en', dicts = {}, urls = {};
  try {
    var here = new URL('.', location.href);
    urls = lang === 'en' ? { en: here.href, es: new URL('es/', here).href } : { es: here.href, en: new URL('../', here).href };
    dicts[lang === 'en' ? 'es' : 'en'] = JSON.parse(d.getElementById('i18n').textContent);
  } catch (e) {}
  function pairs(el) {
    return el.getAttribute('data-ta').split(',').map(function (p) { var i = p.indexOf(':'); return [p.slice(0, i).trim(), p.slice(i + 1).trim()]; });
  }
  function snapshot() {
    var t = { 'meta.title': d.title };
    all('[data-t]').forEach(function (el) { t[el.getAttribute('data-t')] = el.innerHTML; });
    all('[data-ta]').forEach(function (el) { pairs(el).forEach(function (p) { t[p[1]] = el.getAttribute(p[0]); }); });
    var m = d.querySelector('meta[name="description"]'); if (m) t['meta.desc'] = m.content;
    return t;
  }
  function setLang(to, remember) {
    var t = dicts[to];
    if (to === lang || !t) return false;
    if (!dicts[lang]) dicts[lang] = snapshot();
    all('[data-t]').forEach(function (el) { var v = t[el.getAttribute('data-t')]; if (v != null) el.innerHTML = v; });
    all('[data-ta]').forEach(function (el) { pairs(el).forEach(function (p) { if (t[p[1]] != null) el.setAttribute(p[0], t[p[1]]); }); });
    if (t['meta.title']) d.title = t['meta.title'];
    var m = d.querySelector('meta[name="description"]'); if (m && t['meta.desc']) m.content = t['meta.desc'];
    lang = to; root.lang = to;
    var other = to === 'en' ? 'es' : 'en';
    all('[data-lang]').forEach(function (a) { if (urls[other]) a.href = urls[other]; a.hreflang = other; });
    try { history.replaceState(null, '', urls[to] + location.hash); } catch (e) {}
    if (remember) { try { localStorage.setItem('ds-lang', to); } catch (e) {} }
    return true;
  }
  all('[data-lang]').forEach(function (a) {
    a.addEventListener('click', function (e) {
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button) return;
      if (setLang(lang === 'en' ? 'es' : 'en', true)) e.preventDefault();
    });
  });
  /* On the English address only: show Spanish to someone who chose it before, or whose phone is in Spanish. */
  if (lang === 'en') {
    var pref = null;
    try { pref = localStorage.getItem('ds-lang'); } catch (e) {}
    if (pref === 'es' || (!pref && /^es\b/i.test(navigator.language || ''))) setLang('es', false);
  }

  /* ---- Desktop header: a hairline once the page has moved. ---- */
  var top = d.getElementById('top');
  function onScroll() { if (top) top.classList.toggle('is-stuck', w.scrollY > 8); }
  w.addEventListener('scroll', onScroll, { passive: true }); onScroll();

  /* ---- Phone dock: Call, WhatsApp, Plans. It steps aside whenever a main button is already on screen. ---- */
  var dock = d.getElementById('dock');
  if (dock && hasIO) {
    var busy = { 'hero-cta': true };
    var dio = new IntersectionObserver(function (es) {
      es.forEach(function (e) { busy[e.target.id] = e.isIntersecting; });
      var any = false; for (var k in busy) if (busy[k]) any = true;
      dock.classList.toggle('is-up', !any);
    });
    ['hero-cta', 'plan-cards', 'end-cta'].forEach(function (id) { var el = d.getElementById(id); if (el) dio.observe(el); });
  }

  /* ---- Things that play once when they scroll into view (the sample call). ---- */
  var rv = all('.rv');
  if (hasIO && !calm) {
    var rio = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('is-in'); rio.unobserve(e.target); } });
    }, { threshold: 0.35 });
    rv.forEach(function (el) { rio.observe(el); });
  } else rv.forEach(function (el) { el.classList.add('is-in'); });

  /* ---- Sample sites: swipe, tap a type, or let it turn by itself until you touch it. ---- */
  all('[data-shots]').forEach(function (box) {
    var shots = [].slice.call(box.children);
    var tabsBox = d.querySelector('[data-tabs="' + box.getAttribute('data-shots') + '"]');
    var tabs = tabsBox ? all('.tab', tabsBox) : [];
    var cur = 0, auto = !!tabsBox && !calm, timer = null;
    function go(i) {
      var s = shots[i];
      box.scrollTo({ left: s.offsetLeft - (box.clientWidth - s.offsetWidth) / 2, behavior: calm ? 'auto' : 'smooth' });
    }
    function mark(i) {
      cur = i;
      tabs.forEach(function (t, j) { t.setAttribute('aria-pressed', j === i ? 'true' : 'false'); });
      var t = tabs[i];
      if (t && tabsBox.scrollWidth > tabsBox.clientWidth) tabsBox.scrollTo({ left: t.offsetLeft - (tabsBox.clientWidth - t.offsetWidth) / 2, behavior: calm ? 'auto' : 'smooth' });
    }
    function stop() { auto = false; clearInterval(timer); }
    tabs.forEach(function (t, i) { t.addEventListener('click', function () { stop(); go(i); mark(i); }); });
    ['pointerdown', 'touchstart', 'wheel', 'keydown'].forEach(function (ev) { box.addEventListener(ev, stop, { passive: true }); });
    if (!hasIO) return;
    var sio = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) mark(shots.indexOf(e.target)); });
    }, { root: box, threshold: 0.6 });
    shots.forEach(function (s) { sio.observe(s); });
    if (auto) new IntersectionObserver(function (es) {
      clearInterval(timer);
      if (auto && es[0].isIntersecting && box.scrollWidth > box.clientWidth + 8) {
        timer = setInterval(function () { go((cur + 1) % shots.length); }, 3200);
      }
    }, { threshold: 0.6 }).observe(box);
  });
})();
