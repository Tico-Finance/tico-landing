/* Refinance lead form with a balance-report PDF. The PDF + fields go to our own server (/api/smart-lead-report), which feeds SmartNPV. */
(function () {
  'use strict';
  var D = document, form = D.getElementById('reportForm');
  if (!form) return;
  var SHEET_URL = 'https://script.google.com/macros/s/AKfycbxPxMs-PTgr2iFpx7M-izBzzm5-UBwpmryeHsSl8LvdRNOVksgrV63PPUyYTRwp76aTZg/exec';
  var MAX_BYTES = 4 * 1024 * 1024; // keep in step with api/smart-lead-report.js
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var sb = D.getElementById('sub'), box = D.getElementById('errbox'), fileEl = D.getElementById('report');
  function $(id) { return D.getElementById(id); }
  function setErr(id, msg) { $(id).textContent = msg || ''; return !msg; }

  function fail(msg) { sb.dataset.s = 'idle'; box.textContent = msg; box.style.display = 'block'; }
  function isPdf(f) { return f && (f.type === 'application/pdf' || /\.pdf$/i.test(f.name)); }

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    box.style.display = 'none';
    var first = $('first_name').value.trim(), last = $('last_name').value.trim();
    var rawPhone = $('phone').value.trim(), dg = rawPhone.replace(/[^\d]/g, '');
    var email = $('email').value.trim(), bank = $('bank').value, f = fileEl.files && fileEl.files[0];
    var ok = true;
    ok = setErr('fnE', first.length < 2 ? 'כתבו שם פרטי' : '') && ok;
    ok = setErr('lnE', last.length < 1 ? 'כתבו שם משפחה' : '') && ok;
    ok = setErr('phE', (/^0\d{8,9}$/.test(dg) || /^972\d{8,9}$/.test(dg)) ? '' : 'כתבו מספר טלפון תקין, למשל 050-0000000') && ok;
    ok = setErr('emE', /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? '' : 'כתבו כתובת מייל תקינה') && ok;
    ok = setErr('bkE', bank ? '' : 'בחרו את הבנק בו מנוהלת המשכנתה') && ok;
    var fileMsg = '';
    if (!f) fileMsg = 'צרפו את דוח היתרות (קובץ PDF)';
    else if (!isPdf(f)) fileMsg = 'אפשר להעלות קובץ PDF בלבד';
    else if (f.size > MAX_BYTES) fileMsg = 'הקובץ גדול מדי. הגודל המרבי הוא 4MB. אפשר לכווץ אותו או להוריד מהבנק מחדש';
    ok = setErr('flE', fileMsg) && ok;
    if (ok && !$('consent').checked) { ok = false; fail('סמנו את אישור הפרטיות כדי להמשיך'); }
    if (!ok) return;

    sb.dataset.s = 'loading';
    var trap = $('website');
    if (trap && trap.value) { // bots fill the hidden field; humans never see it. Pretend success, send nothing.
      sb.dataset.s = 'ok';
      setTimeout(function () { window.location.href = '/thank-you.html'; }, reduce ? 0 : 900);
      return;
    }
    var fields = { first_name: first, last_name: last, phone_number: rawPhone, email: email, bank: bank, page_source: form.getAttribute('data-source') };
    // Apps Script stays as the backup record (no file); SmartNPV is fed through our own server.
    try { fetch(SHEET_URL, { method: 'POST', mode: 'no-cors', body: JSON.stringify({ full_name: first + ' ' + last, phone_number: rawPhone, page_source: fields.page_source }) }).catch(function () {}); } catch (x) {}
    fetch('/api/smart-lead-report', {
      method: 'POST',
      headers: { 'Content-Type': 'application/octet-stream', 'X-Lead': encodeURIComponent(JSON.stringify(fields)) },
      body: f
    }).then(function (r) {
      if (r.status === 413) return fail('הקובץ גדול מדי. הגודל המרבי הוא 4MB.');
      if (r.status === 415) return fail('אפשר להעלות קובץ PDF בלבד.');
      if (!r.ok) return fail('לא הצלחנו לשלוח כרגע. נסו שוב או כתבו לי בוואטסאפ.');
      if (typeof window.gtag === 'function') window.gtag('event', 'generate_lead', { event_category: 'form', event_label: fields.page_source });
      sb.dataset.s = 'ok';
      setTimeout(function () { window.location.href = '/thank-you.html'; }, reduce ? 0 : 900);
    }, function () { fail('לא הצלחנו לשלוח כרגע. נסו שוב או כתבו לי בוואטסאפ.'); });
  });
})();
