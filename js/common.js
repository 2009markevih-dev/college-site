/* Спільний код: сховище, меню, слайдер, повноекранне фото.
   УВАГА: це верстка-прототип. Дані зберігаються в браузері (localStorage).
   Для справжнього сайту потрібен сервер і база даних. */
(function () {
  'use strict';

  /* ---------- допоміжне ---------- */
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var store = {
    get: function (k, d) { try { var v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set: function (k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } }
  };
  var pad = function (n) { return (n < 10 ? '0' : '') + n; };
  var iso = function (d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); };
  var uid = function () { return Date.now().toString(36) + Math.random().toString(36).slice(2, 6); };
  var fmtDate = function (s) { var d = new Date(s); return d.toLocaleDateString('uk-UA', { day: 'numeric', month: 'long', year: 'numeric' }); };
  var fmtDateTime = function (s) { var d = new Date(s); return fmtDate(s) + ', ' + pad(d.getHours()) + ':' + pad(d.getMinutes()); };

  /* ---------- демонстраційні дані (створюються один раз) ---------- */
  function demoPhoto(a, b, label) {
    var svg = '<svg xmlns="http://www.w3.org/2000/svg" width="1280" height="800"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="' + a + '"/><stop offset="1" stop-color="' + b + '"/></linearGradient></defs><rect width="1280" height="800" fill="url(#g)"/></svg>';
    return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  }
  function seed() {
    if (store.get('news') === undefined) {
      var now = Date.now();
      store.set('news', [
        { id: uid(), title: 'День відкритих дверей', date: new Date(now - 864e5).toISOString(), text: 'Запрошуємо абітурієнтів і батьків. Це демонстраційна подія з трьома фото: вони гортаються слайдером, а при натисканні відкриваються на весь екран.', photos: [demoPhoto('#1f4e8c', '#5aa0e8', 'Фото 1'), demoPhoto('#2e7d32', '#8bc34a', 'Фото 2'), demoPhoto('#b26a00', '#ffca28', 'Фото 3')] },
        { id: uid(), title: 'Початок сесії', date: new Date(now - 6 * 864e5).toISOString(), text: 'Демонстраційна подія без фото: фото не є обов’язковим.', photos: [] },
        { id: uid(), title: 'Спортивні змагання', date: new Date(now - 12 * 864e5).toISOString(), text: 'Демонстраційна подія з одним фото.', photos: [demoPhoto('#6a1b9a', '#ce93d8', 'Фото')] }
      ]);
    }
    if (store.get('groups') === undefined) store.set('groups', ['Група 11', 'Група 12', 'Група 21', 'Група 22']);
    if (store.get('schedule') === undefined) {
      var t = new Date(), e = new Date(); e.setDate(e.getDate() + 10);
      store.set('schedule', [
        { id: uid(), type: 'lesson', group: 'Група 11', date: iso(t), time: '08:30', title: 'Математика', state: false, addedAt: Date.now() },
        { id: uid(), type: 'lesson', group: 'Група 11', date: iso(t), time: '10:10', title: 'Інформатика', state: false, addedAt: Date.now() },
        { id: uid(), type: 'consult', group: 'Група 11', date: iso(new Date(e.getTime() - 864e5)), time: '14:00', title: 'Консультація: Економіка', state: false, addedAt: Date.now() },
        { id: uid(), type: 'exam', group: 'Група 11', date: iso(e), time: '09:00', title: 'Державний екзамен: Економіка', state: true, addedAt: Date.now() }
      ]);
    }
  }
  /* заняття видаляються через 2,5 місяці після додавання */
  function purge() {
    var list = store.get('schedule', []), now = Date.now();
    var keep = list.filter(function (r) {
      if (r.type !== 'lesson') return true;
      var d = new Date(r.addedAt); d.setMonth(d.getMonth() + 2); d.setDate(d.getDate() + 15);
      return d.getTime() > now;
    });
    if (keep.length !== list.length) store.set('schedule', keep);
  }
  seed(); purge();

  /* ---------- шапка, плитки і меню ---------- */
  function link(title) {
    if (/^Розклад \(/.test(title)) return 'schedule.html';
    return 'page.html?t=' + encodeURIComponent(title);
  }
  function sectionsHtml(tile) {
    return tile.sections.map(function (s) {
      return '<div class="sec"><h3>' + esc(s.title) + '</h3><ul>' + s.items.map(function (i) {
        return '<li><a href="' + link(i) + '">' + esc(i) + '</a></li>';
      }).join('') + '</ul></div>';
    }).join('');
  }
  function buildHeader() {
    var host = document.getElementById('site-header');
    if (!host || !window.NAV) return;
    var nav = window.NAV;
    host.innerHTML =
      '<a class="skip" href="#main">Перейти до змісту</a>' +
      '<header class="top"><div class="wrap">' +
      '<a class="brand" href="index.html"><img class="logo" src="img/logo.png" srcset="img/logo.png 1x, img/logo-2x.png 2x" width="58" height="58" alt=""><span>РКЕПФК</span></a>' +
      '<div class="tools"><div class="search" data-s="top">' + searchHtml('top') + '</div>' +
      '<button class="theme" id="theme" aria-label="Змінити тему оформлення"></button>' +
      '<button class="burger" id="burger" aria-label="Відкрити меню" aria-expanded="false" aria-controls="drawer">&#9776;</button></div>' +
      '</div></header>' +
      '<div class="drawer" id="drawer" hidden><div class="search" data-s="drawer">' + searchHtml('drawer') + '</div>' + nav.map(function (t, i) {
        return '<div class="acc"><button aria-expanded="false" data-i="' + i + '">' + esc(t.tile) + '</button><div class="body" hidden>' + sectionsHtml(t) + '</div></div>';
      }).join('') + '</div>' +
      '<nav class="tiles" aria-label="Головне меню"><div class="wrap">' + nav.map(function (t, i) {
        return '<button class="tile" aria-expanded="false" data-i="' + i + '">' + esc(t.tile) + '<i class="chev" aria-hidden="true"></i></button>';
      }).join('') + '</div></nav>' +
      '<div class="panel" id="panel" hidden><div class="wrap"><div class="panel-head"><h2 id="panel-title"></h2><button class="close" aria-label="Закрити меню">&#10005;</button></div><div class="cols" id="panel-cols"></div></div></div>';

    var burger = host.querySelector('#burger'), drawer = host.querySelector('#drawer');
    var panel = host.querySelector('#panel'), tiles = host.querySelectorAll('.tile');
    function closePanel() { panel.hidden = true; tiles.forEach(function (b) { b.setAttribute('aria-expanded', 'false'); }); }
    function closeDrawer() { drawer.hidden = true; burger.setAttribute('aria-expanded', 'false'); burger.innerHTML = '&#9776;'; }

    burger.addEventListener('click', function () {
      var open = drawer.hidden; drawer.hidden = !open;
      burger.setAttribute('aria-expanded', String(open)); burger.innerHTML = open ? '&#10005;' : '&#9776;';
    });
    drawer.querySelectorAll('.acc > button').forEach(function (b) {
      b.addEventListener('click', function () {
        var body = b.nextElementSibling, open = body.hidden;
        drawer.querySelectorAll('.acc > button').forEach(function (x) { x.setAttribute('aria-expanded', 'false'); x.nextElementSibling.hidden = true; });
        b.setAttribute('aria-expanded', String(open)); body.hidden = !open;
      });
    });
    tiles.forEach(function (b) {
      b.addEventListener('mousemove', function (e) { var r = b.getBoundingClientRect(); b.style.setProperty('--mx', (e.clientX - r.left) + 'px'); b.style.setProperty('--my', (e.clientY - r.top) + 'px'); });
      b.addEventListener('click', function () {
        var was = b.getAttribute('aria-expanded') === 'true'; closePanel();
        if (was) return;
        b.setAttribute('aria-expanded', 'true');
        var t = nav[+b.dataset.i];
        host.querySelector('#panel-title').textContent = t.tile;
        host.querySelector('#panel-cols').innerHTML = sectionsHtml(t);
        panel.hidden = false;
      });
    });
    panel.querySelector('.close').addEventListener('click', closePanel);
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') { closePanel(); closeDrawer(); } });
    document.addEventListener('click', function (e) { if (!host.contains(e.target)) { closePanel(); } });
    host.querySelectorAll('.search').forEach(function (box) { initSearch(box, nav); });
    initTheme(host.querySelector('#theme'));
  }

  /* ---------- пошук по всіх розділах меню ---------- */
  function searchHtml(id) {
    return '<label class="sr-only" for="q-' + id + '">Пошук по розділах</label>' +
      '<input type="search" id="q-' + id + '" placeholder="Пошук по розділах" autocomplete="off">' +
      '<ul class="results" hidden></ul>';
  }
  function norm(s) { return String(s).toLowerCase().replace(/['’`ʼ]/g, ''); }
  function initSearch(box, nav) {
    var flat = [];
    nav.forEach(function (t) { t.sections.forEach(function (s) { s.items.forEach(function (i) { flat.push({ n: norm(i), item: i, tile: t.tile, sec: s.title }); }); }); });
    var input = box.querySelector('input'), ul = box.querySelector('.results');
    function hide() { ul.hidden = true; }
    input.addEventListener('input', function () {
      var q = norm(input.value).trim();
      if (q.length < 2) { hide(); return; }
      var m = flat.filter(function (f) { return f.n.indexOf(q) > -1; }).slice(0, 12);
      ul.innerHTML = m.length ? m.map(function (f) {
        return '<li><a href="' + link(f.item) + '">' + esc(f.item) + '<small>' + esc(f.tile) + ' · ' + esc(f.sec) + '</small></a></li>';
      }).join('') : '<li class="none">Нічого не знайдено</li>';
      ul.hidden = false;
    });
    input.addEventListener('keydown', function (e) { if (e.key === 'Escape') { input.value = ''; hide(); } });
    document.addEventListener('click', function (e) { if (!box.contains(e.target)) hide(); });
  }

  /* ---------- світла й темна тема ---------- */
  function initTheme(btn) {
    function paint() { var d = document.documentElement.dataset.theme === 'dark'; btn.textContent = d ? '\u2600\uFE0E' : '\u263E\uFE0E'; btn.setAttribute('aria-pressed', String(d)); }
    btn.addEventListener('click', function () {
      var t = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
      document.documentElement.dataset.theme = t; try { localStorage.setItem('theme', t); } catch (e) {} paint();
    });
    paint();
  }

  /* ---------- плавна поява блоків, кнопка «Нагору», підвал ---------- */
  function reveal(nodes) {
    var list = Array.prototype.slice.call(nodes);
    if (!('IntersectionObserver' in window) || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    var io = new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting) { var n = e.target; n.classList.add('in'); io.unobserve(n); setTimeout(function () { n.classList.remove('reveal', 'in'); n.style.transitionDelay = ''; }, 1000); } }); }, { threshold: .08 });
    list.forEach(function (n, i) { n.classList.add('reveal'); n.style.transitionDelay = Math.min(i, 5) * 60 + 'ms'; io.observe(n); });
  }
  var CONTACTS = {
    email: 'rkepk@ukr.net',
    address: '33028, Україна, м. Рівне, вул. Соборна, 10',
    phones: [['Приймальна', '0362634245'], ['Навчальний корпус', '0362635843'], ['Гуртожиток 1', '0362633022'], ['Гуртожиток 2', '0362636020']]
  };
  function phoneFmt(n) { return '(' + n.slice(0, 4) + ') ' + n.slice(4, 6) + '-' + n.slice(6, 8) + '-' + n.slice(8); }
  function phoneLink(n) { return '<a href="tel:+38' + n + '">' + phoneFmt(n) + '</a>'; }
  function contactsHtml() {
    return '<ul class="contacts"><li><b>Адреса</b><span>' + esc(CONTACTS.address) + '</span></li>' +
      '<li><b>Електронна пошта</b><span><a href="mailto:' + CONTACTS.email + '">' + CONTACTS.email + '</a></span></li>' +
      CONTACTS.phones.map(function (x) { return '<li><b>' + esc(x[0]) + '</b><span>' + phoneLink(x[1]) + '</span></li>'; }).join('') + '</ul>';
  }
  function buildFooter() {
    var host = document.getElementById('site-footer');
    if (host) {
      var l = function (t, h) { return '<li><a href="' + h + '">' + t + '</a></li>'; };
      host.innerHTML = '<footer><div class="wrap foot"><div><div class="fbrand"><img src="img/logo.png" width="52" height="52" alt=""><b>РКЕПФК</b></div><p class="faddr">' + esc(CONTACTS.address) + '<br><a href="mailto:' + CONTACTS.email + '">' + CONTACTS.email + '</a></p>' +
        '<div class="social"><a href="https://t.me/rkepfk" target="_blank" rel="noopener" aria-label="Telegram РКЕПФК" title="Telegram"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M11.944 0A12 12 0 0 0 0 12a12 12 0 0 0 12 12 12 12 0 0 0 12-12A12 12 0 0 0 12 0zm4.962 7.224c.1-.002.321.023.465.14a.506.506 0 0 1 .171.325c.016.093.036.306.02.472-.18 1.898-.962 6.502-1.36 8.627-.168.9-.499 1.201-.82 1.23-.696.065-1.225-.46-1.9-.902-1.056-.693-1.653-1.124-2.678-1.8-1.185-.78-.417-1.21.258-1.91.177-.184 3.247-2.977 3.307-3.23.007-.032.014-.15-.056-.212s-.174-.041-.249-.024c-.106.024-1.793 1.14-5.061 3.345-.48.33-.913.49-1.302.48-.428-.008-1.252-.241-1.865-.44-.752-.245-1.349-.374-1.297-.789.027-.216.325-.437.893-.663 3.498-1.524 5.83-2.529 6.998-3.014 3.332-1.386 4.025-1.627 4.476-1.635z"/></svg><span>Telegram</span></a>' +
        '<a href="https://www.tiktok.com/@rkepfk" target="_blank" rel="noopener" aria-label="TikTok РКЕПФК" title="TikTok"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12.525.02c1.31-.02 2.61-.01 3.91-.02.08 1.53.63 3.09 1.75 4.17 1.12 1.11 2.7 1.62 4.24 1.79v4.03c-1.44-.05-2.89-.35-4.2-.97-.57-.26-1.1-.59-1.62-.93-.01 2.92.01 5.84-.02 8.75-.08 1.4-.54 2.79-1.35 3.94-1.31 1.92-3.58 3.17-5.91 3.21-1.43.08-2.86-.31-4.08-1.03-2.02-1.19-3.44-3.37-3.65-5.71-.02-.5-.03-1-.01-1.49.18-1.9 1.12-3.72 2.58-4.96 1.66-1.44 3.98-2.13 6.15-1.72.02 1.48-.04 2.96-.04 4.44-.99-.32-2.15-.23-3.02.37-.63.41-1.11 1.04-1.36 1.75-.21.51-.15 1.07-.14 1.61.24 1.64 1.82 3.02 3.5 2.87 1.12-.01 2.19-.66 2.77-1.61.19-.33.4-.67.41-1.06.1-1.79.06-3.57.07-5.36.01-4.03-.01-8.05.02-12.07z"/></svg><span>TikTok</span></a></div></div>' +
        '<div><h4>Швидкі посилання</h4><ul>' + l('Розклад', 'schedule.html') + l('Правила прийому', link('Правила прийому')) + l('Скринька довіри', link('Скринька довіри')) + l('Контакти', link('Контакти РКЕПФК')) + '</ul></div>' +
        '<div><h4>Телефони</h4><ul class="fph">' + CONTACTS.phones.map(function (x) { return '<li>' + esc(x[0]) + ': ' + phoneLink(x[1]) + '</li>'; }).join('') + '</ul><h4 class="h4b">Для персоналу</h4><ul>' + l('Адмін-панель', 'admin.html') + '</ul></div></div>' +
        '<div class="wrap copy">&copy; ' + new Date().getFullYear() + ' РКЕПФК</div></footer>';
    }
    var up = document.createElement('button'); up.className = 'up'; up.hidden = true; up.setAttribute('aria-label', 'Нагору'); up.innerHTML = '&#8593;';
    up.addEventListener('click', function () { window.scrollTo({ top: 0, behavior: 'smooth' }); });
    document.body.appendChild(up);
    window.addEventListener('scroll', function () { up.hidden = window.scrollY < 600; }, { passive: true });
  }
  document.addEventListener('DOMContentLoaded', buildFooter);

  /* ---------- повноекранне фото ---------- */
  var lb;
  function openLightbox(photos, start) {
    if (!lb) {
      lb = document.createElement('div'); lb.className = 'lb'; lb.hidden = true; lb.setAttribute('role', 'dialog'); lb.setAttribute('aria-label', 'Фото на весь екран');
      lb.innerHTML = '<div class="lbbg"></div><button class="x" aria-label="Закрити">&#10005;</button><button class="l" aria-label="Попереднє фото">&#8249;</button><img alt=""><button class="r" aria-label="Наступне фото">&#8250;</button>';
      document.body.appendChild(lb);
      lb.addEventListener('click', function (e) { if (e.target === lb || e.target.classList.contains('x')) lb.hidden = true; });
      document.addEventListener('keydown', function (e) {
        if (lb.hidden) return;
        if (e.key === 'Escape') lb.hidden = true;
        if (e.key === 'ArrowLeft') lb.querySelector('.l').click();
        if (e.key === 'ArrowRight') lb.querySelector('.r').click();
      });
    }
    var i = start || 0, img = lb.querySelector('img');
    function show() { img.src = photos[i]; lb.style.setProperty('--bg', 'url("' + photos[i] + '")'); }
    lb.querySelector('.l').onclick = function (e) { e.stopPropagation(); i = (i - 1 + photos.length) % photos.length; show(); };
    lb.querySelector('.r').onclick = function (e) { e.stopPropagation(); i = (i + 1) % photos.length; show(); };
    var multi = photos.length > 1; lb.querySelector('.l').hidden = !multi; lb.querySelector('.r').hidden = !multi;
    show(); lb.hidden = false; lb.querySelector('.x').focus();
  }

  /* ---------- слайдер ---------- */
  function slider(photos, alt, drive) {
    var el = document.createElement('div'); el.className = 'slider';
    el.innerHTML = '<div class="track">' + photos.map(function (p, i) { return '<div class="slide"><img src="' + p + '" alt="' + esc(alt) + ' — фото ' + (i + 1) + '" loading="lazy"></div>'; }).join('') + '</div>' +
      (photos.length > 1 ? '<button class="nav prev" aria-label="Назад">&#8249;</button><button class="nav next" aria-label="Далі">&#8250;</button><div class="dots">' + photos.map(function (_, i) { return '<i' + (i ? '' : ' class="on"') + '></i>'; }).join('') + '</div>' : '');
    var track = el.querySelector('.track'), dots = el.querySelectorAll('.dots i'), cur = 0, n = photos.length;
    function go(i) { cur = (i + n) % n; track.style.transform = 'translateX(' + (-100 * cur) + '%)'; if (glow) glow.style.backgroundImage = 'url("' + photos[cur] + '")'; dots.forEach(function (d, k) { d.className = k === cur ? 'on' : ''; }); }
    if (n > 1) {
      el.querySelector('.prev').addEventListener('click', function () { go(cur - 1); });
      el.querySelector('.next').addEventListener('click', function () { go(cur + 1); });
      var x0 = null;
      el.addEventListener('touchstart', function (e) { x0 = e.touches[0].clientX; }, { passive: true });
      el.addEventListener('touchend', function (e) { if (x0 == null) return; var dx = e.changedTouches[0].clientX - x0; if (Math.abs(dx) > 40) go(cur + (dx < 0 ? 1 : -1)); x0 = null; });
    }
    var glow = null, out = el;
    if (drive) { out = document.createElement('div'); out.className = 'slwrap'; glow = document.createElement('div'); glow.className = 'glow'; glow.setAttribute('aria-hidden', 'true'); out.appendChild(glow); out.appendChild(el); go(0); }
    el.addEventListener('click', function (e) { if (e.target.tagName === 'IMG') openLightbox(photos, cur); });
    return out;
  }

  window.App = { esc: esc, store: store, iso: iso, uid: uid, fmtDate: fmtDate, fmtDateTime: fmtDateTime, slider: slider, contactsHtml: contactsHtml, openLightbox: openLightbox, reveal: reveal, link: link, purge: purge };
  document.addEventListener('DOMContentLoaded', buildHeader);
})();
