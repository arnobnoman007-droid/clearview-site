// POST /api/admin-notify → emails a customer after the owner confirms, cancels or reschedules.
// Only works for a logged-in admin (checked with their Supabase login token).
const L = require('./_lib');

module.exports = async (req, res) => {
  try {
    if (req.method !== 'POST') return L.send(res, 405, { error: 'Method not allowed' });
    const token = String(req.headers.authorization || '').replace(/^Bearer\s+/i, '');
    if (!token) return L.send(res, 401, { error: 'Not logged in' });
    const u = await fetch(`${L.env('SUPABASE_URL').replace(/\/$/, '')}/auth/v1/user`, {
      headers: { apikey: L.env('SUPABASE_SERVICE_ROLE_KEY'), Authorization: `Bearer ${token}` },
    });
    if (!u.ok) return L.send(res, 401, { error: 'Not logged in' });
    const user = await u.json();
    const isAdmin = await L.sb(`admins?select=user_id&user_id=eq.${encodeURIComponent(user.id)}`);
    if (!isAdmin.length) return L.send(res, 403, { error: 'Not an admin' });

    const { id, action } = L.body(req);
    if (!['confirmed', 'cancelled', 'rescheduled'].includes(action)) return L.send(res, 400, { error: 'Bad action' });
    const rows = await L.sb(`bookings?select=*&id=eq.${encodeURIComponent(id)}`);
    const bk = rows[0];
    if (!bk) return L.send(res, 404, { error: 'Booking not found' });

    const s = await L.getSettings();
    const owner = await L.ownerEmail(s);
    const dLabel = L.dateLabel(bk.booking_date, { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' });
    const tLabel = L.timeLabel(bk.slot_time);
    const first = L.esc(bk.name.split(' ')[0]);
    const T = {
      confirmed: ['Your booking is confirmed', `Hi ${first}, great news, your appointment is confirmed.`],
      cancelled: ['Your booking was cancelled', `Hi ${first}, your appointment below has been cancelled. If this is a mistake or you'd like a new time, just reply to this email or book again on our website.`],
      rescheduled: ['Your booking has a new time', `Hi ${first}, your appointment has been moved. Here are the updated details:`],
    }[action];
    await L.sendEmail({
      to: bk.email, replyTo: owner || undefined, subject: `${T[0]} – ${bk.ref}`,
      html: L.emailLayout(T[0], T[1], [['Booking #', L.esc(bk.ref)], ['Date', L.esc(dLabel)], ['Arrival', L.esc(tLabel)], ['Address', L.esc(bk.address)]]),
    });
    return L.send(res, 200, { ok: true });
  } catch (e) { return L.fail(res, e); }
};
