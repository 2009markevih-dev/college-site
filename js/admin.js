/* Адмін-панель (прототип). Вхід і дані — лише в браузері.
   Справжній захист (логін, пароль, права) має робити сервер. */
(function () {
  'use strict';
  var A = window.App, $ = function (id) { return document.getElementById(id); };
  var TYPES = { lesson: 'Заняття', exam: 'Екзамен', consult: 'Консультація' };

  function toast(msg) { var t = $('toast'); t.textContent = msg; t.hidden = false; clearTimeout(toast.h); toast.h = setTimeout(function () { t.hidden = true; }, 3500); }
  function show(on) { $('login').hidden = on; $('panel-admin').hidden = !on; }

  /* ---------- вхід ---------- */
  var DEMO = { u: 'admin', p: 'admin' };
  show(sessionStorage.getItem('adm') === '1');
  $('login-form').addEventListener('submit', function (e) {
    e.preventDefault();
    if ($('u').value === DEMO.u && $('p').value === DEMO.p) { sessionStorage.setItem('adm', '1'); $('login-err').style.display = 'none'; show(true); init(); }
    else $('login-err').style.display = 'block';
  });
  $('logout').addEventListener('click', function () { sessionStorage.removeItem('adm'); show(false); });

  /* ---------- вкладки ---------- */
  $('tabs').addEventListener('click', function (e) {
    var b = e.target.closest('button'); if (!b) return;
    document.querySelectorAll('#tabs button').forEach(function (x) { x.setAttribute('aria-selected', String(x === b)); });
    document.querySelectorAll('.tab').forEach(function (x) { x.hidden = x.id !== 't-' + b.dataset.t; });
    if (b.dataset.t === 'evl') renderEvents();
    if (b.dataset.t === 'sc') { fillGroups(); renderSchedule(); }
    if (b.dataset.t === 'gr') renderGroups();
  });

  /* ---------- події ---------- */
  var photos = [], editId = null;
  function compress(file) { /* стискаємо фото, щоб сайт працював швидко */
    return new Promise(function (res, rej) {
      var r = new FileReader();
      r.onerror = rej;
      r.onload = function () {
        var img = new Image();
        img.onerror = function () { rej(new Error('bad')); };
        img.onload = function () {
          var k = Math.min(1, 1280 / Math.max(img.width, img.height)), c = document.createElement('canvas');
          c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
          c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
          res(c.toDataURL('image/jpeg', 0.78));
        };
        img.src = r.result;
      };
      r.readAsDataURL(file);
    });
  }
  function renderPrev() {
    $('ev-prev').innerHTML = photos.map(function (p, i) { return '<figure><img src="' + p + '" alt="Фото ' + (i + 1) + '"><button type="button" data-i="' + i + '" aria-label="Прибрати фото">&times;</button></figure>'; }).join('');
  }
  $('ev-prev').addEventListener('click', function (e) { var b = e.target.closest('button'); if (b) { photos.splice(+b.dataset.i, 1); renderPrev(); } });
  $('ev-photos').addEventListener('change', function (e) {
    var files = Array.prototype.slice.call(e.target.files);
    Promise.all(files.map(function (f) { return compress(f).catch(function () { toast('Файл «' + f.name + '» не підтримується. Потрібні JPG, PNG або WebP.'); return null; }); }))
      .then(function (r) { r.forEach(function (p) { if (p) photos.push(p); }); renderPrev(); e.target.value = ''; });
  });
  function resetEv() { editId = null; photos = []; $('ev-form').reset(); renderPrev(); $('ev-h').textContent = 'Додати останню подію'; $('ev-cancel').hidden = true; }
  $('ev-cancel').addEventListener('click', resetEv);
  $('ev-form').addEventListener('submit', function (e) {
    e.preventDefault();
    var title = $('ev-title').value.trim(), text = $('ev-text').value.trim();
    if (!title || !text) { toast('Заповніть заголовок і опис'); return; }
    var list = A.store.get('news', []);
    if (editId) { list = list.map(function (x) { return x.id === editId ? Object.assign({}, x, { title: title, text: text, photos: photos.slice() }) : x; }); }
    else list.unshift({ id: A.uid(), title: title, text: text, photos: photos.slice(), date: new Date().toISOString() });
    if (!A.store.set('news', list)) { toast('Не вдалося зберегти: забагато фото. Зменште їх кількість.'); return; }
    toast(editId ? 'Збережено' : 'Збережено. Подія вже вгорі головної сторінки');
    resetEv();
  });
  function renderEvents() {
    var list = A.store.get('news', []).slice().sort(function (a, b) { return new Date(b.date) - new Date(a.date); });
    $('ev-list').innerHTML = list.length ? list.map(function (x) {
      return '<li><span><b>' + A.esc(x.title) + '</b><br><small class="muted">' + 'Додано: ' + A.fmtDateTime(x.date) + ' · фото: ' + x.photos.length + '</small></span><span class="acts"><button class="btn small ghost" data-a="edit" data-id="' + x.id + '">Редагувати</button><button class="btn small danger" data-a="del" data-id="' + x.id + '">Видалити</button></span></li>';
    }).join('') : '<li class="muted">Подій немає</li>';
  }
  $('ev-list').addEventListener('click', function (e) {
    var b = e.target.closest('button'); if (!b) return;
    var list = A.store.get('news', []), x = list.filter(function (i) { return i.id === b.dataset.id; })[0];
    if (b.dataset.a === 'del' && confirm('Видалити подію «' + x.title + '»?')) { A.store.set('news', list.filter(function (i) { return i.id !== x.id; })); renderEvents(); toast('Подію видалено'); }
    if (b.dataset.a === 'edit') {
      editId = x.id; photos = x.photos.slice(); $('ev-title').value = x.title; $('ev-text').value = x.text; renderPrev();
      $('ev-h').textContent = 'Редагувати подію'; $('ev-cancel').hidden = false;
      document.querySelector('#tabs button[data-t=ev]').click();
    }
  });

  /* ---------- розклад ---------- */
  var scEdit = null;
  function fillGroups() { var g = A.store.get('groups', []); $('sc-group').innerHTML = g.map(function (x) { return '<option>' + A.esc(x) + '</option>'; }).join(''); }
  function syncState() { var ex = $('sc-type').value === 'exam'; $('sc-state-wrap').hidden = !ex; if (!ex) $('sc-state').checked = false; }
  $('sc-type').addEventListener('change', syncState);
  function resetSc() { scEdit = null; $('sc-form').reset(); syncState(); $('sc-cancel').hidden = true; $('sc-h').textContent = 'Керування розкладом'; }
  $('sc-cancel').addEventListener('click', resetSc);
  $('sc-form').addEventListener('submit', function (e) {
    e.preventDefault();
    var rec = { type: $('sc-type').value, group: $('sc-group').value, date: $('sc-date').value, time: $('sc-time').value, title: $('sc-title').value.trim(), state: $('sc-state').checked };
    if (!rec.group) { toast('Спочатку додайте групу у вкладці «Групи»'); return; }
    var list = A.store.get('schedule', []);
    if (scEdit) list = list.map(function (r) { return r.id === scEdit ? Object.assign({}, r, rec) : r; });
    else list.push(Object.assign({ id: A.uid(), addedAt: Date.now() }, rec));
    A.store.set('schedule', list); toast('Збережено'); resetSc(); renderSchedule();
  });
  function renderSchedule() {
    var list = A.store.get('schedule', []).slice().sort(function (a, b) { return (b.date + (b.time || '')).localeCompare(a.date + (a.time || '')); });
    $('sc-list').innerHTML = list.length ? list.map(function (r) {
      return '<li><span><b>' + TYPES[r.type] + '</b>' + (r.state ? '<span class="badge">Державний екзамен</span>' : '') + ' · ' + A.esc(r.group) + ' · ' + r.date + ' ' + A.esc(r.time || '') + '<br>' + A.esc(r.title) + '</span><span class="acts"><button class="btn small ghost" data-a="edit" data-id="' + r.id + '">Редагувати</button><button class="btn small danger" data-a="del" data-id="' + r.id + '">Видалити</button></span></li>';
    }).join('') : '<li class="muted">Записів немає</li>';
  }
  $('sc-list').addEventListener('click', function (e) {
    var b = e.target.closest('button'); if (!b) return;
    var list = A.store.get('schedule', []), r = list.filter(function (i) { return i.id === b.dataset.id; })[0];
    if (b.dataset.a === 'del' && confirm('Видалити запис «' + r.title + '»?')) { A.store.set('schedule', list.filter(function (i) { return i.id !== r.id; })); renderSchedule(); }
    if (b.dataset.a === 'edit') {
      scEdit = r.id; $('sc-type').value = r.type; syncState(); $('sc-group').value = r.group; $('sc-date').value = r.date; $('sc-time').value = r.time || ''; $('sc-title').value = r.title; $('sc-state').checked = !!r.state;
      $('sc-cancel').hidden = false; $('sc-h').textContent = 'Редагувати запис розкладу'; window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  });

  /* ---------- групи ---------- */
  function renderGroups() {
    $('gr-list').innerHTML = A.store.get('groups', []).map(function (g, i) { return '<li>' + A.esc(g) + '<button class="btn small danger" data-i="' + i + '">Видалити</button></li>'; }).join('');
  }
  $('gr-form').addEventListener('submit', function (e) {
    e.preventDefault(); var g = A.store.get('groups', []), n = $('gr-name').value.trim();
    if (n && g.indexOf(n) < 0) { g.push(n); A.store.set('groups', g); } $('gr-name').value = ''; renderGroups();
  });
  $('gr-list').addEventListener('click', function (e) {
    var b = e.target.closest('button'); if (!b) return;
    var g = A.store.get('groups', []); g.splice(+b.dataset.i, 1); A.store.set('groups', g); renderGroups();
  });

  function init() { fillGroups(); syncState(); }
  init();
})();
