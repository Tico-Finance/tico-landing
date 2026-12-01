// Refinance form -> SmartNPV: opens a lead, attaches the balance report to the lead's file, notifies Chico.
// Replaces the paid SmartNPV embedded form (Leads_balance_report). The API key stays on the server.
//
// Env vars (Vercel -> Settings -> Environment Variables):
//   SMART_API_KEY             required (same key as /api/smart-lead)
//   SMART_STATUS_ID           optional, "ליד חדש מהאתר" = 5687
//   SMART_CAMPAIGN_ID / SMART_CAMPAIGN_MAP   optional, same meaning as in /api/smart-lead (map key = page_source)
//   SMART_BALANCE_DOC_TYPE    optional, id from "סוגי מסמכים בתיק הלקוח" (default 40 = מסמך כללי)
//   RESEND_API_KEY, NOTIFY_EMAIL, NOTIFY_FROM   optional: e-mail alert for every new lead (skipped when unset)

const ALLOWED_HOSTS = ['ticofinance.co.il', 'www.ticofinance.co.il'];
const MAX_FILES = 3;
const MAX_TOTAL_BYTES = 3.1 * 1024 * 1024; // Vercel limits the request body to ~4.5MB, base64 adds a third

const hits = new Map();
const phones = new Map();
const IP_LIMIT = 5, IP_WINDOW = 10 * 60 * 1000, PHONE_WINDOW = 24 * 60 * 60 * 1000;

module.exports = async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ ok: false, error: 'method' });
  if (!allowedOrigin(req)) return res.status(403).json({ ok: false, error: 'origin' });
  const key = process.env.SMART_API_KEY;
  if (!key) return res.status(500).json({ ok: false, error: 'not_configured' });

  const ip = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim() || 'unknown';
  if (tooMany(ip)) return res.status(429).json({ ok: false, error: 'rate' });

  const body = typeof req.body === 'string' ? safeParse(req.body) : (req.body || {});
  if (body.website) return res.status(200).json({ ok: true }); // honeypot: pretend success
  const name = String(body.full_name || '').trim().slice(0, 100);
  const phone = normalizePhone(body.phone_number);
  const source = String(body.page_source || 'website_refinance').trim().slice(0, 60);
  const bank = String(body.bank || '').trim().slice(0, 40);
  if (name.length < 2 || !phone) return res.status(400).json({ ok: false, error: 'invalid' });
  if (!body.consent) return res.status(400).json({ ok: false, error: 'consent' });

  const files = [];
  let total = 0;
  for (const f of (Array.isArray(body.files) ? body.files : []).slice(0, MAX_FILES)) {
    const buf = Buffer.from(String(f && f.data || ''), 'base64');
    const kind = sniff(buf);
    if (!kind) return res.status(400).json({ ok: false, error: 'file_type' });
    total += buf.length;
    if (total > MAX_TOTAL_BYTES) return res.status(413).json({ ok: false, error: 'file_size' });
    files.push({ buf, kind, name: cleanName(f.name, kind.ext, files.length + 1) });
  }

  if (seenPhone(phone)) return res.status(200).json({ ok: true, duplicate: true });

  const parts = name.split(/\s+/);
  const first = parts.shift();
  const last = parts.join(' ');
  let campaign = process.env.SMART_CAMPAIGN_ID || '';
  try {
    const map = JSON.parse(process.env.SMART_CAMPAIGN_MAP || '{}');
    if (map[source]) campaign = String(map[source]);
  } catch (e) { /* bad map: keep default */ }

  const form = new URLSearchParams();
  form.set('api_key', key);
  form.set('params[lead]', '1');
  form.set('params[firstname_1]', first);
  if (last) form.set('params[lastname_1]', last);
  form.set('params[phone_1]', phone);
  if (process.env.SMART_STATUS_ID) form.set('params[status]', process.env.SMART_STATUS_ID);
  if (campaign) form.set('params[campaign]', campaign);
  form.set('params[note_details]', 'ליד מהאתר - בדיקת מיחזור (' + source + ')' +
    (bank ? '\nבנק: ' + bank : '') + '\nדוח יתרות: ' + (files.length ? files.length + ' קבצים הועלו לתיק' : 'לא צורף'));

  let uuid = '', clientUrl = '';
  try {
    const r = await fetch('https://www.snpv.co.il/api/v2/clients/create', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: form,
      signal: AbortSignal.timeout(8000),
    });
    const text = await r.text();
    const data = safeParse(text);
    if (!r.ok || data.response === false || data.status === false || !data.responseID) {
      console.error('SmartNPV create failed', r.status, text.slice(0, 300));
      phones.delete(phone);
      return res.status(502).json({ ok: false, error: 'upstream' });
    }
    uuid = String(data.responseID);
    clientUrl = String(data.responseClientUrl || '');
  } catch (e) {
    console.error('SmartNPV create error', e && e.message);
    phones.delete(phone);
    return res.status(502).json({ ok: false, error: 'upstream' });
  }

  // The lead exists from here on. A failed upload must not fail the visitor's submit: Chico gets the alert and asks for the file.
  let uploaded = 0;
  for (const f of files) {
    try {
      const fd = new FormData();
      fd.set('api_key', key);
      fd.set('uuid', uuid);
      fd.set('document_type', String(process.env.SMART_BALANCE_DOC_TYPE || '40'));
      fd.set('file_name', f.name);
      fd.set('file', new Blob([f.buf], { type: f.kind.mime }), f.name);
      const r = await fetch('https://www.snpv.co.il/api/v2/clients/upload_document', { method: 'POST', body: fd, signal: AbortSignal.timeout(15000) });
      const text = await r.text();
      const data = safeParse(text);
      if (r.ok && data.response !== false) uploaded++;
      else console.error('SmartNPV upload failed', r.status, text.slice(0, 200));
    } catch (e) { console.error('SmartNPV upload error', e && e.message); }
  }

  await notify({ name, phone, bank, source, sent: files.length, uploaded, clientUrl });
  return res.status(200).json({ ok: true, uploaded, sent: files.length });
};

async function notify(d) {
  const k = process.env.RESEND_API_KEY, to = process.env.NOTIFY_EMAIL;
  if (!k || !to) return;
  const warn = d.sent && d.uploaded < d.sent ? '\n\n⚠ ' + (d.sent - d.uploaded) + ' קבצים לא נשמרו בתיק, בקשו מהלקוח לשלוח שוב.' : '';
  const text = 'ליד חדש מהאתר: ' + d.name + '\nטלפון: ' + d.phone + (d.bank ? '\nבנק: ' + d.bank : '') +
    '\nדוח יתרות: ' + (d.sent ? d.uploaded + ' מתוך ' + d.sent + ' קבצים בתיק' : 'לא צורף') +
    '\nמקור: ' + d.source + (d.clientUrl ? '\n\nלתיק: ' + d.clientUrl : '') + warn;
  try {
    await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: 'Bearer ' + k, 'Content-Type': 'application/json' },
      body: JSON.stringify({ from: process.env.NOTIFY_FROM || 'TICO FINANCE <onboarding@resend.dev>', to: [to], subject: 'ליד חדש - מיחזור: ' + d.name, text }),
      signal: AbortSignal.timeout(6000),
    });
  } catch (e) { console.error('notify failed', e && e.message); }
}

function sniff(b) {
  if (b.length < 8) return null;
  if (b.slice(0, 4).toString('latin1') === '%PDF') return { mime: 'application/pdf', ext: 'pdf' };
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return { mime: 'image/jpeg', ext: 'jpg' };
  if (b[0] === 0x89 && b.slice(1, 4).toString('latin1') === 'PNG') return { mime: 'image/png', ext: 'png' };
  return null;
}
function cleanName(n, ext, i) {
  const base = String(n || '').replace(/\.[^.]*$/, '').replace(/[^\w֐-׿ .-]/g, '').trim().slice(0, 50);
  return (base || 'balance-report-' + i) + '.' + ext;
}
function tooMany(ip) {
  const now = Date.now();
  const arr = (hits.get(ip) || []).filter((t) => now - t < IP_WINDOW);
  arr.push(now); hits.set(ip, arr);
  if (hits.size > 5000) hits.clear();
  return arr.length > IP_LIMIT;
}
function seenPhone(p) {
  const now = Date.now(), t = phones.get(p);
  if (t && now - t < PHONE_WINDOW) return true;
  phones.set(p, now);
  if (phones.size > 5000) phones.clear();
  return false;
}
function allowedOrigin(req) {
  const o = req.headers.origin || '';
  if (!o) return true;
  try { const h = new URL(o).hostname; return ALLOWED_HOSTS.includes(h) || h.endsWith('.vercel.app') || h === 'localhost'; } catch (e) { return false; }
}
function normalizePhone(raw) {
  let d = String(raw || '').replace(/[^\d]/g, '');
  if (d.startsWith('972')) d = '0' + d.slice(3);
  return /^0\d{8,9}$/.test(d) ? d : null;
}
function safeParse(s) { try { return JSON.parse(s); } catch (e) { return {}; } }
