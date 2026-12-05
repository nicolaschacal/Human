// Selector de idioma de las páginas legales: ?lang=es|en, luego la elección guardada, luego el idioma del navegador. Inglés por defecto.
(function () {
  var q = new URLSearchParams(location.search).get('lang');
  var saved; try { saved = localStorage.getItem('humaia.legal.lang'); } catch (e) {}
  var nav = (navigator.language || 'en').slice(0, 2);
  var pick = q || saved || (nav === 'es' ? 'es' : 'en');
  function set(l) {
    document.documentElement.lang = l;
    document.querySelectorAll('[data-lang]').forEach(function (s) { s.classList.toggle('on', s.dataset.lang === l); });
    document.querySelectorAll('[data-set]').forEach(function (b) { b.setAttribute('aria-pressed', b.dataset.set === l); });
    document.querySelectorAll('a[data-lk]').forEach(function (a) { a.href = a.dataset.lk + '?lang=' + l; });
    var h = document.querySelector('[data-lang="' + l + '"] h1'); if (h) document.title = h.textContent;
  }
  document.querySelectorAll('[data-set]').forEach(function (b) {
    b.addEventListener('click', function () { set(b.dataset.set); try { localStorage.setItem('humaia.legal.lang', b.dataset.set); } catch (e) {} });
  });
  set(pick === 'es' ? 'es' : 'en');
})();
