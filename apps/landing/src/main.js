// Efeitos da landing. Sem rede, sem cookies e sem guardar nada: só lê a rolagem e o
// sistema de quem abre a página. Sem JavaScript a página funciona igual, só sem os efeitos.
(function () {
  'use strict';

  var root = document.documentElement;
  root.classList.add('js');

  var $ = function (sel) { return document.querySelector(sel); };
  var $$ = function (sel) { return Array.prototype.slice.call(document.querySelectorAll(sel)); };
  var clamp = function (v) { return Math.min(1, Math.max(0, v)); };

  // ---------- botão principal conforme o sistema ----------

  var ua = navigator.userAgent;
  var os = /Android/i.test(ua) ? 'android' : /Windows/.test(ua) ? 'windows' : 'web';
  var DL = 'https://github.com/antonioinaciodev/simple-call/releases/latest/download/';
  var CTA = {
    windows: { href: DL + 'SimpleCall-Windows.exe', text: 'Baixar pra Windows', note: '.exe · Windows 10 e 11', icon: 'download' },
    android: { href: DL + 'SimpleCall-Android.apk', text: 'Baixar pra Android', note: '.apk · Android 7 ou mais novo', icon: 'download' },
  };
  var cta = CTA[os];
  if (cta) {
    var main = $('#cta-main');
    main.href = cta.href;
    main.querySelector('span').textContent = cta.text;
    main.querySelector('use').setAttribute('href', '#i-' + cta.icon);
    $('#cta-note').textContent = cta.note;
    $('#cta-web').hidden = false;
  }
  var card = $('.card[data-os="' + os + '"]');
  if (card) card.classList.add('mine');

  // ---------- efeitos de rolagem ----------

  var bg = $('.bg');
  var tilt = $('.tilt');
  var feats = $$('.feat');
  var layers = $$('.phone .layer');
  var pin = $('.steps-pin');
  var steps = $$('.step');
  var secs = $$('[data-sec]');
  var navs = $$('[data-nav]');
  var lastFeat = -1;

  function update() {
    var vh = innerHeight;

    if (bg) bg.style.setProperty('--p', clamp(scrollY / 1100).toFixed(3));

    // Fica plana quando o topo da call chega a uns 20% do alto da tela.
    if (tilt) {
      var tr = tilt.getBoundingClientRect();
      tilt.style.setProperty('--t', clamp((vh - tr.top) / (vh * 0.8)).toFixed(3));
    }

    // Recurso mais perto do meio da tela fica aceso, e o celular mostra a tela dele.
    var mid = vh / 2, best = 0, bd = Infinity;
    feats.forEach(function (f, i) {
      var r = f.getBoundingClientRect();
      var d = Math.abs(r.top + r.height / 2 - mid);
      if (d < bd) { bd = d; best = i; }
    });
    if (best !== lastFeat) {
      lastFeat = best;
      feats.forEach(function (f, i) { f.classList.toggle('on', i === best); });
      layers.forEach(function (l, i) { l.classList.toggle('on', i === best); });
    }

    // Passos: a seção trava e cada um acende conforme a rolagem avança.
    if (pin) {
      var pr = pin.getBoundingClientRect();
      var sp = clamp(-pr.top / (pr.height - vh * 0.8));
      pin.style.setProperty('--sp', sp.toFixed(3));
      steps.forEach(function (s, i) { s.classList.toggle('on', sp >= i * 0.27 + 0.04); });
    }

    // Menu: sublinha a seção que está na tela.
    var cur = null;
    secs.forEach(function (s) { if (s.getBoundingClientRect().top <= vh * 0.45) cur = s.getAttribute('data-sec'); });
    navs.forEach(function (n) { n.classList.toggle('on', n.getAttribute('data-nav') === cur); });
  }

  var queued = false;
  function onScroll() {
    if (queued) return;
    queued = true;
    requestAnimationFrame(function () { queued = false; update(); });
  }

  addEventListener('scroll', onScroll, { passive: true });
  addEventListener('resize', onScroll);
  update();
})();
