/* ClearView — shared site script (menu, settings, live prices, photos, slider, quote form) */
(function () {
  const C = window.SITE_CONFIG || {};
  const ready = C.supabaseUrl && !/YOUR-PROJECT/.test(C.supabaseUrl) && C.supabaseAnonKey && !/YOUR-/.test(C.supabaseAnonKey);

  const anonHeaders = () => ({ apikey: C.supabaseAnonKey, ...(String(C.supabaseAnonKey).startsWith('sb_') ? {} : { Authorization: 'Bearer ' + C.supabaseAnonKey }) });
  const CV = (window.CV = {
    config: C,
    supabaseReady: ready,
    money(n) { return '$' + Number(n).toLocaleString('en-US', { maximumFractionDigits: 0 }); },
    async rest(path) {
      const r = await fetch(C.supabaseUrl + '/rest/v1/' + path, {
        headers: anonHeaders(),
      });
      if (!r.ok) throw new Error('Request failed');
      return r.json();
    },
    /* Upload customer photos to the private "booking-uploads" bucket. Returns stored paths. */
    async uploadPhotos(files, folder) {
      if (!ready || !files || !files.length) return [];
      const out = [];
      for (const f of Array.from(files).slice(0, 5)) {
        if (!/^image\//.test(f.type) || f.size > 8 * 1024 * 1024) continue;
        const safe = f.name.toLowerCase().replace(/[^a-z0-9.]+/g, '-').slice(-60);
        const path = `${folder}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}-${safe}`;
        const r = await fetch(`${C.supabaseUrl}/storage/v1/object/booking-uploads/${path}`, {
          method: 'POST',
          headers: { ...anonHeaders(), 'Content-Type': f.type, 'x-upsert': 'false' },
          body: f,
        });
        if (r.ok) out.push(path);
      }
      return out;
    },
  });

  /* ---- mobile menu ---- */
  const btn = document.querySelector('.menu-btn');
  const nav = document.getElementById('site-nav');
  if (btn && nav) {
    btn.addEventListener('click', () => {
      const open = nav.classList.toggle('open');
      btn.setAttribute('aria-expanded', open ? 'true' : 'false');
    });
  }

  /* ---- apply business settings from config.js ---- */
  const set = (key, val) => document.querySelectorAll(`[data-biz="${key}"]`).forEach((el) => { el.textContent = val; });
  ['businessName', 'phone', 'email', 'areaLine', 'hoursWeekdays', 'hoursSaturday', 'hoursSunday', 'year'].forEach((k) => {
    if (C[k] !== undefined) set(k, C[k]);
  });
  if (C.phoneLink) document.querySelectorAll('[data-biz-href="tel"]').forEach((a) => (a.href = 'tel:' + C.phoneLink));
  if (C.textLink) document.querySelectorAll('[data-biz-href="sms"]').forEach((a) => (a.href = 'sms:' + C.textLink));
  if (C.email) document.querySelectorAll('[data-biz-href="mailto"]').forEach((a) => (a.href = 'mailto:' + C.email));
  ['facebook', 'instagram', 'googleReviews'].forEach((k) => {
    document.querySelectorAll(`[data-social="${k}"]`).forEach((a) => {
      if (!C[k]) a.remove(); else a.href = C[k];
    });
  });
  const banner = document.querySelector('.offer');
  if (banner && C.banner) {
    if (!C.banner.show) banner.remove();
    else {
      const t = banner.querySelector('[data-banner-text]'); if (t) t.textContent = C.banner.text;
      const l = banner.querySelector('[data-banner-link]'); if (l) l.textContent = C.banner.linkText;
    }
  }

  /* ---- live prices + photos from the database (owner edits them in Admin) ---- */
  if (ready) {
    if (document.querySelector('[data-price]')) {
      CV.rest('services?select=id,price,unit').then((rows) => {
        rows.forEach((s) => document.querySelectorAll(`[data-price="${s.id}"]`).forEach((el) => (el.textContent = CV.money(s.price))));
      }).catch(() => {});
    }
    if (document.querySelector('[data-photo]')) {
      CV.rest('site_photos?select=slot,url').then((rows) => {
        rows.forEach((p) => document.querySelectorAll(`img[data-photo="${p.slot}"]`).forEach((img) => (img.src = p.url)));
      }).catch(() => {});
    }
  }

  /* ---- before / after slider ---- */
  document.querySelectorAll('[data-ba]').forEach((wrap) => {
    const box = wrap.querySelector('.ba');
    const after = wrap.querySelector('.ba .after');
    const line = wrap.querySelector('.ba .divider');
    const knob = wrap.querySelector('.ba .knob');
    const range = wrap.querySelector('.ba-range');
    const apply = (v) => {
      v = Math.max(0, Math.min(100, v));
      after.style.clipPath = `inset(0 ${100 - v}% 0 0)`;
      line.style.left = v + '%'; knob.style.left = v + '%';
      if (range) range.value = Math.round(v);
    };
    if (range) range.addEventListener('input', () => apply(+range.value));
    let drag = false;
    const move = (e) => {
      const r = box.getBoundingClientRect();
      apply(((e.clientX - r.left) / r.width) * 100);
    };
    box.addEventListener('pointerdown', (e) => { drag = true; box.setPointerCapture(e.pointerId); move(e); });
    box.addEventListener('pointermove', (e) => { if (drag) move(e); });
    box.addEventListener('pointerup', () => (drag = false));
    apply(50);
  });

  /* ---- gallery filter ---- */
  const filters = document.querySelectorAll('[data-filter]');
  filters.forEach((b) => b.addEventListener('click', () => {
    const f = b.dataset.filter;
    filters.forEach((x) => x.setAttribute('aria-pressed', x === b ? 'true' : 'false'));
    document.querySelectorAll('[data-cat]').forEach((card) => { card.hidden = !(f === 'All' || card.dataset.cat === f); });
  }));

  /* ---- free quote form ---- */
  const qf = document.getElementById('quote-form');
  if (qf) {
    qf.addEventListener('submit', async (e) => {
      e.preventDefault();
      const msg = document.getElementById('quote-msg');
      const submit = qf.querySelector('button[type=submit]');
      msg.hidden = true;
      if (!qf.reportValidity()) return;
      const fd = new FormData(qf);
      const services = fd.getAll('services');
      if (!services.length) { show('Please pick at least one service (or "Other / not sure").', false); return; }
      submit.disabled = true; submit.textContent = 'Sending…';
      try {
        const photos = await CV.uploadPhotos(qf.querySelector('input[type=file]').files, 'quotes');
        const r = await fetch('/api/quote', {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            name: fd.get('name'), phone: fd.get('phone'), email: fd.get('email'), address: fd.get('address'),
            services, message: fd.get('message'), contact_pref: fd.get('contact_pref'), photos, website: fd.get('website'),
          }),
        });
        const data = await r.json().catch(() => ({}));
        if (!r.ok) throw new Error(data.error || 'Something went wrong. Please call us instead.');
        qf.reset();
        show('Thanks! Your request was sent. We’ll get back to you with a price shortly.', true);
      } catch (err) {
        show(err.message, false);
      } finally {
        submit.disabled = false; submit.textContent = 'Send My Free Quote Request';
      }
      function show(t, ok) { msg.textContent = t; msg.className = 'alert ' + (ok ? 'ok' : 'err'); msg.hidden = false; msg.scrollIntoView({ block: 'center', behavior: 'smooth' }); }
    });
  }
})();
