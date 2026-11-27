/* ClearView — Book Now page */
(function () {
  const $ = (s) => document.querySelector(s);
  const money = (n) => '$' + Number(n).toLocaleString('en-US', { maximumFractionDigits: 0 });
  const MONTHS = ['January','February','March','April','May','June','July','August','September','October','November','December'];

  // fallback list (used until Supabase is connected)
  let SERVICES = [
    { id: 'house', name: 'House Washing', kind: 'service', price: 249, unit: '' },
    { id: 'roof', name: 'Roof Cleaning', kind: 'service', price: 449, unit: '' },
    { id: 'driveway', name: 'Driveway & Concrete', kind: 'service', price: 149, unit: '' },
    { id: 'deck', name: 'Deck & Fence', kind: 'service', price: 199, unit: '' },
    { id: 'patio', name: 'Patio & Pavers', kind: 'service', price: 149, unit: '' },
    { id: 'gutter', name: 'Gutter Cleaning', kind: 'service', price: 129, unit: '' },
    { id: 'curb', name: 'Curb Appeal Package', kind: 'package', price: 399, unit: '' },
    { id: 'full', name: 'Full Exterior Package', kind: 'package', price: 799, unit: '' },
    { id: 'seasonal', name: 'Seasonal Plan', kind: 'package', price: 219, unit: '/visit' },
    { id: 'window', name: 'Window Cleaning', kind: 'addon', price: 149, unit: '' },
    { id: 'pool', name: 'Pool Deck Cleaning', kind: 'addon', price: 149, unit: '' },
    { id: 'rust', name: 'Rust & Oil Stain Removal', kind: 'addon', price: 99, unit: '' },
    { id: 'furniture', name: 'Outdoor Furniture', kind: 'addon', price: 79, unit: '' },
    { id: 'solar', name: 'Solar Panel Cleaning', kind: 'addon', price: 129, unit: '' },
    { id: 'playset', name: 'Play Set Cleaning', kind: 'addon', price: 79, unit: '' },
  ];

  const params = new URLSearchParams(location.search);
  const st = {
    step: 1,
    sel: [params.get('service'), params.get('pkg')].filter(Boolean),
    month: null, monthData: null, day: null, slots: [], time: null, busy: false, result: null,
  };
  if (!st.sel.length) st.sel = ['house'];

  const err = $('#book-error');
  const showErr = (m) => { err.textContent = m; err.hidden = !m; if (m) err.scrollIntoView({ block: 'center', behavior: 'smooth' }); };

  async function api(url, opts) {
    const r = await fetch(url, opts);
    const d = await r.json().catch(() => ({}));
    if (!r.ok) throw Object.assign(new Error(d.error || 'Something went wrong. Please try again or call us.'), { status: r.status });
    return d;
  }

  /* ---------- step 1: services ---------- */
  function renderOptions() {
    ['service', 'package', 'addon'].forEach((kind) => {
      const box = $('#opt-' + kind);
      box.innerHTML = '';
      SERVICES.filter((s) => s.kind === kind).forEach((s) => {
        const on = st.sel.includes(s.id);
        const b = document.createElement('button');
        b.type = 'button'; b.className = 'opt'; b.setAttribute('aria-pressed', on);
        b.innerHTML = `<span><strong></strong><small></small></span><span class="box" aria-hidden="true">${on ? '✓' : ''}</span>`;
        b.querySelector('strong').textContent = s.name;
        b.querySelector('small').textContent = (kind === 'package' ? '' : 'from ') + money(s.price) + (s.unit || '');
        b.addEventListener('click', () => {
          st.sel = on ? st.sel.filter((x) => x !== s.id) : [...st.sel, s.id];
          renderOptions(); renderSummary(); renderNav();
        });
        box.appendChild(b);
      });
      box.previousElementSibling.hidden = !box.children.length;
    });
  }

  /* ---------- step 2: calendar + slots ---------- */
  const ymd = (y, m, d) => `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
  async function loadMonth(month) {
    st.month = month; st.monthData = null; renderCalendar();
    try { st.monthData = await api('/api/availability?month=' + month); }
    catch (e) { showErr(e.status === 503 || e.status === 404 ? 'Online booking is not connected yet. Please call us to book.' : e.message); }
    renderCalendar();
  }
  function renderCalendar() {
    const [y, m] = st.month.split('-').map(Number);
    $('#cal-title').textContent = `${MONTHS[m - 1]} ${y}`;
    const grid = $('#cal-days'); grid.innerHTML = '';
    const firstDow = new Date(Date.UTC(y, m - 1, 1)).getUTCDay();
    const daysIn = new Date(Date.UTC(y, m, 0)).getUTCDate();
    for (let i = 0; i < firstDow; i++) grid.appendChild(Object.assign(document.createElement('span'), { className: 'blank' }));
    for (let d = 1; d <= daysIn; d++) {
      const key = ymd(y, m, d);
      const state = st.monthData ? st.monthData.days[key] : 'loading';
      const b = document.createElement('button');
      b.type = 'button'; b.textContent = d;
      b.disabled = state !== 'open';
      const label = new Date(Date.UTC(y, m - 1, d)).toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', timeZone: 'UTC' });
      b.setAttribute('aria-label', label + (state === 'open' ? '' : state === 'full' ? ', fully booked' : state === 'loading' ? '' : ', unavailable'));
      if (st.day === key) { b.classList.add('sel'); b.setAttribute('aria-pressed', 'true'); }
      b.addEventListener('click', () => pickDay(key));
      grid.appendChild(b);
    }
    const today = st.monthData ? st.monthData.today : null, last = st.monthData ? st.monthData.lastDay : null;
    $('#cal-prev').disabled = !today || st.month <= today.slice(0, 7);
    $('#cal-next').disabled = !last || st.month >= last.slice(0, 7);
  }
  const shiftMonth = (n) => { let [y, m] = st.month.split('-').map(Number); m += n; if (m < 1) { m = 12; y--; } if (m > 12) { m = 1; y++; } loadMonth(`${y}-${String(m).padStart(2, '0')}`); };
  $('#cal-prev').addEventListener('click', () => shiftMonth(-1));
  $('#cal-next').addEventListener('click', () => shiftMonth(1));

  async function pickDay(key) {
    st.day = key; st.time = null; st.slots = null; showErr('');
    renderCalendar(); renderSlots(); renderSummary(); renderNav();
    try { st.slots = (await api('/api/availability?date=' + key)).slots; }
    catch (e) { st.slots = []; showErr(e.message); }
    renderSlots();
  }
  function renderSlots() {
    const box = $('#slots'); box.innerHTML = '';
    if (!st.day) { $('#slot-title').textContent = 'Pick a date first'; return; }
    const nice = new Date(st.day + 'T00:00:00Z').toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', timeZone: 'UTC' });
    $('#slot-title').textContent = 'Available times · ' + nice;
    if (!st.slots) { box.innerHTML = '<div class="spinner" style="color:#1565D8" aria-label="Loading times"></div>'; return; }
    if (!st.slots.length) { box.textContent = 'No times this day.'; return; }
    st.slots.forEach((s) => {
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'slot' + (st.time === s.time ? ' sel' : ''); b.disabled = !s.available;
      b.innerHTML = `<span></span><small></small>`;
      b.firstChild.textContent = s.label;
      b.lastChild.textContent = !s.available ? (s.reason === 'booked' ? 'Booked' : 'Unavailable') : st.time === s.time ? 'Selected' : 'Available';
      b.addEventListener('click', () => { st.time = s.time; showErr(''); renderSlots(); renderSummary(); renderNav(); });
      box.appendChild(b);
    });
  }

  /* ---------- summary + navigation ---------- */
  const chosen = () => SERVICES.filter((s) => st.sel.includes(s.id));
  function renderSummary() {
    const items = $('#sum-items'); items.innerHTML = '';
    const list = chosen();
    if (!list.length) items.innerHTML = '<span style="color:var(--on-dark-2)">No services selected yet</span>';
    list.forEach((s) => {
      const row = document.createElement('div'); row.className = 'sum-row';
      row.innerHTML = '<span></span><strong></strong>';
      row.firstChild.textContent = s.name; row.lastChild.textContent = money(s.price) + (s.unit || '');
      items.appendChild(row);
    });
    $('#sum-total').textContent = money(list.reduce((a, s) => a + Number(s.price), 0));
    $('#sum-date').textContent = st.day ? new Date(st.day + 'T00:00:00Z').toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' }) : '—';
    const slot = (st.slots || []).find((x) => x.time === st.time);
    $('#sum-time').textContent = slot ? slot.label : '—';
  }
  function canGo() {
    if (st.step === 1) return chosen().length > 0;
    if (st.step === 2) return !!(st.day && st.time);
    return true;
  }
  function renderNav() {
    const labels = ['Services', 'Date & time', 'Your details', 'Confirmed'];
    $('#steps').innerHTML = labels.map((l, i) => {
      const n = i + 1, cls = n === st.step ? 'current' : n < st.step ? 'done' : '';
      return `<li class="step-pill ${cls}"${n === st.step ? ' aria-current="step"' : ''}><span class="dot">${n < st.step ? '✓' : n}</span>${l}</li>`;
    }).join('');
    document.querySelectorAll('[data-step]').forEach((el) => (el.hidden = +el.dataset.step !== st.step));
    $('#nav-row').hidden = st.step === 4;
    $('#back').style.visibility = st.step === 1 ? 'hidden' : 'visible';
    const next = $('#next');
    next.disabled = !canGo() || st.busy;
    next.innerHTML = st.busy ? '<span class="spinner"></span> Booking…' : st.step === 3 ? 'Confirm Booking' : 'Continue →';
  }
  function go(step) {
    st.step = step; showErr(''); renderNav();
    if (step === 2 && !st.month) loadMonth(new Date().toISOString().slice(0, 7));
    document.querySelector('#steps').scrollIntoView({ block: 'start', behavior: 'smooth' });
  }
  $('#back').addEventListener('click', () => go(Math.max(1, st.step - 1)));
  $('#next').addEventListener('click', () => {
    if (!canGo()) return;
    if (st.step < 3) return go(st.step + 1);
    submit();
  });

  /* ---------- step 3 → submit ---------- */
  async function submit() {
    const form = $('#details');
    if (!form.reportValidity()) return;
    const fd = new FormData(form);
    st.busy = true; renderNav(); showErr('');
    try {
      const photos = window.CV ? await CV.uploadPhotos($('#photos').files, 'bookings') : [];
      const d = await api('/api/book', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          services: st.sel, date: st.day, time: st.time, home_size: $('#home-size').value,
          name: fd.get('name'), phone: fd.get('phone'), email: fd.get('email'), address: fd.get('address'),
          notes: fd.get('notes'), sms_reminder: !!fd.get('sms_reminder'), website: fd.get('website'), photos,
        }),
      });
      st.result = d; showDone(d, fd.get('email'), fd.get('address'));
      st.busy = false; go(4);
    } catch (e) {
      st.busy = false;
      if (e.status === 409) { // slot got taken: send them back to pick again
        st.time = null; await pickDay(st.day); loadMonth(st.month); go(2);
      }
      renderNav(); showErr(e.message);
    }
  }
  function showDone(d, email, address) {
    const confirmed = d.status === 'confirmed';
    $('#done-title').textContent = confirmed ? "You're booked!" : 'Request received!';
    const p = $('#done-text'); p.textContent = '';
    p.append(confirmed ? `Your cleaning is confirmed for ${d.date} at ${d.time}. Your booking number is ` : `We'll confirm your appointment for ${d.date} at ${d.time} shortly. Your booking number is `);
    const b = document.createElement('strong'); b.style.color = 'var(--text)'; b.textContent = d.ref; p.append(b);
    p.append(`. A confirmation was sent to ${email}.`);
    // calendar file
    const [h, m] = st.time.split(':').map(Number);
    const dt = st.day.replace(/-/g, '') + 'T' + String(h).padStart(2, '0') + String(m).padStart(2, '0') + '00';
    const endH = h + 2;
    const dtEnd = st.day.replace(/-/g, '') + 'T' + String(endH).padStart(2, '0') + String(m).padStart(2, '0') + '00';
    const name = (window.SITE_CONFIG && SITE_CONFIG.businessName) || 'Pressure washing';
    const ics = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//ClearView//Booking//EN', 'BEGIN:VEVENT',
      `UID:${d.ref}@clearview`, `DTSTAMP:${new Date().toISOString().replace(/[-:]/g, '').slice(0, 15)}Z`,
      `DTSTART:${dt}`, `DTEND:${dtEnd}`, `SUMMARY:${name} (${d.ref})`, `LOCATION:${String(address).replace(/[,;]/g, ' ')}`,
      'END:VEVENT', 'END:VCALENDAR'].join('\r\n');
    $('#ics').href = URL.createObjectURL(new Blob([ics], { type: 'text/calendar' }));
  }

  /* ---------- start ---------- */
  renderOptions(); renderSummary(); renderNav();
  if (window.CV && CV.supabaseReady) {
    CV.rest('services?select=id,name,kind,price,unit&order=sort').then((rows) => {
      if (rows && rows.length) {
        SERVICES = rows;
        st.sel = st.sel.filter((id) => rows.some((r) => r.id === id));
        renderOptions(); renderSummary(); renderNav();
      }
    }).catch(() => {});
  }
})();
