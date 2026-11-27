// GET /api/availability?month=2026-12   → which days are open / full / closed
// GET /api/availability?date=2026-12-03 → time slots for one day
// GET /api/availability?next=1          → first free slot (for the homepage)
const L = require('./_lib');

module.exports = async (req, res) => {
  try {
    if (req.method !== 'GET') return L.send(res, 405, { error: 'Method not allowed' });
    const q = req.query || Object.fromEntries(new URL(req.url, 'http://x').searchParams);
    const s = await L.getSettings();

    if (q.date) {
      if (!L.isDate(q.date)) return L.send(res, 400, { error: 'Bad date' });
      const a = await L.availability(s, q.date, q.date);
      const d = a.days[q.date];
      return L.send(res, 200, { date: q.date, state: d.state, slots: d.slots });
    }

    if (q.next) {
      const now = L.nowInTz(s.timezone);
      const a = await L.availability(s, now.date, L.addDays(now.date, Math.min(s.max_days_ahead, 45)));
      for (const [d, v] of Object.entries(a.days)) {
        const slot = v.slots.find((x) => x.available);
        if (slot) return L.send(res, 200, { next: { date: d, time: slot.time, label: `${L.dateLabel(d)} · ${slot.label}` } });
      }
      return L.send(res, 200, { next: null });
    }

    const month = /^\d{4}-\d{2}$/.test(q.month || '') ? q.month : L.nowInTz(s.timezone).date.slice(0, 7);
    const first = `${month}-01`;
    const [y, m] = month.split('-').map(Number);
    const last = new Date(Date.UTC(y, m, 0)).toISOString().slice(0, 10);
    const a = await L.availability(s, first, last);
    const days = Object.fromEntries(Object.entries(a.days).map(([d, v]) => [d, v.state]));
    return L.send(res, 200, {
      month, days, today: a.today, lastDay: a.lastDay,
      mode: s.booking_mode,
    });
  } catch (e) { return L.fail(res, e); }
};
