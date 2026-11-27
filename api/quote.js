// POST /api/quote → saves a free-quote request and emails the owner (+ a receipt to the customer)
const L = require('./_lib');

module.exports = async (req, res) => {
  try {
    if (req.method !== 'POST') return L.send(res, 405, { error: 'Method not allowed' });
    const b = L.body(req);
    if (b.website) return L.send(res, 400, { error: 'Request blocked.' });
    const f = {
      name: L.clean(b.name, 80), phone: L.clean(b.phone, 20), email: L.clean(b.email, 120).toLowerCase(),
      address: L.clean(b.address, 160), message: L.cleanMulti(b.message, 2000), contact_pref: L.clean(b.contact_pref, 30),
      services: (Array.isArray(b.services) ? b.services : []).map((s) => L.clean(s, 40)).filter(Boolean).slice(0, 10),
      photos: (Array.isArray(b.photos) ? b.photos : []).filter((p) => typeof p === 'string' && /^quotes\/[\w.\-]+$/.test(p)).slice(0, 5),
    };
    const problems = [];
    if (f.name.length < 2) problems.push('your name');
    if (!L.isPhone(f.phone)) problems.push('a valid phone number');
    if (!L.isEmail(f.email)) problems.push('a valid email');
    if (!f.services.length) problems.push('at least one service');
    if (problems.length) return L.send(res, 400, { error: 'Please add ' + problems.join(', ') + '.' });

    await L.sb('quote_requests', { method: 'POST', body: f, prefer: 'return=minimal' });

    const s = await L.getSettings().catch(() => null);
    const owner = await L.ownerEmail(s);
    await Promise.all([
      owner && L.sendEmail({
        to: owner, replyTo: f.email, subject: `New quote request – ${f.name} (${f.services.join(', ')})`,
        html: L.emailLayout('New free quote request', 'Someone asked for a quote on your website.', [
          ['Name', L.esc(f.name)], ['Phone', L.esc(f.phone)], ['Email', L.esc(f.email)], ['Address', L.esc(f.address || '—')],
          ['Services', L.esc(f.services.join(', '))], ['Prefers', L.esc(f.contact_pref || '—')],
          ['Message', L.esc(f.message || '—').replace(/\n/g, '<br>')], ['Photos', f.photos.length ? `${f.photos.length} attached (see admin page)` : 'None']]),
      }),
      L.sendEmail({
        to: f.email, replyTo: owner || undefined, subject: `We got your quote request – ${L.BRAND()}`,
        html: L.emailLayout('Thanks for your request!', `Hi ${L.esc(f.name.split(' ')[0])}, we received your request and will get back to you with a price shortly.`,
          [['Services', L.esc(f.services.join(', '))], ['We’ll contact you by', L.esc(f.contact_pref || 'phone')]]),
      }),
    ]);
    return L.send(res, 200, { ok: true });
  } catch (e) { return L.fail(res, e); }
};
