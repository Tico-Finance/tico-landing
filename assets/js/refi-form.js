/* Refinance balance-report form. Same fields, bank guides and screenshots as the SmartNPV embedded form it replaces.
   Sends to /api/refinance-lead (lead + official bank PDF straight into the SmartNPV client file).
   Mount: <div data-refi-form data-source="website_refinance"></div>  or  TicoRefiForm.mount(el, { source, onDone }) */
(function () {
  'use strict';
  var D = document;
  var DATA = {
 "banks": [
  [
   "2",
   "לאומי"
  ],
  [
   "1",
   "מזרחי טפחות"
  ],
  [
   "3",
   "הפועלים"
  ],
  [
   "4",
   "דיסקונט"
  ],
  [
   "9",
   "ירושלים"
  ],
  [
   "12",
   "מרכנתיל"
  ],
  [
   "8",
   "הבינלאומי"
  ]
 ],
 "explain": {
  "2": "את דוח \"אישור יתרות לסילוק\" בבנק לאומי ניתן להזמין דרך חשבונכם האישי באתר האינטרנט של לאומי. היכנסו לתפריט \"הלוואות ומשכנתאות\", בחרו ב\"הזמנת מסמכי משכנתאות\" והזמינו את המסמך המבוקש. המסמכים יתקבלו ביום המחרת בתא הדואר באתר האישי ללא עלות. לחלופין, ניתן להזמין את הדוח דרך המוקד הטלפוני במספר 6062*.",
  "1": "אם אתם בעלי חשבון עו\"ש במזרחי טפחות, תוכלו למצוא את מידע המשכנתא בלשונית \"הלוואות ומשכנתאות\" באתר הפעולות או בלשונית \"משכנתאות\" באפליקציה. אם יש ברשותכם רק משכנתא בבנק, היכנסו לקישור \"כניסה ללקוחות טפחות\" באתר או באפליקציה. לאחר הזנת פרטי זיהוי, תקבלו קוד כניסה חד פעמי לנייד. לחלופין, ניתן לפנות למרכז המשכנתאות בטלפון 8860* שלוחה 4 ואז 3.",
  "3": "כדי להפיק את דוח היתרות בבנק הפועלים, היכנסו לחשבונכם האישי באתר. נווטו ל\"משכנתאות\" -> \"פירוט עבור הלוואות או משכנתאות\" -> \"פעולות במשכנתא/הפקת דוחות\". שם תוכלו לבחור באפשרות \"דוח פרטי משכנתאות\", ולאחר אישור תקבלו את הדוח מיד כקובץ PDF הניתן להדפסה או שמירה. הזמנת המסמכים הינה ללא עלות. ניתן גם להזמין את הדוח דרך המוקד הטלפוני במספר 2401*.",
  "4": "כדי להפיק את דוח היתרות בבנק דיסקונט, היכנסו לחשבונכם דרך אתר הבנק. בתפריט הראשי, בחרו ב\"משכנתאות\", ובדף הראשי יופיע לחצן \"פירוט המשכנתא המלא כולל יתרה לסילוק (תדפיס)\". לחיצה עליו תאפשר לכם לקבל את הדוח מיד כקובץ PDF להדפסה או שמירה. שימו לב, גם למי שיש משכנתא בלבד בבנק דיסקונט, נפתח לו חשבון שדרכו ניתן להפיק את הדוח. ניתן לפנות לכל בנקאי בדיסקונט על מנת להפיק שם משתמש וסיסמה. לחלופין, ניתן להזמין את הדוח דרך המוקד הטלפוני במספר 2009*.",
  "9": "את דוח היתרות בבנק ירושלים ניתן להזמין באמצעות המוקד הטלפוני במספר 076-8095115.",
  "12": "כדי להפיק את דוח היתרות בבנק מרכנתיל, היכנסו לחשבונכם דרך אתר הבנק. בתפריט הראשי, בחרו ב\"משכנתאות\", ובדף הראשי יופיע לחצן \"פירוט המשכנתא המלא כולל יתרה לסילוק (תדפיס)\". לחיצה עליו תאפשר לכם לקבל את הדוח מיד כקובץ PDF להדפסה או שמירה. שימו לב, גם למי שיש משכנתא בלבד בבנק מרכנתיל, נפתח לו חשבון שדרכו ניתן להפיק את הדוח. ניתן לפנות לכל בנקאי במרכנתיל על מנת להפיק שם משתמש וסיסמה. לחלופין, ניתן להזמין את הדוח דרך המוקד הטלפוני במספר 3477*.",
  "8": "את דוח היתרות עבור הבנק הבינלאומי, בנק אוצר החייל, בנק פאגי ובנק מסד ניתן להזמין דרך המוקד הטלפוני בלבד. חייגו 3533*."
 },
 "images": {
  "1": [
   "1.png",
   "1_2.png"
  ],
  "2": [
   "2.png",
   "2_2.png"
  ],
  "3": [
   "3.png",
   "3_2.png"
  ],
  "4": [
   "4.png"
  ]
 }
};
  var IMG = '/assets/img/balance-report/';
  var MAX_BYTES = 3.1 * 1024 * 1024; // Vercel limits the request body to ~4.5MB, base64 adds a third
  var L = {
    first: 'שם פרטי הוא שדה חובה', last: 'שם משפחה הוא שדה חובה', phone: 'טלפון נייד הוא שדה חובה', phoneBad: 'טלפון נייד לא תקין',
    email: 'כתובת מייל הוא שדה חובה', emailBad: 'כתובת מייל לא תקינה', bank: 'אנא בחר בנק', report: 'אנא העלה דוח יתרות',
    ok: 'תודה לך, נחזור אליך בהקדם', err: 'אירעה שגיאה בעת שליחת הטופס. נסה שוב מאוחר יותר',
    pdfOnly: 'ניתן להעלות קובץ PDF בלבד, כפי שהוא הופק מהבנק', tooBig: 'הקובץ גדול מדי (מעל 3MB). שלחו אותו לוואטסאפ 050-7700-322',
    sending: 'שולח...', scan: 'אנחנו סורקים את הדוח שלך...', calc: 'אנחנו מעבדים את נתוני המשכנתה...', submit: 'שליחה', more: 'הצג עוד', less: 'הצג פחות'
  };
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function toBase64(blob) {
    return new Promise(function (ok, no) { var r = new FileReader(); r.onload = function () { ok(String(r.result).split(',')[1] || ''); }; r.onerror = no; r.readAsDataURL(blob); });
  }
  function isPdf(f) {
    return f && (f.type === 'application/pdf' || (!f.type && /\.pdf$/i.test(f.name)));
  }
  // The file must really be a PDF (the server checks again): look for the %PDF header.
  function hasPdfHeader(f) {
    return new Promise(function (ok) { var r = new FileReader(); r.onload = function () { ok(String(r.result).slice(0, 5) === '%PDF-'); }; r.onerror = function () { ok(false); }; r.readAsText(f.slice(0, 5)); });
  }
  function lightbox(list, i) {
    var o = D.createElement('div'); o.className = 'snpvf-lb'; o.setAttribute('role', 'dialog'); o.setAttribute('aria-modal', 'true');
    o.innerHTML = '<img alt="הסבר ויזואלי"><button class="x" type="button" aria-label="סגירה">&times;</button>' +
      (list.length > 1 ? '<button class="pv" type="button" aria-label="הקודם">&#8249;</button><button class="nx" type="button" aria-label="הבא">&#8250;</button>' : '');
    var im = o.querySelector('img');
    function show() { im.src = list[i]; }
    function close() { o.remove(); D.removeEventListener('keydown', key); }
    function key(e) { if (e.key === 'Escape') close(); else if (e.key === 'ArrowLeft' && list.length > 1) { i = (i + 1) % list.length; show(); } else if (e.key === 'ArrowRight' && list.length > 1) { i = (i - 1 + list.length) % list.length; show(); } }
    o.addEventListener('click', function (e) {
      if (e.target.className === 'nx') { i = (i + 1) % list.length; show(); }
      else if (e.target.className === 'pv') { i = (i - 1 + list.length) % list.length; show(); }
      else close();
    });
    D.addEventListener('keydown', key); D.body.appendChild(o); show();
  }

  function mount(el, opts) {
    opts = opts || {};
    var source = opts.source || el.getAttribute('data-source') || 'website_refinance';
    var u = 'rf' + Math.random().toString(36).slice(2, 7);
    el.innerHTML =
      '<div class="snpvf"><div class="container"><h1>השאירו פרטים, ואני אחזור אליכם אישית</h1>' +
      '<form novalidate>' +
      field(u + 'f', 'first_name', 'שם פרטי', 'text', 'given-name') + field(u + 'l', 'last_name', 'שם משפחה', 'text', 'family-name') +
      field(u + 'p', 'phone', 'טלפון נייד', 'tel', 'tel') + field(u + 'e', 'email', 'כתובת מייל', 'email', 'email') +
      '<div class="form-group"><label for="' + u + 'b">הבנק בו מנוהלת המשכנתה <span class="required-asterisk">*</span></label>' +
      '<select id="' + u + 'b" name="bank_id"><option value="">בחר בנק</option>' + DATA.banks.map(function (b) { return '<option value="' + b[0] + '">' + esc(b[1]) + '</option>'; }).join('') + '</select>' +
      '<span class="error-message" data-e="b"></span></div>' +
      '<div class="bank-explanation"><p class="bx-text"></p><label class="text-muted bx-label" style="display:none">צילומי מסך להמחשה</label><div class="image-guide-container"></div></div>' +
      '<div class="form-group dz-wrap" style="display:none"><label>העלאת דוח יתרות <span class="required-asterisk">*</span></label>' +
      '<div class="dropzone" tabindex="0" role="button" aria-label="העלאת דוח יתרות"><div class="dz-message"><span>גרירה ושחרור דוח יתרות כאן או לחיצה לבחירה</span></div><div class="dz-file" hidden></div>' +
      '<input class="dz-input" type="file" accept=".pdf,application/pdf" tabindex="-1"></div>' +
      '<span class="error-message" data-e="r"></span></div>' +
      '<input type="text" name="website" tabindex="-1" autocomplete="off" aria-hidden="true" style="position:absolute;left:0;top:0;width:1px;height:1px;opacity:0;overflow:hidden;pointer-events:none">' +
      '<button type="submit"><div class="loader"></div><span class="bt">' + L.submit + '</span></button></form>' +
      '<div class="form-message" role="alert"></div>' +
      '<div class="response-section"><p>רוצה לדעת כמה אפשר לחסוך? אני אחזור אליך עד 24 שעות עם תשובה.<br>*לא כולל שבת וחגים</p></div>' +
      '<div class="legal-terms-container"><div class="legal-terms-content">המידע שתמסור ישמש אותנו לבדיקת אפשרויות מיחזור המשכנתא שלך בלבד. <br>הבדיקה ללא עלות וללא התחייבות. <br>TICO FINANCE<br>— אדריכל המשכנתאות —<div class="legal-terms-fade"></div></div>' +
      '<button type="button" class="legal-terms-toggle-btn">' + L.more + '</button></div>' +
      '</div></div>';

    var root = el.querySelector('.snpvf'), form = root.querySelector('form'), btn = form.querySelector('button[type=submit]'), bt = btn.querySelector('.bt'), loader = btn.querySelector('.loader');
    var msg = root.querySelector('.form-message'), dz = root.querySelector('.dropzone'), dzIn = dz.querySelector('.dz-input'), dzFile = dz.querySelector('.dz-file'), dzWrap = root.querySelector('.dz-wrap');
    var bank = D.getElementById(u + 'b'), file = null, t1, t2;
    function field(id, name, label, type, ac) {
      return '<div class="form-group"><label for="' + id + '">' + label + '<span class="required-asterisk">*</span></label><input type="' + type + '" id="' + id + '" name="' + name + '" autocomplete="' + ac + '"' + (type === 'tel' || type === 'email' ? ' dir="ltr" style="text-align:right"' : '') + '><span class="error-message" data-e="' + name + '"></span></div>';
    }
    function val(id) { return D.getElementById(u + id).value.trim(); }
    function err(k, t) { var n = form.querySelector('[data-e="' + k + '"]'); if (n) n.textContent = t || ''; }
    function say(t, kind) { msg.className = 'form-message ' + kind; msg.textContent = t; msg.style.display = 'block'; }

    // bank guide: explanation, screenshots, then the upload area
    bank.addEventListener('change', function () {
      var id = bank.value, box = root.querySelector('.bank-explanation'), g = box.querySelector('.image-guide-container'), lab = box.querySelector('.bx-label');
      msg.style.display = 'none'; g.innerHTML = ''; lab.style.display = 'none';
      if (!id) { box.style.display = 'none'; dzWrap.style.display = 'none'; return; }
      box.querySelector('.bx-text').textContent = DATA.explain[id] || '';
      box.style.display = DATA.explain[id] ? 'block' : 'none';
      var list = (DATA.images[id] || []).map(function (n) { return IMG + n.replace('.png', '.webp'); });
      list.forEach(function (src, i) {
        var a = D.createElement('a'); a.href = src; a.className = 'guide-thumbnail'; a.innerHTML = '<img src="' + src + '" alt="הסבר ויזואלי לבנק ' + esc(bank.options[bank.selectedIndex].text) + '" loading="lazy">';
        a.addEventListener('click', function (e) { e.preventDefault(); lightbox(list, i); });
        g.appendChild(a);
      });
      if (list.length) lab.style.display = 'flex';
      dzWrap.style.display = 'block';
    });

    // upload area (one official PDF)
    function setFile(f) {
      err('r', '');
      if (!f) return;
      if (!isPdf(f)) { err('r', L.pdfOnly); return; }
      if (f.size > MAX_BYTES) { err('r', L.tooBig); return; }
      file = f; dz.classList.add('dz-has-files'); dzFile.hidden = false;
      dzFile.innerHTML = '<span></span><button type="button" class="dz-remove" aria-label="הסרת הקובץ">&times;</button>';
      dzFile.firstChild.textContent = f.name;
    }
    function clearFile() { file = null; dzIn.value = ''; dz.classList.remove('dz-has-files'); dzFile.hidden = true; dzFile.innerHTML = ''; }
    dz.addEventListener('click', function (e) { if (e.target.className === 'dz-remove') { clearFile(); return; } dzIn.click(); });
    dz.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); dzIn.click(); } });
    dzIn.addEventListener('change', function () { var f = dzIn.files[0]; if (f) setFile(f); });
    ['dragenter', 'dragover'].forEach(function (n) { dz.addEventListener(n, function (e) { e.preventDefault(); dz.classList.add('dz-over'); }); });
    ['dragleave', 'drop'].forEach(function (n) { dz.addEventListener(n, function (e) { e.preventDefault(); dz.classList.remove('dz-over'); }); });
    dz.addEventListener('drop', function (e) { var f = e.dataTransfer && e.dataTransfer.files[0]; if (f) setFile(f); });

    // legal terms, show more / less
    var lt = root.querySelector('.legal-terms-content'), ltb = root.querySelector('.legal-terms-toggle-btn');
    ltb.addEventListener('click', function () { var open = lt.classList.toggle('open'); lt.style.maxHeight = open ? lt.scrollHeight + 'px' : ''; ltb.textContent = open ? L.less : L.more; });

    function busy(on) {
      btn.disabled = on; loader.style.display = on ? 'block' : 'none'; clearTimeout(t1); clearTimeout(t2);
      if (!on) { bt.textContent = L.submit; return; }
      bt.textContent = L.sending; t1 = setTimeout(function () { bt.textContent = L.scan; }, 1000); t2 = setTimeout(function () { bt.textContent = L.calc; }, 6000);
    }

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      msg.style.display = 'none';
      ['first_name', 'last_name', 'phone', 'email', 'b', 'r'].forEach(function (k) { err(k, ''); });
      var ok = true, ph = val('p').replace(/[\s\-()]/g, '');
      if (!val('f')) { err('first_name', L.first); ok = false; }
      if (!val('l')) { err('last_name', L.last); ok = false; }
      if (!ph) { err('phone', L.phone); ok = false; } else if (!/^(?:(?:\+|00)972|0)?(?:5[0-9]|7[2-9])\d{7}$/.test(ph)) { err('phone', L.phoneBad); ok = false; }
      if (!val('e')) { err('email', L.email); ok = false; } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val('e'))) { err('email', L.emailBad); ok = false; }
      if (!bank.value) { err('b', L.bank); ok = false; } else if (!file) { err('r', L.report); ok = false; }
      if (!ok) return;
      var trap = form.querySelector('input[name="website"]').value;
      busy(true);
      hasPdfHeader(file).then(function (good) {
        if (!good) throw { user: L.pdfOnly };
        return toBase64(file);
      }).then(function (b64) {
        return fetch('/api/refinance-lead', {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ first_name: val('f'), last_name: val('l'), phone_number: val('p'), email: val('e'), bank: bank.options[bank.selectedIndex].text, bank_id: bank.value, page_source: source, website: trap, file: { name: file.name, data: b64 } })
        });
      }).then(function (r) {
        return r.json().catch(function () { return {}; }).then(function (j) {
          if (!r.ok || !j.ok) throw { user: j.error === 'file_type' ? L.pdfOnly : j.error === 'file_size' ? L.tooBig : '' };
          return j;
        });
      }).then(function (j) {
        busy(false);
        if (typeof window.gtag === 'function') window.gtag('event', 'generate_lead', { event_category: 'form', event_label: source });
        if (typeof window.va === 'function') window.va('event', { name: 'lead_submit' });
        say(j && j.sent && !j.uploaded ? 'הפרטים התקבלו, אבל הקובץ לא נשמר. נשמח אם תשלחו אותו לוואטסאפ 050-7700-322' : L.ok, 'success');
        form.reset(); clearFile(); form.hidden = true; root.querySelector('.bank-explanation').style.display = 'none';
        root.querySelector('.response-section').style.display = 'block';
        if (opts.onDone) opts.onDone();
      }).catch(function (x) { busy(false); say((x && x.user) || L.err, 'error'); });
    });
  }

  window.TicoRefiForm = { mount: mount };
  Array.prototype.forEach.call(D.querySelectorAll('[data-refi-form]'), function (el) { mount(el); });
})();
