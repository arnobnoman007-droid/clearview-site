// POST /api/book → saves a booking (instantly confirmed or pending) and emails customer + owner
const L = require('./_lib');

const ERR = {
  SLOT_TAKEN: [409, 'Sorry, that time was just booked by someone else. Please pick another time.'],
  DAY_CLOSED: [409, 'We are closed on that day. Please pick another date.'],
  DAY_BLOCKED: [409, 'That day is not available. Please pick another date.'],
  BAD_SLOT: [400, 'That time is not one of our booking times. Please pick another.'],
};

module.exports = async (req, res) => {
  try {
    if (req.method !== 'POST') return L.send(res, 405, { error: 'Method not allowed' });
    const b = L.body(req);
    if (b.website) return L.send(res, 400, { error: 'Request blocked.' }); // spam trap

    const f = {
      name: L.clean(b.name, 80), phone: L.clean(b.phone, 20), email: L.clean(b.email, 120).toLowerCase(),
      address: L.clean(b.address, 160), notes: L.cleanMulti(b.notes, 2000), home_size: L.clean(b.home_size, 40),
      booking_date: L.clean(b.date, 10), slot_time: L.clean(b.time, 5), sms_reminder: b.sms_reminder !== false,
    };
    const problems = [];
    if (f.name.length < 2) problems.push('your name');
    if (!L.isPhone(f.phone)) problems.push('a valid phone number');
    if (!L.isEmail(f.email)) problems.push('a valid email');
    if (f.address.length < 5) problems.push('the service address');
    if (!L.isDate(f.booking_date) || !/^\d{2}:\d{2}$/.test(f.slot_time)) problems.push('a date and time');
    const ids = Array.isArray(b.services) ? b.services.map((x) => L.clean(x, 30)).filter(Boolean).slice(0, 20) : [];
    if (!ids.length) problems.push('at least one service');
    if (problems.length) return L.send(res, 400, { error: 'Please add ' + problems.join(', ') + '.' });

    // prices come from the database, never from the browser
    const svc = await L.sb(`services?select=id,name,price,unit&active=is.true&id=in.(${ids.map(encodeURIComponent).join(',')})`);
    if (!svc.length) return L.send(res, 400, { error: 'Please choose at least one service.' });
    const total = svc.reduce((a, s) => a + Number(s.price), 0);

    // check the slot is still open, in the future and inside the booking window
    const s = await L.getSettings();
    const a = await L.availability(s, f.booking_date, f.booking_date);
    const slot = (a.days[f.booking_date].slots || []).find((x) => x.time === f.slot_time);
    if (!slot || !slot.available) {
      return L.send(res, 409, { error: slot && slot.reason === 'booked' ? ERR.SLOT_TAKEN[1] : 'That time is no longer available. Please pick another.' });
    }

    const photos = Array.isArray(b.photos) ? b.photos.filter((p) => typeof p === 'string' && /^bookings\/[\w.\-]+$/.test(p)).slice(0, 5) : [];
    let saved;
    try {
      saved = await L.rpc('create_booking', { p: { ...f, services: svc, est_total: total, photos } });
    } catch (e) {
      const code = Object.keys(ERR).find((k) => String(e.message).includes(k));
      if (code) return L.send(res, ERR[code][0], { error: ERR[code][1] });
      throw e;
    }

    const dLabel = L.dateLabel(f.booking_date, { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' });
    const tLabel = slot.label;
    const confirmed = saved.status === 'confirmed';
    const list = svc.map((x) => `${L.esc(x.name)} — $${Number(x.price).toFixed(0)}${L.esc(x.unit || '')}`).join('<br>');
    const owner = await L.ownerEmail(s);

    await Promise.all([
      L.sendEmail({
        to: f.email, replyTo: owner || undefined,
        subject: `${confirmed ? 'Booking confirmed' : 'Booking request received'} – ${dLabel} at ${tLabel} (${saved.ref})`,
        html: L.emailLayout(confirmed ? "You're booked!" : 'We got your booking request',
          confirmed ? `Hi ${L.esc(f.name.split(' ')[0])}, thanks for booking with us. Here are your details:`
                    : `Hi ${L.esc(f.name.split(' ')[0])}, thanks! We'll confirm your appointment shortly. Here's what you asked for:`,
          [['Booking #', L.esc(saved.ref)], ['Date', L.esc(dLabel)], ['Arrival', `${L.esc(tLabel)} (30-minute window)`],
           ['Address', L.esc(f.address)], ['Services', list], ['Estimated total', `$${total.toFixed(0)}`]],
          'Prices are starting prices; we confirm the final price on site before we start. You pay after the job is done. Need to change something? Just reply to this email.'),
      }),
      owner && L.sendEmail({
        to: owner, replyTo: f.email,
        subject: `New booking ${saved.ref}: ${dLabel} ${tLabel} – ${f.name}${confirmed ? '' : ' (needs approval)'}`,
        html: L.emailLayout(confirmed ? 'New booking (confirmed)' : 'New booking — waiting for your approval',
          confirmed ? 'A customer just booked online.' : 'Open your admin page to confirm or cancel it.',
          [['Booking #', L.esc(saved.ref)], ['Date', L.esc(dLabel)], ['Arrival', L.esc(tLabel)], ['Name', L.esc(f.name)],
           ['Phone', L.esc(f.phone)], ['Email', L.esc(f.email)], ['Address', L.esc(f.address)], ['Home size', L.esc(f.home_size || '—')],
           ['Services', list], ['Estimated total', `$${total.toFixed(0)}`], ['Notes', L.esc(f.notes || '—').replace(/\n/g, '<br>')],
           ['Photos', photos.length ? `${photos.length} attached (see admin page)` : 'None'], ['Text reminder', f.sms_reminder ? 'Yes' : 'No']]),
      }),
    ]);

    return L.send(res, 200, { ref: saved.ref, status: saved.status, date: dLabel, time: tLabel, total, services: svc });
  } catch (e) { return L.fail(res, e); }
};
