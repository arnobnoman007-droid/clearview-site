// Shared helpers for the ClearView server functions (runs on Vercel, never in the browser).
// Secrets come from Vercel → Project → Settings → Environment Variables.

const env = (k, d = '') => (process.env[k] || d).trim();
const SB_URL = () => env('SUPABASE_URL').replace(/\/$/, '');
const SB_KEY = () => env('SUPABASE_SERVICE_ROLE_KEY');

function assertConfigured() {
  if (!SB_URL() || !SB_KEY()) {
    const e = new Error('Booking is not set up yet (missing SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY).');
    e.status = 503; throw e;
  }
}

// ---- Supabase REST (service role: bypasses RLS, server only) ----
async function sb(path, { method = 'GET', body, prefer } = {}) {
  assertConfigured();
  // new-style keys (sb_secret_…) go only in the apikey header; old JWT keys go in both
  const headers = { apikey: SB_KEY(), 'Content-Type': 'application/json', ...(SB_KEY().startsWith('sb_') ? {} : { Authorization: `Bearer ${SB_KEY()}` }) };
  if (prefer) headers.Prefer = prefer;
  const r = await fetch(`${SB_URL()}/rest/v1/${path}`, { method, headers, body: body ? JSON.stringify(body) : undefined });
  const text = await r.text();
  let data = null; try { data = text ? JSON.parse(text) : null; } catch { data = text; }
  if (!r.ok) {
    const e = new Error((data && (data.message || data.hint)) || `Database error ${r.status}`);
    e.status = r.status; e.db = data; throw e;
  }
  return data;
}
const rpc = (fn, args) => sb(`rpc/${fn}`, { method: 'POST', body: args });

async function getSettings() {
  const rows = await sb('settings?id=eq.1&select=*');
  if (!rows || !rows[0]) throw Object.assign(new Error('Settings row missing — run supabase/setup.sql'), { status: 500 });
  return rows[0];
}

// ---- request helpers ----
function body(req) {
  if (req.body && typeof req.body === 'object') return req.body;
  try { return JSON.parse(req.body || '{}'); } catch { return {}; }
}
function send(res, status, data) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(data));
}
function fail(res, err) {
  const status = err.status && err.status < 600 ? err.status : 500;
  if (status >= 500) console.error(err.db || err);
  send(res, status >= 500 && status !== 503 ? 500 : status, { error: status >= 500 && status !== 503 ? 'Server error. Please try again or call us.' : err.message });
}
const clean = (v, max = 200) => String(v == null ? '' : v).replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, max);
const cleanMulti = (v, max = 2000) => String(v == null ? '' : v).replace(/[\u0000-\u0009\u000b-\u001f\u007f]/g, ' ').trim().slice(0, max);
const isEmail = (v) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v);
const isPhone = (v) => /^[0-9()+.\-\s]{7,20}$/.test(v) && (v.match(/\d/g) || []).length >= 7;
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// ---- time helpers (all times are the business's local time zone) ----
const pad = (n) => String(n).padStart(2, '0');
function nowInTz(tz) {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', {
    timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
  }).formatToParts(new Date()).map((x) => [x.type, x.value]));
  return { date: `${p.year}-${p.month}-${p.day}`, minutes: (+p.hour) * 60 + (+p.minute) };
}
const toMin = (t) => { const [h, m] = String(t).split(':').map(Number); return h * 60 + m; };
const toHHMM = (m) => `${pad(Math.floor(m / 60))}:${pad(m % 60)}`;
function timeLabel(t) {
  const m = toMin(t); let h = Math.floor(m / 60); const ap = h >= 12 ? 'PM' : 'AM'; h = h % 12 || 12;
  return `${h}:${pad(m % 60)} ${ap}`;
}
const dayNum = (d) => Date.UTC(+d.slice(0, 4), +d.slice(5, 7) - 1, +d.slice(8, 10)) / 86400000;
const addDays = (d, n) => { const x = new Date((dayNum(d) + n) * 86400000); return x.toISOString().slice(0, 10); };
const dow = (d) => new Date(dayNum(d) * 86400000).getUTCDay();
function dateLabel(d, opts = { weekday: 'short', month: 'short', day: 'numeric' }) {
  return new Date(dayNum(d) * 86400000).toLocaleDateString('en-US', { ...opts, timeZone: 'UTC' });
}
const isDate = (d) => /^\d{4}-\d{2}-\d{2}$/.test(d) && !isNaN(dayNum(d)) && new Date(dayNum(d) * 86400000).toISOString().slice(0, 10) === d;

function slotTimes(s) {
  const out = []; const start = toMin(s.start_time); const end = toMin(s.end_time);
  for (let m = start; m < end; m += s.slot_minutes) out.push(toHHMM(m));
  return out;
}

/* Works out which days/times are free between two dates (inclusive). */
async function availability(s, from, to) {
  const now = nowInTz(s.timezone);
  const lastDay = addDays(now.date, s.max_days_ahead);
  const [blocked, booked] = await Promise.all([
    sb(`blocked_dates?select=day&day=gte.${from}&day=lte.${to}`),
    sb(`bookings?select=booking_date,slot_time&status=in.(pending,confirmed)&booking_date=gte.${from}&booking_date=lte.${to}`),
  ]);
  const blockedSet = new Set(blocked.map((b) => b.day));
  const count = {};
  booked.forEach((b) => { const k = `${b.booking_date} ${String(b.slot_time).slice(0, 5)}`; count[k] = (count[k] || 0) + 1; });
  const times = slotTimes(s);
  const nowAbs = dayNum(now.date) * 1440 + now.minutes;
  const result = {};
  for (let d = from; dayNum(d) <= dayNum(to); d = addDays(d, 1)) {
    let state = 'open'; const slots = [];
    if (dayNum(d) < dayNum(now.date) || dayNum(d) > dayNum(lastDay)) state = 'unavailable';
    else if (!s.working_days.includes(dow(d)) || blockedSet.has(d)) state = 'closed';
    if (state === 'open') {
      for (const t of times) {
        const tooSoon = dayNum(d) * 1440 + toMin(t) < nowAbs + s.min_notice_hours * 60;
        const full = (count[`${d} ${t}`] || 0) >= s.jobs_per_slot;
        slots.push({ time: t, label: timeLabel(t), available: !tooSoon && !full, reason: tooSoon ? 'past' : full ? 'booked' : '' });
      }
      if (!slots.some((x) => x.available)) state = 'full';
    }
    result[d] = { state, slots };
  }
  return { days: result, today: now.date, lastDay };
}

// ---- email (Resend) ----
async function sendEmail({ to, subject, html, replyTo }) {
  const key = env('RESEND_API_KEY');
  if (!key || !to) return { skipped: true };
  try {
    const r = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        from: env('FROM_EMAIL', 'ClearView Pressure Washing <onboarding@resend.dev>'),
        to: Array.isArray(to) ? to : [to], subject, html, ...(replyTo ? { reply_to: replyTo } : {}),
      }),
    });
    if (!r.ok) console.error('Resend error', r.status, await r.text());
    return { ok: r.ok };
  } catch (e) { console.error('Resend failed', e); return { ok: false }; }
}

const BRAND = () => env('BUSINESS_NAME', 'ClearView Pressure Washing');
function emailLayout(title, intro, rows, footer = '') {
  const tr = rows.map(([k, v]) => `<tr><td style="padding:8px 0;color:#4A6078;width:150px;vertical-align:top">${esc(k)}</td><td style="padding:8px 0;color:#0B1F33;font-weight:600">${v}</td></tr>`).join('');
  return `<div style="background:#F3F7FB;padding:32px 12px;font-family:Arial,Helvetica,sans-serif">
<div style="max-width:560px;margin:0 auto;background:#fff;border-radius:16px;overflow:hidden;border:1px solid #E3EAF2">
<div style="background:#0B1F33;color:#fff;padding:22px 28px;font-size:20px;font-weight:700">${esc(BRAND())}</div>
<div style="padding:28px"><h1 style="margin:0 0 10px;font-size:22px;color:#0B1F33">${esc(title)}</h1>
<p style="margin:0 0 18px;color:#4A6078;line-height:1.6">${intro}</p>
<table style="width:100%;border-collapse:collapse;font-size:15px">${tr}</table>
${footer ? `<p style="margin:20px 0 0;color:#4A6078;line-height:1.6;font-size:14px">${footer}</p>` : ''}
</div></div></div>`;
}

async function ownerEmail(settings) {
  return env('OWNER_EMAIL') || (settings && settings.owner_email) || '';
}

module.exports = {
  env, sb, rpc, getSettings, body, send, fail, clean, cleanMulti, isEmail, isPhone, esc,
  nowInTz, timeLabel, dateLabel, addDays, isDate, slotTimes, availability, toMin,
  sendEmail, emailLayout, ownerEmail, BRAND,
};
