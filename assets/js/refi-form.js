/* Refinance form: name, phone, bank and balance report (photo or PDF) -> /api/refinance-lead.
   Mount: <div data-refi-form data-source="website_refinance"></div>  or  TicoRefiForm.mount(el, { source, onDone }) */
(function () {
  'use strict';
  var D = document;
  var MAX_FILES = 3, MAX_BYTES = 3.1 * 1024 * 1024, MAX_SIDE = 2000;
  var BANKS = ['בנק לאומי', 'מזרחי טפחות', 'בנק הפועלים', 'בנק דיסקונט', 'בנק ירושלים', 'בנק מרכנתיל', 'הבינלאומי', 'אחר'];
  var WA = 'https://wa.me/972507700322?text=' + encodeURIComponent("היי צ'יקו, ניסיתי להעלות דוח יתרות באתר ורוצה לשלוח אותו בוואטסאפ.");
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }

  function toBase64(blob) {
    return new Promise(function (ok, no) {
      var r = new FileReader();
      r.onload = function () { ok(String(r.result).split(',')[1] || ''); };
      r.onerror = no; r.readAsDataURL(blob);
    });
  }

  // Phone photos are 4-10MB: shrink them to a JPEG that is still sharp enough to read the numbers.
  function shrinkImage(file) {
    return new Promise(function (ok, no) {
      var url = URL.createObjectURL(file), img = new Image();
      img.onload = function () {
        var s = Math.min(1, MAX_SIDE / Math.max(img.width, img.height));
        var c = D.createElement('canvas'); c.width = Math.round(img.width * s); c.height = Math.round(img.height * s);
        var x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(img, 0, 0, c.width, c.height);
        URL.revokeObjectURL(url);
        c.toBlob(function (b) { b ? ok(b) : no(new Error('encode')); }, 'image/jpeg', 0.82);
      };
      img.onerror = function () { URL.revokeObjectURL(url); no(new Error('decode')); };
      img.src = url;
    });
  }

  function prepare(file) {
    var isPdf = file.type === 'application/pdf' || /\.pdf$/i.test(file.name);
    if (isPdf) return Promise.resolve({ blob: file, name: file.name });
    return shrinkImage(file).then(function (b) { return { blob: b, name: file.name.replace(/\.[^.]+$/, '') + '.jpg' }; });
  }

  function mount(el, opts) {
    opts = opts || {};
    var source = opts.source || el.getAttribute('data-source') || 'website_refinance';
    var uid = 'rf' + Math.random().toString(36).slice(2, 7);
    el.innerHTML =
      '<form class="refi-form" novalidate>' +
      '<div class="fieldrow"><div class="fld"><label for="' + uid + 'n">שם מלא</label><input type="text" id="' + uid + 'n" autocomplete="name" placeholder="ישראל ישראלי"><div class="err" data-e="n"></div></div>' +
      '<div class="fld"><label for="' + uid + 'p">מספר טלפון</label><input type="tel" id="' + uid + 'p" inputmode="tel" autocomplete="tel" dir="ltr" placeholder="050-0000000"><div class="err" data-e="p"></div></div></div>' +
      '<div class="fld"><label for="' + uid + 'b">באיזה בנק המשכנתה?</label><select id="' + uid + 'b"><option value="">בחרו בנק</option>' +
      BANKS.map(function (b) { return '<option>' + esc(b) + '</option>'; }).join('') + '</select></div>' +
      '<div class="fld"><label for="' + uid + 'f">דוח יתרות (צילום או PDF)</label>' +
      '<input type="file" id="' + uid + 'f" accept=".pdf,image/*" multiple>' +
      '<small class="help">לא חובה, אבל זה מקצר את הבדיקה. עד ' + MAX_FILES + ' קבצים.</small><div class="err" data-e="f"></div></div>' +
      '<label class="consent"><input type="checkbox" id="' + uid + 'c"><span>אני מאשר/ת קבלת מידע ממומחי TICO FINANCE בהתאם ל<a href="/privacy.html">מדיניות הפרטיות</a></span></label>' +
      '<input type="text" name="website" tabindex="-1" autocomplete="off" aria-hidden="true" style="position:absolute;left:0;top:0;width:1px;height:1px;opacity:0;overflow:hidden;pointer-events:none">' +
      '<button class="sbm" data-s="idle" type="submit"><span class="l">שלחו ואחזור אליכם</span><span class="ld"><svg class="spin" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="9" opacity=".3"/><path d="M12 3a9 9 0 0 1 9 9"/></svg></span><span class="ok"><svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12l5 5 9-10"/></svg></span></button>' +
      '<div class="errbox" role="alert"></div></form>' +
      '<div class="refi-done" hidden role="status"></div>';

    var form = el.querySelector('form'), sb = form.querySelector('.sbm'), box = form.querySelector('.errbox'), done = el.querySelector('.refi-done');
    function $(sel) { return form.querySelector(sel); }
    function err(k, t) { $('[data-e="' + k + '"]').textContent = t || ''; }

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var nm = D.getElementById(uid + 'n').value.trim(), raw = D.getElementById(uid + 'p').value.trim(), dg = raw.replace(/[^\d]/g, '');
      var bank = D.getElementById(uid + 'b').value, list = Array.prototype.slice.call(D.getElementById(uid + 'f').files || []), ok = true;
      err('n', nm.length < 2 ? 'כתבו שם מלא' : ''); if (nm.length < 2) ok = false;
      var phOk = /^0\d{8,9}$/.test(dg) || /^972\d{8,9}$/.test(dg);
      err('p', phOk ? '' : 'כתבו מספר טלפון תקין, למשל 050-0000000'); if (!phOk) ok = false;
      err('f', list.length > MAX_FILES ? 'אפשר לצרף עד ' + MAX_FILES + ' קבצים' : ''); if (list.length > MAX_FILES) ok = false;
      box.style.display = 'none';
      if (ok && !D.getElementById(uid + 'c').checked) { ok = false; box.textContent = 'סמנו את אישור הפרטיות כדי להמשיך'; box.style.display = 'block'; }
      if (!ok) return;
      sb.dataset.s = 'loading';
      var trap = form.querySelector('input[name="website"]');
      if (trap && trap.value) { finish(nm, true); return; }

      Promise.all(list.map(prepare)).then(function (items) {
        var total = items.reduce(function (n, i) { return n + i.blob.size; }, 0);
        if (total > MAX_BYTES) throw { user: 'הקבצים גדולים מדי (מעל 3MB). צלמו את הדוח כתמונה, או שלחו לי אותו בוואטסאפ.' };
        return Promise.all(items.map(function (i) { return toBase64(i.blob).then(function (d) { return { name: i.name, data: d }; }); }));
      }).then(function (files) {
        return fetch('/api/refinance-lead', {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ full_name: nm, phone_number: raw, bank: bank, page_source: source, consent: true, files: files, website: trap ? trap.value : '' })
        });
      }).then(function (r) {
        return r.json().catch(function () { return {}; }).then(function (j) {
          if (!r.ok || !j.ok) throw { user: j.error === 'file_type' ? 'אפשר לצרף רק PDF או תמונה (JPG, PNG).' : j.error === 'file_size' ? 'הקבצים גדולים מדי. צלמו את הדוח כתמונה, או שלחו לי אותו בוואטסאפ.' : '' };
          return j;
        });
      }).then(function (j) {
        if (typeof window.gtag === 'function') window.gtag('event', 'generate_lead', { event_category: 'form', event_label: source });
        if (typeof window.va === 'function') window.va('event', { name: 'lead_submit' });
        finish(nm, false, j);
      }).catch(function (x) {
        sb.dataset.s = 'idle';
        box.innerHTML = esc((x && x.user) || 'לא הצלחנו לשלוח כרגע. נסו שוב או שלחו לי בוואטסאפ.') + ' <a href="' + WA + '" target="_blank" rel="noopener">וואטסאפ</a>';
        box.style.display = 'block';
      });
    });

    function finish(nm, bot, j) {
      sb.dataset.s = 'ok';
      setTimeout(function () {
        var first = esc(nm.split(/\s+/)[0]);
        var miss = !bot && j && j.sent && j.uploaded < j.sent;
        form.hidden = true; done.hidden = false;
        done.innerHTML = '<h3>תודה ' + first + ', קיבלתי!</h3><p>' + (miss ? 'הפרטים הגיעו, אבל הקובץ לא נשמר. שלחו לי את הדוח בוואטסאפ ואמשיך משם.' : 'אבדוק את הנתונים וחוזר אליכם עם תמונה ברורה תוך 24 שעות.') +
          '</p><p><a class="wbtn" href="' + WA + '" target="_blank" rel="noopener">שליחה בוואטסאפ</a></p>';
        if (opts.onDone) opts.onDone(nm);
      }, reduce ? 0 : 900);
    }
  }

  window.TicoRefiForm = { mount: mount };
  Array.prototype.forEach.call(D.querySelectorAll('[data-refi-form]'), function (el) { mount(el); });
})();
