/* ClearView — owner admin panel (talks to Supabase directly with the owner's login) */
(function () {
  const C = window.SITE_CONFIG || {};
  const URL_ = (C.supabaseUrl || '').replace(/\/$/, '');
  const ANON = C.supabaseAnonKey || '';
  const $ = (s, el = document) => el.querySelector(s);
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const money = (n) => '$' + Number(n || 0).toLocaleString('en-US', { maximumFractionDigits: 0 });
  const pad = (n) => String(n).padStart(2, '0');
  const toMin = (t) => { const [h, m] = String(t).split(':').map(Number); return h * 60 + m; };
  const tLabel = (t) => { const m = toMin(t); let h = Math.floor(m / 60); const ap = h >= 12 ? 'PM' : 'AM'; h = h % 12 || 12; return `${h}:${pad(m % 60)} ${ap}`; };
  const dLabel = (d, o = { weekday: 'short', month: 'short', day: 'numeric' }) => new Date(d + 'T00:00:00Z').toLocaleDateString('en-US', { ...o, timeZone: 'UTC' });
  const todayStr = () => { const n = new Date(); return `${n.getFullYear()}-${pad(n.getMonth() + 1)}-${pad(n.getDate())}`; };

  /* ---------------- session (Supabase Auth) ---------------- */
  const store = {
    get() { try { return JSON.parse(localStorage.getItem('cv_admin') || 'null'); } catch { return null; } },
    set(v) { try { v ? localStorage.setItem('cv_admin', JSON.stringify(v)) : localStorage.removeItem('cv_admin'); } catch {} },
  };
  let session = store.get();

  async function auth(path, body, token) {
    const r = await fetch(`${URL_}/auth/v1/${path}`, {
      method: body ? 'POST' : 'GET',
      headers: { apikey: ANON, 'Content-Type': 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {}) },
      body: body ? JSON.stringify(body) : undefined,
    });
    const d = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(d.error_description || d.msg || d.message || 'Login failed');
    return d;
  }
  function saveSession(d) {
    session = { access: d.access_token, refresh: d.refresh_token, exp: Date.now() + (d.expires_in - 60) * 1000, email: d.user && d.user.email };
    store.set(session);
  }
  async function token() {
    if (!session) throw new Error('Not logged in');
    if (Date.now() > session.exp) {
      try { saveSession(await auth('token?grant_type=refresh_token', { refresh_token: session.refresh })); }
      catch (e) { logout(); throw e; }
    }
    return session.access;
  }
  async function db(path, { method = 'GET', body, prefer } = {}) {
    const t = await token();
    const r = await fetch(`${URL_}/rest/v1/${path}`, {
      method, body: body ? JSON.stringify(body) : undefined,
      headers: { apikey: ANON, Authorization: 'Bearer ' + t, 'Content-Type': 'application/json', ...(prefer ? { Prefer: prefer } : {}) },
    });
    const txt = await r.text(); let d = null; try { d = txt ? JSON.parse(txt) : null; } catch { d = txt; }
    if (r.status === 401) { logout(); throw new Error('Session expired. Please log in again.'); }
    if (!r.ok) throw new Error((d && d.message) || 'Save failed');
    return d;
  }
  function logout() {
    if (session) fetch(`${URL_}/auth/v1/logout`, { method: 'POST', headers: { apikey: ANON, Authorization: 'Bearer ' + session.access } }).catch(() => {});
    session = null; store.set(null); showLogin();
  }

  const toast = (m) => { const t = $('#toast'); t.textContent = m; t.hidden = false; clearTimeout(toast.t); toast.t = setTimeout(() => (t.hidden = true), 2800); };

  /* ---------------- login view ---------------- */
  function showLogin(msg) {
    $('#app-view').hidden = true; $('#login-view').hidden = false;
    const m = $('#login-msg'); m.hidden = !msg; m.textContent = msg || '';
  }
  $('#login-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const fd = new FormData(e.target); const btn = e.target.querySelector('button[type=submit]');
    btn.disabled = true; btn.textContent = 'Signing in…';
    try {
      saveSession(await auth('token?grant_type=password', { email: fd.get('email'), password: fd.get('password') }));
      await start();
    } catch (err) { showLogin(err.message === 'Invalid login credentials' ? 'Wrong email or password.' : err.message); }
    finally { btn.disabled = false; btn.textContent = 'Sign in'; }
  });
  $('#forgot').addEventListener('click', async () => {
    const email = new FormData($('#login-form')).get('email');
    if (!email) return showLogin('Type your email above first, then click "Forgot password?".');
    try { await auth('recover?redirect_to=' + encodeURIComponent(location.origin + '/admin'), { email }); showLogin(); toast('Check your email for a reset link.'); }
    catch (err) { showLogin(err.message); }
  });
  // password-reset link lands here with #access_token=…&type=recovery
  const hash = new URLSearchParams(location.hash.slice(1));
  if (hash.get('type') === 'recovery' && hash.get('access_token')) {
    $('#login-form').hidden = true; $('#reset-form').hidden = false; $('#login-view').hidden = false;
    $('#reset-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const pw = new FormData(e.target).get('password'); const m = $('#reset-msg');
      try {
        const r = await fetch(`${URL_}/auth/v1/user`, { method: 'PUT', headers: { apikey: ANON, Authorization: 'Bearer ' + hash.get('access_token'), 'Content-Type': 'application/json' }, body: JSON.stringify({ password: pw }) });
        if (!r.ok) throw new Error('Link expired. Request a new one.');
        history.replaceState(null, '', '/admin'); m.className = 'alert ok'; m.textContent = 'Password saved. You can sign in now.'; m.hidden = false;
        setTimeout(() => { $('#reset-form').hidden = true; $('#login-form').hidden = false; }, 1500);
      } catch (err) { m.className = 'alert err'; m.textContent = err.message; m.hidden = false; }
    });
  }

  /* ---------------- app shell ---------------- */
  const S = { tab: 'bookings', settings: null, bookings: [], quotes: [], services: [], photos: [], blocked: [], filter: 'upcoming', q: '', open: null };
  $('#logout').addEventListener('click', logout);
  document.querySelectorAll('.tab').forEach((b) => b.addEventListener('click', () => openTab(b.dataset.tab)));

  async function start() {
    if (!URL_ || /YOUR-/.test(URL_ + ANON)) return showLogin('The website is not connected to Supabase yet. Add your keys to config.js.');
    const me = await db('admins?select=user_id');
    if (!me.length) { session = null; store.set(null); return showLogin('This account is not an admin. Follow step 3 of the setup guide.'); }
    $('#login-view').hidden = true; $('#app-view').hidden = false;
    $('#who').textContent = session.email ? 'Logged in as ' + session.email : '';
    openTab(location.hash.replace('#', '') || 'bookings');
  }

  async function openTab(tab) {
    if (!['bookings', 'quotes', 'photos', 'prices', 'settings'].includes(tab)) tab = 'bookings';
    S.tab = tab; history.replaceState(null, '', '#' + tab);
    document.querySelectorAll('.tab').forEach((b) => b.setAttribute('aria-selected', b.dataset.tab === tab));
    $('#main').innerHTML = '<div class="spinner" style="color:#1565D8;margin:40px auto"></div>';
    try { await ({ bookings: loadBookings, quotes: loadQuotes, photos: loadPhotos, prices: loadPrices, settings: loadSettings })[tab](); }
    catch (e) { $('#main').innerHTML = `<div class="alert err">${esc(e.message)}</div>`; }
    refreshCounts();
  }
  async function refreshCounts() {
    try {
      const [p, q] = await Promise.all([db('bookings?select=id&status=eq.pending'), db('quote_requests?select=id&status=eq.new')]);
      const a = $('#count-pending'), b = $('#count-quotes');
      a.textContent = p.length; a.hidden = !p.length; b.textContent = q.length; b.hidden = !q.length;
    } catch {}
  }
  const settings = async () => (S.settings = (await db('settings?id=eq.1&select=*'))[0]);
  const slotTimes = (s) => { const out = []; for (let m = toMin(s.start_time); m < toMin(s.end_time); m += s.slot_minutes) out.push(`${pad(Math.floor(m / 60))}:${pad(m % 60)}`); return out; };
  async function notify(id, action) {
    try {
      const r = await fetch('/api/admin-notify', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + (await token()) }, body: JSON.stringify({ id, action }) });
      if (!r.ok) throw 0; toast('Saved and customer emailed');
    } catch { toast('Saved (email could not be sent)'); }
  }

  /* ================= BOOKINGS ================= */
  async function loadBookings() {
    await settings();
    S.bookings = await db('bookings?select=*&order=booking_date.desc,slot_time.desc&limit=500');
    renderBookings();
  }
  function renderBookings() {
    const today = todayStr();
    const weekEnd = new Date(); weekEnd.setDate(weekEnd.getDate() + 7);
    const we = `${weekEnd.getFullYear()}-${pad(weekEnd.getMonth() + 1)}-${pad(weekEnd.getDate())}`;
    const active = S.bookings.filter((b) => b.status === 'pending' || b.status === 'confirmed');
    const stats = [
      ['Today', active.filter((b) => b.booking_date === today).length],
      ['Next 7 days', active.filter((b) => b.booking_date >= today && b.booking_date <= we).length],
      ['Waiting for you', S.bookings.filter((b) => b.status === 'pending').length],
      ['Upcoming value', money(active.filter((b) => b.booking_date >= today).reduce((a, b) => a + Number(b.est_total), 0))],
    ];
    const F = { upcoming: (b) => b.booking_date >= today && b.status !== 'cancelled', pending: (b) => b.status === 'pending', confirmed: (b) => b.status === 'confirmed', completed: (b) => b.status === 'completed', cancelled: (b) => b.status === 'cancelled', all: () => true };
    const q = S.q.toLowerCase();
    let list = S.bookings.filter(F[S.filter]).filter((b) => !q || [b.name, b.ref, b.phone, b.email, b.address].join(' ').toLowerCase().includes(q));
    if (S.filter === 'upcoming') list = list.slice().sort((a, b) => (a.booking_date + a.slot_time).localeCompare(b.booking_date + b.slot_time));
    const times = slotTimes(S.settings);
    $('#main').innerHTML = `
<div class="page-title"><div><h1>Bookings</h1><p class="muted">New online bookings appear here automatically. Mode: <strong>${S.settings.booking_mode === 'instant' ? 'Instant confirmation' : 'You approve each booking'}</strong></p></div>
<button class="btn btn-ghost btn-sm" id="reload">↻ Refresh</button></div>
<div class="stats">${stats.map(([l, n]) => `<div class="stat"><span>${l}</span><strong>${n}</strong></div>`).join('')}</div>
<div class="toolbar">${['upcoming', 'pending', 'confirmed', 'completed', 'cancelled', 'all'].map((f) => `<button class="chip" data-f="${f}" aria-pressed="${S.filter === f}">${f[0].toUpperCase() + f.slice(1)}</button>`).join('')}
<input type="search" id="bk-search" placeholder="Search name, phone, CV-…" value="${esc(S.q)}" aria-label="Search bookings"></div>
<div class="table-wrap"><table style="min-width:880px;font-size:15px"><thead><tr style="font-size:13px;color:var(--muted);text-transform:uppercase;letter-spacing:.05em"><th>Date &amp; time</th><th>Customer</th><th>Services</th><th>Est.</th><th>Status</th><th>Actions</th></tr></thead><tbody>
${list.length ? list.map((b) => {
  const svc = (b.services || []).map((s) => s.name).join(', ');
  return `<tr>
<td><strong>${esc(dLabel(b.booking_date))}</strong><div class="small">${esc(tLabel(b.slot_time))} · ${esc(b.ref)}</div></td>
<td><strong>${esc(b.name)}</strong><div class="small">${esc(b.phone)} · ${esc(b.address)}</div></td>
<td>${esc(svc)}</td><td style="font-weight:700">${money(b.est_total)}</td>
<td><span class="status s-${b.status}">${b.status[0].toUpperCase() + b.status.slice(1)}</span></td>
<td><div class="actions">
${b.status === 'pending' ? `<button class="btn btn-green btn-sm" data-act="confirmed" data-id="${b.id}">Confirm</button>` : ''}
${b.status === 'confirmed' && b.booking_date <= today ? `<button class="btn btn-green btn-sm" data-act="completed" data-id="${b.id}">Mark done</button>` : ''}
<button class="btn btn-ghost btn-sm" data-open="${b.id}">${S.open === b.id ? 'Close' : 'Details'}</button>
${b.status === 'pending' || b.status === 'confirmed' ? `<button class="btn btn-red btn-sm" data-act="cancelled" data-id="${b.id}">Cancel</button>` : ''}
</div></td></tr>
${S.open === b.id ? `<tr><td colspan="6"><div class="detail">
<div><b>Email</b><a href="mailto:${esc(b.email)}">${esc(b.email)}</a></div><div><b>Phone</b><a href="tel:${esc(b.phone)}">${esc(b.phone)}</a></div>
<div><b>Address</b>${esc(b.address)}</div><div><b>Home size</b>${esc(b.home_size || '—')}</div>
<div><b>Text reminder</b>${b.sms_reminder ? 'Yes' : 'No'}</div><div><b>Booked on</b>${esc(new Date(b.created_at).toLocaleString())}</div>
<div style="grid-column:1/-1"><b>Notes</b>${esc(b.notes || '—')}</div>
<div style="grid-column:1/-1"><b>Photos</b><div class="thumbs" id="ph-${b.id}">${b.photos && b.photos.length ? 'Loading…' : 'None'}</div></div>
${b.status === 'pending' || b.status === 'confirmed' ? `<div style="grid-column:1/-1"><b>Reschedule</b><div class="inline-edit">
<input type="date" id="rs-d" value="${b.booking_date}"><select id="rs-t">${times.map((t) => `<option value="${t}" ${String(b.slot_time).slice(0, 5) === t ? 'selected' : ''}>${tLabel(t)}</option>`).join('')}</select>
<label class="check" style="font-size:14px"><input type="checkbox" id="rs-email" checked>Email customer</label>
<button class="btn btn-blue btn-sm" data-resched="${b.id}">Save new time</button></div></div>` : ''}
</div></td></tr>` : ''}`;
}).join('') : '<tr><td colspan="6" class="empty">No bookings here yet.</td></tr>'}
</tbody></table></div>`;
    $('#reload').onclick = () => openTab('bookings');
    document.querySelectorAll('[data-f]').forEach((b) => (b.onclick = () => { S.filter = b.dataset.f; renderBookings(); }));
    const sInput = $('#bk-search');
    sInput.oninput = () => { S.q = sInput.value; renderBookings(); const n = $('#bk-search'); n.focus(); n.setSelectionRange(n.value.length, n.value.length); };
    document.querySelectorAll('[data-open]').forEach((b) => (b.onclick = () => { S.open = S.open === b.dataset.open ? null : b.dataset.open; renderBookings(); loadThumbs(); }));
    document.querySelectorAll('[data-act]').forEach((b) => (b.onclick = () => setStatus(b.dataset.id, b.dataset.act)));
    document.querySelectorAll('[data-resched]').forEach((b) => (b.onclick = () => reschedule(b.dataset.resched)));
  }
  async function loadThumbs() {
    const b = S.bookings.find((x) => x.id === S.open); if (!b || !b.photos || !b.photos.length) return;
    const box = $('#ph-' + b.id); if (!box) return;
    try {
      const t = await token();
      const r = await fetch(`${URL_}/storage/v1/object/sign/booking-uploads`, { method: 'POST', headers: { apikey: ANON, Authorization: 'Bearer ' + t, 'Content-Type': 'application/json' }, body: JSON.stringify({ expiresIn: 3600, paths: b.photos }) });
      const list = await r.json();
      box.innerHTML = list.filter((x) => x.signedURL).map((x) => `<a href="${URL_}/storage/v1${esc(x.signedURL)}" target="_blank" rel="noopener"><img src="${URL_}/storage/v1${esc(x.signedURL)}" alt="Customer photo"></a>`).join('') || 'Could not load photos';
    } catch { box.textContent = 'Could not load photos'; }
  }
  async function setStatus(id, status) {
    const b = S.bookings.find((x) => x.id === id);
    const msg = { confirmed: `Confirm ${b.name}'s booking on ${dLabel(b.booking_date)}? They will get a confirmation email.`, cancelled: `Cancel ${b.name}'s booking on ${dLabel(b.booking_date)}? They will get a cancellation email.`, completed: `Mark ${b.ref} as done?` }[status];
    if (!confirm(msg)) return;
    try {
      await db(`bookings?id=eq.${id}`, { method: 'PATCH', body: { status }, prefer: 'return=minimal' });
      b.status = status; renderBookings(); refreshCounts();
      if (status === 'completed') toast('Marked as done'); else notify(id, status);
    } catch (e) { toast(e.message); }
  }
  async function reschedule(id) {
    const d = $('#rs-d').value, t = $('#rs-t').value, mail = $('#rs-email').checked;
    if (!d || !t) return;
    const clash = S.bookings.filter((x) => x.id !== id && x.booking_date === d && String(x.slot_time).slice(0, 5) === t && ['pending', 'confirmed'].includes(x.status)).length;
    if (clash >= S.settings.jobs_per_slot && !confirm('That time already has a booking. Book it anyway?')) return;
    try {
      await db(`bookings?id=eq.${id}`, { method: 'PATCH', body: { booking_date: d, slot_time: t }, prefer: 'return=minimal' });
      const b = S.bookings.find((x) => x.id === id); b.booking_date = d; b.slot_time = t; renderBookings(); loadThumbs();
      if (mail) notify(id, 'rescheduled'); else toast('New time saved');
    } catch (e) { toast(e.message); }
  }

  /* ================= QUOTES ================= */
  async function loadQuotes() {
    S.quotes = await db('quote_requests?select=*&order=created_at.desc&limit=300');
    const list = S.quotes;
    $('#main').innerHTML = `<div class="page-title"><div><h1>Quote requests</h1><p class="muted">Messages from the Free Quote form.</p></div></div>
${list.length ? list.map((q) => `<div class="panel"><div class="row-between" style="flex-wrap:wrap">
<div class="stack" style="gap:4px"><div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap"><strong style="font-size:17px">${esc(q.name)}</strong><span class="status s-${q.status}">${q.status === 'new' ? 'New' : 'Done'}</span><span class="muted" style="font-size:13px">${esc(new Date(q.created_at).toLocaleString())}</span></div>
<span class="muted" style="font-size:14px"><a href="tel:${esc(q.phone)}">${esc(q.phone)}</a> · <a href="mailto:${esc(q.email)}">${esc(q.email)}</a> · prefers ${esc(q.contact_pref || '—')}</span>
<span style="font-size:14px"><strong>Wants:</strong> ${esc((q.services || []).join(', '))}${q.address ? ' · <strong>Address:</strong> ' + esc(q.address) : ''}</span></div>
<div class="actions"><a class="btn btn-blue btn-sm" href="mailto:${esc(q.email)}?subject=${encodeURIComponent('Your quote from ' + (C.businessName || 'us'))}">Reply by email</a>
<button class="btn btn-ghost btn-sm" data-q="${q.id}" data-s="${q.status === 'new' ? 'done' : 'new'}">${q.status === 'new' ? 'Mark as done' : 'Mark as new'}</button></div></div>
<p style="line-height:1.6;white-space:pre-line">${esc(q.message || '—')}</p>
${q.photos && q.photos.length ? `<div class="thumbs" data-photos="${esc(JSON.stringify(q.photos))}">Loading photos…</div>` : ''}
</div>`).join('') : '<div class="panel empty">No quote requests yet.</div>'}`;
    document.querySelectorAll('[data-q]').forEach((b) => (b.onclick = async () => {
      await db(`quote_requests?id=eq.${b.dataset.q}`, { method: 'PATCH', body: { status: b.dataset.s }, prefer: 'return=minimal' });
      toast('Saved'); loadQuotes(); refreshCounts();
    }));
    document.querySelectorAll('[data-photos]').forEach(async (box) => {
      try {
        const r = await fetch(`${URL_}/storage/v1/object/sign/booking-uploads`, { method: 'POST', headers: { apikey: ANON, Authorization: 'Bearer ' + (await token()), 'Content-Type': 'application/json' }, body: JSON.stringify({ expiresIn: 3600, paths: JSON.parse(box.dataset.photos) }) });
        const list2 = await r.json();
        box.innerHTML = list2.filter((x) => x.signedURL).map((x) => `<a href="${URL_}/storage/v1${esc(x.signedURL)}" target="_blank" rel="noopener"><img src="${URL_}/storage/v1${esc(x.signedURL)}" alt="Customer photo"></a>`).join('');
      } catch { box.textContent = 'Could not load photos'; }
    });
  }

  /* ================= PHOTOS ================= */
  const PHOTO_SLOTS = [
    ['Homepage', [['hero', 'Hero image', 'Big photo at the top of the homepage', '1600 × 1600', 'cv-hero.jpg', 0], ['ba-before', 'Before/after slider: BEFORE', 'Homepage, middle section', '1400 × 900', 'cv-roof-before.jpg', 2], ['ba-after', 'Before/after slider: AFTER', 'Homepage, middle section', '1400 × 900', 'cv-roof.jpg', 2]]],
    ['Service cards (homepage & Services page)', [['card-house', 'House Washing card', 'Service card photo', '800 × 500', 'cv-house.jpg', 1], ['card-roof', 'Roof Cleaning card', 'Service card photo', '800 × 500', 'cv-roof.jpg', 1], ['card-driveway', 'Driveway & Concrete card', 'Service card photo', '800 × 500', 'cv-driveway.jpg', 1], ['card-deck', 'Deck & Fence card', 'Service card photo', '800 × 500', 'cv-deck.jpg', 1], ['card-patio', 'Patio & Pavers card', 'Service card photo', '800 × 500', 'cv-patio.jpg', 1], ['card-gutter', 'Gutter Cleaning card', 'Service card photo', '800 × 500', 'cv-gutter.jpg', 1]]],
    ['Service page banners', [['banner-house', 'House Washing page', 'Top of the page', '1400 × 900', 'cv-house.jpg', 0], ['banner-roof', 'Roof Cleaning page', 'Top of the page', '1400 × 900', 'cv-roof.jpg', 0], ['banner-driveway', 'Driveway & Concrete page', 'Top of the page', '1400 × 900', 'cv-driveway.jpg', 0], ['banner-deck', 'Deck & Fence page', 'Top of the page', '1400 × 900', 'cv-deck.jpg', 0], ['banner-patio', 'Patio & Pavers page', 'Top of the page', '1400 × 900', 'cv-patio.jpg', 0], ['banner-gutter', 'Gutter Cleaning page', 'Top of the page', '1400 × 900', 'cv-gutter.jpg', 0]]],
    ['Add-on services (Services page)', [['addon-window', 'Window Cleaning', 'Small square photo', '600 × 600', 'cv-window.jpg', 3], ['addon-pool', 'Pool Deck Cleaning', 'Small square photo', '600 × 600', 'cv-pool.jpg', 3], ['addon-rust', 'Rust & Oil Stain Removal', 'Small square photo', '600 × 600', 'cv-rust.jpg', 3], ['addon-furniture', 'Outdoor Furniture', 'Small square photo', '600 × 600', 'cv-furniture.jpg', 3], ['addon-solar', 'Solar Panel Cleaning', 'Small square photo', '600 × 600', 'cv-solar.jpg', 3], ['addon-playset', 'Play Set Cleaning', 'Small square photo', '600 × 600', 'cv-playset.jpg', 3]]],
    ['About page', [['about', 'Team / owner photo', 'Top of the About page', '1400 × 1000', 'cv-worker.jpg', 0]]],
  ];
  async function loadPhotos() {
    S.photos = await db('site_photos?select=slot,url');
    const cur = Object.fromEntries(S.photos.map((p) => [p.slot, p.url]));
    $('#main').innerHTML = `<div class="page-title"><div><h1>Website photos</h1><p class="muted">Click "Replace photo" to upload a new one. The small map shows where it appears on the page. Photos are resized automatically.</p></div></div>
${PHOTO_SLOTS.map(([group, slots]) => `<div class="stack" style="gap:12px"><h2 style="font-size:20px">${group}</h2><div class="photo-grid">
${slots.map(([slot, name, where, size, def, pos]) => `<div class="photo-card"><div class="mini" aria-hidden="true">${[0, 1, 2, 3, 4, 5].map((i) => `<i class="${i === pos ? 'on' : ''}"></i>`).join('')}</div>
<img src="${esc(cur[slot] || '/assets/img/' + def)}" alt="Current photo: ${esc(name)}">
<div class="stack" style="gap:4px;flex:1;min-width:0"><strong>${esc(name)}</strong><span class="muted" style="font-size:13px">${esc(where)}</span><span class="muted" style="font-size:12px">Best size: ${size}${cur[slot] ? ' · <b>custom photo</b>' : ''}</span>
<div class="actions" style="margin-top:6px"><label class="btn btn-soft btn-sm" style="cursor:pointer">Replace photo<input type="file" accept="image/jpeg,image/png,image/webp" data-slot="${slot}" hidden></label>
${cur[slot] ? `<button class="btn btn-ghost btn-sm" data-restore="${slot}">Restore default</button>` : ''}</div></div></div>`).join('')}
</div></div>`).join('')}`;
    document.querySelectorAll('input[data-slot]').forEach((inp) => (inp.onchange = () => inp.files[0] && uploadPhoto(inp.dataset.slot, inp.files[0])));
    document.querySelectorAll('[data-restore]').forEach((b) => (b.onclick = async () => {
      if (!confirm('Go back to the original photo?')) return;
      await db(`site_photos?slot=eq.${b.dataset.restore}`, { method: 'DELETE' }); toast('Original photo restored'); loadPhotos();
    }));
  }
  function resize(file, max = 1800) {
    return new Promise((res, rej) => {
      const img = new Image(); img.onload = () => {
        const k = Math.min(1, max / Math.max(img.width, img.height));
        const c = document.createElement('canvas'); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        c.toBlob((b) => (b ? res(b) : rej(new Error('Could not read that image'))), 'image/jpeg', 0.84);
        URL.revokeObjectURL(img.src);
      }; img.onerror = () => rej(new Error('That file is not a supported image')); img.src = URL.createObjectURL(file);
    });
  }
  async function uploadPhoto(slot, file) {
    toast('Uploading…');
    try {
      const blob = await resize(file);
      const path = `${slot}-${Date.now()}.jpg`;
      const r = await fetch(`${URL_}/storage/v1/object/site-photos/${path}`, { method: 'POST', headers: { apikey: ANON, Authorization: 'Bearer ' + (await token()), 'Content-Type': 'image/jpeg' }, body: blob });
      if (!r.ok) throw new Error('Upload failed');
      const url = `${URL_}/storage/v1/object/public/site-photos/${path}`;
      await db('site_photos', { method: 'POST', body: { slot, url, updated_at: new Date().toISOString() }, prefer: 'resolution=merge-duplicates,return=minimal' });
      toast('Photo updated on the website'); loadPhotos();
    } catch (e) { toast(e.message); }
  }

  /* ================= PRICES ================= */
  async function loadPrices() {
    S.services = await db('services?select=*&order=sort');
    const kinds = { service: 'Main services', package: 'Packages', addon: 'Add-ons' };
    $('#main').innerHTML = `<div class="page-title"><div><h1>Services &amp; prices</h1><p class="muted">Starting prices shown on the website and used for booking estimates. Turn a service off to hide it from booking.</p></div><button class="btn btn-accent" id="save-prices">Save changes</button></div>
${Object.entries(kinds).map(([k, label]) => `<div class="panel"><h2>${label}</h2><div class="table-wrap" style="border:0"><table style="font-size:15px"><thead><tr><th>Name</th><th>Starting price ($)</th><th>Shown on booking</th></tr></thead><tbody>
${S.services.filter((s) => s.kind === k).map((s) => `<tr><td style="font-weight:600">${esc(s.name)}${s.unit ? ` <span class="muted">(${esc(s.unit)})</span>` : ''}</td>
<td><input class="price" type="number" min="0" step="1" value="${Number(s.price)}" data-price-id="${s.id}" aria-label="Price for ${esc(s.name)}"></td>
<td><label class="check"><input type="checkbox" data-active-id="${s.id}" ${s.active ? 'checked' : ''}>${s.active ? 'Yes' : 'Hidden'}</label></td></tr>`).join('')}
</tbody></table></div></div>`).join('')}`;
    $('#save-prices').onclick = async () => {
      const btn = $('#save-prices'); btn.disabled = true;
      try {
        for (const s of S.services) {
          const price = Number($(`[data-price-id="${s.id}"]`).value); const active = $(`[data-active-id="${s.id}"]`).checked;
          if (!(price >= 0)) throw new Error('Prices must be 0 or more');
          if (price !== Number(s.price) || active !== s.active) await db(`services?id=eq.${s.id}`, { method: 'PATCH', body: { price, active }, prefer: 'return=minimal' });
        }
        toast('Prices saved — the website shows them now'); loadPrices();
      } catch (e) { toast(e.message); btn.disabled = false; }
    };
  }

  /* ================= SETTINGS ================= */
  async function loadSettings() {
    const s = await settings();
    S.blocked = await db(`blocked_dates?select=*&order=day&day=gte.${todayStr()}`);
    const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    const hours = []; for (let m = 5 * 60; m <= 21 * 60; m += 30) hours.push(`${pad(Math.floor(m / 60))}:${pad(m % 60)}`);
    const sel = (id, opts, v) => `<select id="${id}">${opts.map(([val, lab]) => `<option value="${val}" ${String(v) === String(val) ? 'selected' : ''}>${lab}</option>`).join('')}</select>`;
    $('#main').innerHTML = `<div class="page-title"><div><h1>Booking settings</h1><p class="muted">Control when customers can book online.</p></div><button class="btn btn-accent" id="save-settings">Save settings</button></div>
<div class="panel"><h2>Working days</h2><div class="days" id="days">${days.map((d, i) => `<button type="button" data-day="${i}" aria-pressed="${s.working_days.includes(i)}">${d}</button>`).join('')}</div>
<div class="fields-2" style="grid-template-columns:repeat(auto-fit,minmax(180px,1fr))">
<label class="field">First appointment${sel('st-start', hours.map((h) => [h, tLabel(h)]), String(s.start_time).slice(0, 5))}</label>
<label class="field">Last start before${sel('st-end', hours.map((h) => [h, tLabel(h)]), String(s.end_time).slice(0, 5))}</label>
<label class="field">Time between slots${sel('st-slot', [[60, '1 hour'], [90, '1.5 hours'], [120, '2 hours'], [150, '2.5 hours'], [180, '3 hours'], [240, 'Half day (4 h)']], s.slot_minutes)}</label>
<label class="field">Jobs per slot${sel('st-jobs', [[1, '1 (one crew)'], [2, '2 crews'], [3, '3 crews']], s.jobs_per_slot)}</label>
</div><p class="muted" style="font-size:14px" id="slot-preview"></p></div>
<div class="panel"><h2>Confirmations</h2>
<label class="check"><input type="radio" name="mode" value="instant" ${s.booking_mode === 'instant' ? 'checked' : ''}>Confirm bookings instantly</label>
<label class="check"><input type="radio" name="mode" value="approval" ${s.booking_mode === 'approval' ? 'checked' : ''}>I'll approve each booking first</label>
<div class="fields-2" style="grid-template-columns:repeat(auto-fit,minmax(200px,1fr))">
<label class="field">Minimum notice${sel('st-notice', [[0, 'None'], [2, '2 hours'], [12, '12 hours'], [24, '1 day'], [48, '2 days']], s.min_notice_hours)}</label>
<label class="field">Book up to${sel('st-ahead', [[14, '2 weeks ahead'], [30, '1 month ahead'], [60, '2 months ahead'], [90, '3 months ahead'], [180, '6 months ahead']], s.max_days_ahead)}</label>
<label class="field">Time zone${sel('st-tz', [['America/New_York', 'Eastern'], ['America/Chicago', 'Central'], ['America/Denver', 'Mountain'], ['America/Phoenix', 'Arizona'], ['America/Los_Angeles', 'Pacific'], ['America/Anchorage', 'Alaska'], ['Pacific/Honolulu', 'Hawaii']], s.timezone)}</label>
<label class="field">Send new booking alerts to<input type="email" id="st-email" value="${esc(s.owner_email || '')}" placeholder="owner@yourbusiness.com"></label></div></div>
<div class="panel"><h2>Blocked dates</h2><p class="muted" style="font-size:14px">Holidays or days off. Customers can't book these.</p>
<div class="chips">${S.blocked.length ? S.blocked.map((b) => `<span class="chip" style="display:inline-flex;gap:8px;align-items:center">${esc(dLabel(b.day, { month: 'short', day: 'numeric', year: 'numeric' }))}${b.reason ? ` · ${esc(b.reason)}` : ''}<button data-unblock="${b.day}" aria-label="Unblock ${b.day}" style="border:0;background:none;cursor:pointer;font-size:16px">✕</button></span>`).join('') : '<span class="muted">No blocked dates.</span>'}</div>
<div class="inline-edit"><input type="date" id="bl-day" min="${todayStr()}" aria-label="Date to block"><input id="bl-reason" placeholder="Reason (optional)" maxlength="40"><button class="btn btn-soft btn-sm" id="bl-add">Block date</button></div></div>`;
    const state = { days: s.working_days.slice() };
    const preview = () => { const tmp = { start_time: $('#st-start').value, end_time: $('#st-end').value, slot_minutes: +$('#st-slot').value }; const t = slotTimes(tmp); $('#slot-preview').textContent = t.length ? 'Customers will see these times: ' + t.map(tLabel).join(', ') : 'No times fit. Make the day longer or the slots shorter.'; };
    preview(); ['st-start', 'st-end', 'st-slot'].forEach((id) => ($('#' + id).onchange = preview));
    document.querySelectorAll('[data-day]').forEach((b) => (b.onclick = () => { const d = +b.dataset.day; state.days = state.days.includes(d) ? state.days.filter((x) => x !== d) : [...state.days, d].sort(); b.setAttribute('aria-pressed', state.days.includes(d)); }));
    $('#save-settings').onclick = async () => {
      const body = { working_days: state.days, start_time: $('#st-start').value, end_time: $('#st-end').value, slot_minutes: +$('#st-slot').value, jobs_per_slot: +$('#st-jobs').value, booking_mode: document.querySelector('input[name=mode]:checked').value, min_notice_hours: +$('#st-notice').value, max_days_ahead: +$('#st-ahead').value, timezone: $('#st-tz').value, owner_email: $('#st-email').value.trim() || null, updated_at: new Date().toISOString() };
      if (toMin(body.end_time) <= toMin(body.start_time)) return toast('The last start time must be after the first appointment.');
      if (!body.working_days.length) return toast('Pick at least one working day.');
      try { await db('settings?id=eq.1', { method: 'PATCH', body, prefer: 'return=minimal' }); toast('Settings saved'); } catch (e) { toast(e.message); }
    };
    $('#bl-add').onclick = async () => {
      const day = $('#bl-day').value; if (!day) return toast('Pick a date first');
      try { await db('blocked_dates', { method: 'POST', body: { day, reason: $('#bl-reason').value.trim() }, prefer: 'resolution=merge-duplicates,return=minimal' }); toast('Date blocked'); loadSettings(); } catch (e) { toast(e.message); }
    };
    document.querySelectorAll('[data-unblock]').forEach((b) => (b.onclick = async () => { await db(`blocked_dates?day=eq.${b.dataset.unblock}`, { method: 'DELETE' }); toast('Date unblocked'); loadSettings(); }));
  }

  /* ---------------- boot ---------------- */
  if (hash.get('type') !== 'recovery') {
    if (session) start().catch((e) => showLogin(e.message)); else showLogin();
  }
})();
