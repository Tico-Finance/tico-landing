// Server-side bridge for the refinance forms (/check/ and /refinance/):
// website form (name, phone, email, bank + balance-report PDF) -> SmartNPV
//   1) POST /api/v2/clients/create (lead=1)  -> returns responseID (the client uuid)
//   2) POST /api/v2/clients/upload_document  -> attaches the PDF to that lead
// The API key lives only in Vercel env vars and is never sent to the browser.
//
// Request: POST, body = the raw PDF bytes (Content-Type: application/octet-stream),
// the text fields travel in the X-Lead header as encodeURIComponent(JSON).
//
// Env vars (same as api/smart-lead.js):
//   SMART_API_KEY          required
//   SMART_STATUS_ID        optional
//   SMART_CAMPAIGN_MAP     optional JSON by source, e.g. {"refinance":"123"}
//   SMART_REPORT_DOC_TYPE  optional document_type id (table "סוגי מסמכים בתיק הלקוח"); without it the file is not classified

const ALLOWED_HOSTS = ['ticofinance.co.il', 'www.ticofinance.co.il'];
const MAX_BYTES = 4 * 1024 * 1024; // Vercel functions accept ~4.5MB request bodies
const BANKS = ['לאומי', 'מזרחי טפחות', 'הפועלים', 'דיסקונט', 'ירושלים', 'מרכנתיל', 'הבינלאומי'];
const BUILTIN_CAMPAIGNS = { 'check-instagram': '1035' }; // SNPV campaign 'רשתות חברתיות - דף check'

const hits = new Map();
const phones = new Map();
const IP_LIMIT = 5, IP_WINDOW = 10 * 60 * 1000, PHONE_WINDOW = 24 * 60 * 60 * 1000;

function tooMany(ip) {
  const now = Date.now();
  const arr = (hits.get(ip) || []).filter((t) => now - t < IP_WINDOW);
  arr.push(now);
  hits.set(ip, arr);
  if (hits.size > 5000) hits.clear();
  return arr.length > IP_LIMIT;
}
function seenPhone(phone) {
  const now = Date.now();
  const t = phones.get(phone);
  if (t && now - t < PHONE_WINDOW) return true;
  phones.set(phone, now);
  if (phones.size > 5000) phones.clear();
  return false;
}
function allowedOrigin(req) {
  const o = req.headers.origin || '';
  if (!o) return true;
  try {
    const h = new URL(o).hostname;
    return ALLOWED_HOSTS.includes(h) || h.endsWith('.vercel.app') || h === 'localhost';
  } catch (e) { return false; }
}
function normalizePhone(raw) {
  let d = String(raw || '').replace(/[^\d]/g, '');
  if (d.startsWith('972')) d = '0' + d.slice(3);
  return /^0\d{8,9}$/.test(d) ? d : null;
}
function safeParse(s) { try { return JSON.parse(s); } catch (e) { return {}; } }

async function readBody(req) {
  if (Buffer.isBuffer(req.body)) return req.body;
  const chunks = [];
  let size = 0;
  for await (const c of req) {
    size += c.length;
    if (size > MAX_BYTES + 4096) throw new Error('too_big');
    chunks.push(c);
  }
  return Buffer.concat(chunks);
}

async function smartPost(path, body) {
  const r = await fetch('https://www.snpv.co.il/api/v2/clients/' + path, {
    method: 'POST',
    headers: body instanceof URLSearchParams ? { 'Content-Type': 'application/x-www-form-urlencoded' } : undefined,
    body,
    signal: AbortSignal.timeout(20000),
  });
  const text = await r.text();
  const data = safeParse(text);
  // SmartNPV can answer HTTP 200 with a failure in the body, so check both.
  const ok = r.ok && data.response !== false && data.status !== false;
  return { ok, data, text, status: r.status };
}

async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ ok: false, error: 'method' });
  if (!allowedOrigin(req)) { console.log('smart-report blocked: origin', req.headers.origin); return res.status(403).json({ ok: false, error: 'origin' }); }

  const key = process.env.SMART_API_KEY;
  if (!key) return res.status(500).json({ ok: false, error: 'not_configured' });

  const ip = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim() || 'unknown';
  if (tooMany(ip)) { console.log('smart-report blocked: rate limit', ip); return res.status(429).json({ ok: false, error: 'rate' }); }

  const fields = safeParse(decodeURIComponent(String(req.headers['x-lead'] || '')));
  const first = String(fields.first_name || '').trim().slice(0, 60);
  const last = String(fields.last_name || '').trim().slice(0, 60);
  const email = String(fields.email || '').trim().slice(0, 120);
  const bank = String(fields.bank || '').trim();
  const source = String(fields.page_source || '').trim().slice(0, 60);
  const proc = String(fields.process || '').trim().slice(0, 80);
  const answers = String(fields.answers || '').trim().slice(0, 300);
  const phone = normalizePhone(fields.phone_number);
  if (fields.website) { console.log('smart-report blocked: honeypot filled'); return res.status(200).json({ ok: true }); }
  if (first.length < 2 || last.length < 1 || !phone || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !BANKS.includes(bank)) {
    console.log('smart-report rejected: invalid fields'); return res.status(400).json({ ok: false, error: 'invalid' });
  }

  let file;
  try { file = await readBody(req); } catch (e) { return res.status(413).json({ ok: false, error: 'too_big' }); }
  if (!file || !file.length) return res.status(400).json({ ok: false, error: 'no_file' });
  if (file.length > MAX_BYTES) return res.status(413).json({ ok: false, error: 'too_big' });
  if (file.slice(0, 5).toString('latin1') !== '%PDF-') return res.status(415).json({ ok: false, error: 'not_pdf' });

  if (seenPhone(phone)) { console.log('smart-report skipped: duplicate phone', source); return res.status(200).json({ ok: true, duplicate: true }); }

  let campaign = process.env.SMART_CAMPAIGN_ID || '';
  try {
    const map = JSON.parse(process.env.SMART_CAMPAIGN_MAP || '{}');
    if (map[source]) campaign = String(map[source]);
    else if (BUILTIN_CAMPAIGNS[source]) campaign = BUILTIN_CAMPAIGNS[source];
  } catch (e) { if (BUILTIN_CAMPAIGNS[source]) campaign = BUILTIN_CAMPAIGNS[source]; }

  const form = new URLSearchParams();
  form.set('api_key', key);
  form.set('params[lead]', '1');
  form.set('params[firstname_1]', first);
  form.set('params[lastname_1]', last);
  form.set('params[phone_1]', phone);
  form.set('params[email_1]', email);
  if (process.env.SMART_STATUS_ID) form.set('params[status]', process.env.SMART_STATUS_ID);
  if (campaign) form.set('params[campaign]', campaign);
  form.set('params[note_details]', 'ליד מהאתר (' + source + ')' + (proc ? '\nמסלול: ' + proc : '') + (answers ? '\nתשובות: ' + answers : '') + '\nבנק: ' + bank + '\nדוח יתרות: מצורף כ-PDF');

  try {
    const created = await smartPost('create', form);
    const uuid = created.data && created.data.responseID;
    if (!created.ok || !uuid) {
      console.error('SmartNPV create error', created.status, created.text.slice(0, 300));
      phones.delete(phone);
      return res.status(502).json({ ok: false, error: 'upstream' });
    }

    const up = new FormData();
    up.set('api_key', key);
    up.set('uuid', String(uuid));
    if (process.env.SMART_REPORT_DOC_TYPE) up.set('document_type', process.env.SMART_REPORT_DOC_TYPE);
    up.set('file_name', 'דוח יתרות ' + first + ' ' + last + '.pdf');
    up.set('file', new Blob([file], { type: 'application/pdf' }), 'balance-report.pdf');
    const uploaded = await smartPost('upload_document', up);
    if (!uploaded.ok) {
      // The lead already exists. Leave a note on it so nobody waits for a file that never arrived.
      console.error('SmartNPV upload error', uploaded.status, uploaded.text.slice(0, 300));
      const note = new URLSearchParams();
      note.set('api_key', key);
      note.set('uuid', String(uuid));
      note.set('params[text]', 'שים לב: הלקוח ניסה להעלות דוח יתרות מהאתר וההעלאה נכשלה. יש לבקש ממנו את הדוח.');
      note.set('params[sticky]', '1');
      await smartPost('add_documentation', note).catch(() => {});
      return res.status(200).json({ ok: true, uploaded: false });
    }
    console.log('SmartNPV lead + report created', source);
    return res.status(200).json({ ok: true, uploaded: true });
  } catch (e) {
    console.error('SmartNPV request failed', e && e.message);
    phones.delete(phone);
    return res.status(502).json({ ok: false, error: 'upstream' });
  }
}

module.exports = handler;
module.exports.config = { api: { bodyParser: false } };
