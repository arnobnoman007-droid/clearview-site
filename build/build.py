"""Generates the static HTML pages of the ClearView site.
Run:  python3 build/build.py      (only needed if you change page text here)
"""
import html, json, os
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
E = html.escape

BIZ = {"name": "ClearView Pressure Washing", "phone": "(704) 555-0182", "tel": "+17045550182",
       "email": "hello@clearviewwash.com", "area": "Serving Greater Charlotte, NC",
       "wk": "7:00 AM – 6:00 PM", "sat": "8:00 AM – 2:00 PM", "sun": "Closed",
       "url": "https://www.clearviewwash.com"}

# ---------------------------------------------------------------- icons
def ico(name, size=20, color="#1565D8", sw=2):
    paths = {
        "drop": '<path d="M12 2.7s6 6.6 6 11.3a6 6 0 0 1-12 0c0-4.7 6-11.3 6-11.3z"/><path d="M9.5 14.5a2.5 2.5 0 0 0 2.5 2.5"/>',
        "phone": '<path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1.9.4 1.8.7 2.7a2 2 0 0 1-.5 2.1L8 9.8a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.7.7a2 2 0 0 1 1.7 2z"/>',
        "shield": '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="m9 12 2 2 4-4"/>',
        "check": '<path d="M20 6 9 17l-5-5"/>',
        "menu": '<path d="M4 6h16M4 12h16M4 18h16"/>',
        "fb": '<path d="M18 2h-3a5 5 0 0 0-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 0 1 1-1h3z"/>',
        "ig": '<rect x="2" y="2" width="20" height="20" rx="5"/><circle cx="12" cy="12" r="4"/>',
        "star": '<path d="m12 2 3 6.5 7 .8-5.2 4.8 1.4 7L12 17.5 5.8 21l1.4-7L2 9.3l7-.8z"/>',
        "arrows": '<path d="m9 6-6 6 6 6M15 6l6 6-6 6"/>',
        "pin": '<path d="M12 22s7-6.2 7-12a7 7 0 1 0-14 0c0 5.8 7 12 7 12z"/><circle cx="12" cy="10" r="2.6"/>',
    }
    return (f'<svg width="{size}" height="{size}" viewBox="0 0 24 24" fill="none" stroke="{color}" stroke-width="{sw}" '
            f'stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">{paths[name]}</svg>')

CHECK = ico("check", 18, "#3B9B5E", 3)

# ---------------------------------------------------------------- data
SERVICES = [
    dict(id="house", slug="house-washing", name="House Washing", tag="Soft wash", price=249, img="cv-house.jpg",
         card="Remove dirt, mold, mildew and algae from vinyl, brick, stucco and wood siding.",
         short="Soft wash for vinyl, brick, stucco and wood siding. Removes dirt, mold and algae.",
         note="for homes up to 2,000 sq ft", title="House washing that is safe for your siding",
         intro="We soft wash vinyl, brick, stucco and wood siding to remove dirt, mold, mildew and algae without the risk of high-pressure damage.",
         includes=["All exterior walls, trim and soffits", "Front door, shutters and garage door", "Mold, mildew and algae treatment", "Spider webs and wasp nests removed", "Plants and landscaping rinsed and protected"],
         benefits=[("Boost curb appeal", "A clean home looks newer and is more welcoming to guests and buyers."), ("Protect your siding", "Mold and algae slowly eat away at siding and paint if left alone."), ("Healthier home", "Removing mold and allergens around windows and doors means cleaner air.")],
         faqs=[("Will it damage my siding or paint?", "No. We use soft washing, which cleans with low pressure and gentle solutions, not a high-pressure blast."), ("How often should I wash my house?", "Once a year for most homes, or twice a year in humid or shaded areas."), ("Do you clean windows too?", "Windows are rinsed during the wash. Full window cleaning is available as an add-on.")]),
    dict(id="roof", slug="roof-cleaning", name="Roof Cleaning", tag="Soft wash", price=449, img="cv-roof.jpg",
         card="Get rid of black streaks, moss and lichen safely, and extend the life of your roof.",
         short="Low-pressure soft wash that removes black streaks, moss and lichen safely.",
         note="for roofs up to 2,000 sq ft", title="Roof cleaning without the risk",
         intro="Remove black streaks, moss and lichen with a low-pressure soft wash that is approved by shingle manufacturers.",
         includes=["Full roof soft wash treatment", "Black streak (algae) removal", "Moss and lichen treatment", "Gutters and downspouts rinsed", "Landscaping protected before and after"],
         benefits=[("Extend roof life", "Algae and moss hold moisture and break down shingles over time."), ("Avoid early replacement", "Cleaning costs a fraction of a new roof."), ("Lower cooling costs", "Dark algae streaks absorb heat. A clean roof reflects more sunlight.")],
         faqs=[("Do you pressure wash roofs?", "Never. High pressure can strip granules from shingles. We only soft wash."), ("How long do the results last?", "Most roofs stay clean for 2 to 4 years, depending on shade and climate."), ("Do I need to be home?", "No. We just need access to an outdoor water spigot.")],
         before=("cv-roof-before.jpg", "Moss-covered roof tiles")),
    dict(id="driveway", slug="driveway-concrete", name="Driveway & Concrete", tag="Pressure wash", price=149, img="cv-driveway.jpg",
         card="Lift oil, tire marks and ground-in dirt from driveways, walkways and garage floors.",
         short="Driveways, walkways and garage floors. Oil and rust pre-treatment included.",
         note="for a standard 2-car driveway", title="Driveway and concrete cleaning",
         intro="Lift oil, tire marks, rust and ground-in dirt from driveways, walkways, sidewalks and garage floors with commercial surface cleaners.",
         includes=["Driveway surface cleaning", "Walkways and front steps", "Oil and rust stain pre-treatment", "Edges and expansion joints", "Post-treatment to slow regrowth"],
         benefits=[("Instant curb appeal", "Your driveway is the first thing people see. Clean concrete makes the whole home look better."), ("Safer surfaces", "Removing algae and slime reduces slips and falls."), ("Longer lasting concrete", "Dirt and stains trap moisture that leads to cracks.")],
         faqs=[("Can you remove oil stains?", "We pre-treat oil and rust stains. Most fade dramatically; very old stains may lighten rather than disappear."), ("Will it leave stripes?", "No. We use a rotary surface cleaner for an even, streak-free finish."), ("Can you seal my driveway?", "Yes, sealing is available as an add-on to protect against future stains.")],
         before=("cv-rust.jpg", "Stained concrete")),
    dict(id="deck", slug="deck-fence", name="Deck & Fence", tag="Restoration", price=199, img="cv-deck.jpg",
         card="Bring wood and composite back to life, with optional staining and sealing.",
         short="Wood and composite cleaning with optional staining and sealing.",
         note="for decks up to 400 sq ft", title="Deck and fence cleaning and restoration",
         intro="Bring gray, weathered wood and dirty composite back to life with careful low-pressure cleaning, plus optional staining and sealing.",
         includes=["Deck boards, railings and stairs", "Wood brightener to restore color", "Composite-safe cleaning", "Fence panels and posts", "Optional stain and seal"],
         benefits=[("Prevent rot", "Mold and mildew break down wood fibers and shorten the life of your deck."), ("Safer to walk on", "Slippery green growth is removed from boards and stairs."), ("Ready for staining", "A properly cleaned deck holds stain and sealer much longer.")],
         faqs=[("Will pressure washing splinter my deck?", "We use low pressure and the right cleaners for wood, so boards are not damaged."), ("How soon can I stain after cleaning?", "Usually after 48 hours of dry weather."), ("Do you clean vinyl fences?", "Yes. Vinyl, wood and composite fences are all covered.")]),
    dict(id="patio", slug="patio-pavers", name="Patio & Pavers", tag="Clean & seal", price=149, img="cv-patio.jpg",
         card="Deep-clean pavers, refill joint sand and seal to keep weeds and stains away.",
         short="Deep clean, joint sand refill and optional sealing for pavers and stone.",
         note="cleaning · sealing from $399", title="Patio and paver cleaning and sealing",
         intro="Deep-clean pavers, stone and concrete patios, refill joint sand and seal them to keep weeds, stains and fading away.",
         includes=["Surface cleaning of pavers and stone", "Weed and moss removal from joints", "Polymeric joint sand refill", "Optional protective sealer", "Patio furniture moved and replaced"],
         benefits=[("Fewer weeds", "Fresh joint sand locks pavers in place and stops weeds from growing through."), ("Richer color", "Sealer brings back the original color and protects it from fading."), ("Easy upkeep", "Sealed pavers resist stains from food, drinks and grills.")],
         faqs=[("How long does sealing last?", "A quality sealer lasts 2 to 3 years before it needs a refresh."), ("Can I use my patio the same day?", "After cleaning, yes. After sealing, wait 24 hours for foot traffic."), ("Do you clean pool decks?", "Yes. Pool decks are available as an add-on service.")]),
    dict(id="gutter", slug="gutter-cleaning", name="Gutter Cleaning", tag="Brightening", price=129, img="cv-gutter.jpg",
         card="Clear out debris inside and remove the black stripes from the outside.",
         short="Debris removal inside, plus brightening to remove black stripes outside.",
         note="for single-story homes", title="Gutter cleaning and brightening",
         intro="We clear out leaves and debris inside your gutters and remove the black tiger stripes from the outside so they look new again.",
         includes=["Debris removed by hand and bagged", "Downspouts flushed and tested", "Outside gutter face brightening", "Roof edge checked for problems", "Photos of the finished work"],
         benefits=[("Prevent water damage", "Clogged gutters overflow and can damage your roof, siding and foundation."), ("Stop pests", "Wet debris attracts mosquitoes, rodents and birds."), ("Better looking home", "Bright, clean gutters finish off a freshly washed house.")],
         faqs=[("How often should gutters be cleaned?", "Twice a year for most homes: late spring and after the leaves fall."), ("What are tiger stripes?", "Black streaks on the outside of gutters caused by dirt and runoff. Brightening removes them."), ("Do you clean two-story homes?", "Yes. Pricing depends on height and total length of gutters.")]),
]
ADDONS = [
    ("window", "Window Cleaning", 149, "cv-window.jpg", "Streak-free exterior windows, screens and sills."),
    ("pool", "Pool Deck Cleaning", 149, "cv-pool.jpg", "Safe, slip-resistant clean for concrete, pavers and stone around the pool."),
    ("rust", "Rust & Oil Stain Removal", 99, "cv-rust.jpg", "Targeted treatment for rust, oil, irrigation and fertilizer stains."),
    ("furniture", "Outdoor Furniture", 79, "cv-furniture.jpg", "Tables, chairs and cushion frames cleaned and rinsed."),
    ("solar", "Solar Panel Cleaning", 129, "cv-solar.jpg", "Purified water cleaning that helps panels produce more power."),
    ("playset", "Play Set Cleaning", 79, "cv-playset.jpg", "Kid-safe cleaning for swing sets, slides and playhouses."),
]
PACKAGES = [
    dict(id="curb", name="Curb Appeal", price=399, unit="one-time", save="Save about $60 vs. booking separately",
         blurb="The front-of-house refresh. Perfect before guests, parties or listing your home.",
         items=["House wash", "Driveway cleaning", "Walkways & front steps"]),
    dict(id="full", name="Full Exterior", price=799, unit="one-time", save="Save about $175 vs. booking separately", featured=True,
         blurb="Top to bottom. Everything outside your home cleaned in one visit.",
         items=["House wash", "Roof soft wash", "Gutter cleaning & brightening", "Driveway & walkways"]),
    dict(id="seasonal", name="Seasonal Plan", price=219, unit="per visit", save="2 visits a year · cancel anytime",
         blurb="Set it and forget it. Your home stays clean all year with automatic scheduling.",
         items=["House wash twice a year", "Priority scheduling", "10% off all add-on services"]),
]
HOME_FAQ = [
    ("Is pressure washing safe for my roof and siding?", "Yes. We use soft washing (low pressure plus gentle cleaning solutions) on roofs, siding and painted surfaces, so nothing gets damaged."),
    ("Do I need to be home during the cleaning?", "No. We just need access to an outdoor water spigot. We will send you photos when the job is done."),
    ("How long does a house wash take?", "Most homes take 2 to 4 hours, depending on size and how dirty the surfaces are."),
    ("Are the cleaning products safe for pets and plants?", "We use eco-friendly solutions and rinse your plants before and after cleaning. Keep pets inside while we work."),
    ("Are you licensed and insured?", "Yes. We are fully licensed and insured. Proof of insurance is available on request."),
]
FAQ_GROUPS = [
    ("Services & safety", [
        ("What is the difference between pressure washing and soft washing?", "Pressure washing uses high-pressure water for hard surfaces like concrete. Soft washing uses low pressure and cleaning solutions for roofs, siding and painted surfaces."),
        ("Is it safe for my roof and siding?", "Yes. We only soft wash roofs and siding, which is the method recommended by shingle and siding manufacturers."),
        ("Are your products safe for pets and plants?", "We use biodegradable solutions and rinse plants before and after. Please keep pets inside during the cleaning."),
        ("Can you remove oil and rust stains?", "Most stains fade dramatically with our pre-treatment. Very old stains may lighten rather than fully disappear.")]),
    ("Booking & the day of service", [
        ("How do I book?", "Use the Book Now page to pick your services, date and time. You will get an instant confirmation by email."),
        ("Do I need to be home?", "No. We just need access to an outdoor water spigot and any gates."),
        ("What happens if it rains?", "Light rain is fine. For storms, we will contact you to reschedule at no charge."),
        ("How do I reschedule or cancel?", "Reply to your confirmation email or call us at least 24 hours before your appointment.")]),
    ("Pricing & payment", [
        ("How is the price calculated?", "Based on the size of the area, height, condition and access. Our website shows starting prices for an average home."),
        ("When do I pay?", "After the job is done and you are happy with the results."),
        ("What payment methods do you accept?", "Cash, check, all major credit cards, Venmo and Zelle."),
        ("Do you offer discounts?", "Yes. Packages save you money, and Seasonal Plan members get 10% off all add-on services.")]),
]
CITIES = ["Charlotte", "Huntersville", "Cornelius", "Concord", "Matthews", "Mint Hill", "Pineville", "Ballantyne"]

# ---------------------------------------------------------------- layout
NAV = [("home", "Home", "/"), ("services", "Services", "/services"), ("packages", "Packages & Pricing", "/packages"),
       ("gallery", "Gallery", "/gallery"), ("about", "About", "/about"), ("faq", "FAQ", "/faq"), ("contact", "Free Quote", "/contact")]

def header(active):
    links = "".join(f'<a href="{h}"{" aria-current=page" if k == active else ""}>{t}</a>' for k, t, h in NAV)
    return f'''<a class="sr-only" href="#main">Skip to content</a>
<div class="offer"><span data-banner-text>Holiday Special: 15% off house washing. Book by Dec 31</span> · <a href="/book" data-banner-link>Claim offer</a></div>
<header class="site-header"><div class="bar">
<a class="logo" href="/">{ico("drop", 34)}<b data-biz="businessName" class="sr-only">{BIZ["name"]}</b><span aria-hidden="true" style="color:var(--text)">ClearView&nbsp;<span>Pressure Washing</span></span></a>
<nav class="nav" id="site-nav" aria-label="Main">{links}</nav>
<div class="header-cta"><a class="phone" href="tel:{BIZ["tel"]}" data-biz-href="tel">{ico("phone", 18)}<span data-biz="phone">{BIZ["phone"]}</span></a>
<a class="btn btn-blue btn-sm" href="/book">Book Now</a>
<button class="menu-btn" aria-label="Open menu" aria-expanded="false" aria-controls="site-nav">{ico("menu", 22, "#0B1F33")}</button></div>
</div></header>'''

CTA = '''<section class="section" style="padding-top:0"><div class="container"><div class="cta">
<div class="stack" style="flex:1 1 420px;gap:12px"><h2>Ready for a cleaner home?</h2><p>Pick a date and time online in under a minute, or ask for a free quote first.</p></div>
<div class="btns"><a class="btn btn-accent" href="/book">Book Online Now</a><a class="btn btn-line" href="/contact">Get a Free Quote</a></div>
</div></div></section>'''

def footer(cta=True):
    svc = "".join(f'<a href="/services/{s["slug"]}">{E(s["name"])}</a>' for s in SERVICES)
    return f'''{CTA if cta else ""}
<footer class="site-footer"><div class="container cols" style="padding-left:24px;padding-right:24px">
<div class="col"><h4 style="font-family:var(--display);font-size:20px" data-biz="businessName">{BIZ["name"]}</h4>
<p style="line-height:1.6">Professional residential pressure and soft washing in Charlotte and surrounding towns since 2018. Licensed &amp; insured.</p>
<div class="socials"><a href="#" data-social="facebook" aria-label="Facebook">{ico("fb", 18, "#fff")}</a><a href="#" data-social="instagram" aria-label="Instagram">{ico("ig", 18, "#fff")}</a><a href="#" data-social="googleReviews" aria-label="Google reviews">{ico("star", 18, "#fff")}</a></div></div>
<div class="col"><h4>Services</h4>{svc}</div>
<div class="col"><h4>Company</h4><a href="/about">About Us</a><a href="/packages">Packages &amp; Pricing</a><a href="/gallery">Gallery</a><a href="/faq">FAQ</a><a href="/contact">Free Quote</a><a href="/book">Book Online</a></div>
<div class="col"><h4>Contact &amp; hours</h4><a href="tel:{BIZ["tel"]}" data-biz-href="tel" data-biz="phone">{BIZ["phone"]}</a><a href="mailto:{BIZ["email"]}" data-biz-href="mailto" data-biz="email">{BIZ["email"]}</a><span data-biz="areaLine">{BIZ["area"]}</span>
<span>Mon–Fri: <span data-biz="hoursWeekdays">{BIZ["wk"]}</span></span><span>Saturday: <span data-biz="hoursSaturday">{BIZ["sat"]}</span></span><span>Sunday: <span data-biz="hoursSunday">{BIZ["sun"]}</span></span></div>
</div>
<div class="container legal"><span>© <span data-biz="year">2026</span> <span data-biz="businessName">{BIZ["name"]}</span>. All rights reserved.</span><span>Photos: Unsplash</span></div>
</footer>
<div class="mobile-call"><a class="btn btn-accent" href="tel:{BIZ["tel"]}" data-biz-href="tel">{ico("phone", 18, "#0B1F33")} Call</a><a class="btn btn-blue" href="/book">Book Now</a></div>'''

def page(fname, title, desc, active, body, extra_js="", cta=True, schema=True):
    ld = ""
    if schema:
        ld = '<script type="application/ld+json">' + json.dumps({
            "@context": "https://schema.org", "@type": "HomeAndConstructionBusiness", "name": BIZ["name"],
            "telephone": BIZ["phone"], "email": BIZ["email"], "url": BIZ["url"], "priceRange": "$$",
            "areaServed": CITIES, "image": BIZ["url"] + "/assets/img/cv-hero.jpg",
            "openingHours": ["Mo-Fr 07:00-18:00", "Sa 08:00-14:00"]}) + '</script>'
    doc = f'''<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{E(title)}</title>
<meta name="description" content="{E(desc)}">
<meta property="og:title" content="{E(title)}"><meta property="og:description" content="{E(desc)}"><meta property="og:image" content="/assets/img/cv-hero.jpg">
<link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%231565D8' stroke-width='2.4'%3E%3Cpath d='M12 2.7s6 6.6 6 11.3a6 6 0 0 1-12 0c0-4.7 6-11.3 6-11.3z'/%3E%3C/svg%3E">
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=Space+Grotesk:wght@500;600;700&display=swap" rel="stylesheet">
<link rel="stylesheet" href="/assets/css/site.css">
{ld}
</head>
<body>
{header(active)}
<main id="main">
{body}
</main>
{footer(cta)}
<script src="/config.js"></script>
<script src="/assets/js/site.js"></script>
{extra_js}
</body>
</html>
'''
    path = os.path.join(ROOT, fname)
    os.makedirs(os.path.dirname(path), exist_ok=True)
    open(path, "w").write(doc)

# ---------------------------------------------------------------- pieces
def svc_card(s, link_text="Learn more →", desc_key="card"):
    return f'''<a class="card svc-card" href="/services/{s["slug"]}">
<img src="/assets/img/{s["img"]}" data-photo="card-{s["id"]}" alt="{E(s["name"])}" loading="lazy" width="800" height="500">
<div class="body"><div class="row-between"><h3>{E(s["name"])}</h3><span class="tag">{E(s["tag"])}</span></div>
<p>{E(s[desc_key])}</p>
<div class="foot"><span class="price-from">Starting at <strong data-price="{s["id"]}">${s["price"]}</strong></span><span class="more">{link_text}</span></div></div></a>'''

def pkg_card(p):
    f = p.get("featured")
    return f'''<div class="pkg card{" featured" if f else ""}">
<div class="row-between"><h3>{E(p["name"])}</h3>{'<span class="badge">Most popular</span>' if f else ""}</div>
{f'<p style="font-size:15px;line-height:1.5;opacity:.85">{E(p["blurb"])}</p>' if p.get("show_blurb") else ""}
<div><span style="font-size:13px;opacity:.75">Starting at</span><div style="display:flex;align-items:baseline;gap:10px"><span class="amount" data-price="{p["id"]}">${p["price"]}</span><span class="unit">{p["unit"]}</span></div><span class="save">{E(p["save"])}</span></div>
<ul>{"".join(f"<li>{CHECK}{E(i)}</li>" for i in p["items"])}</ul>
<a class="btn {"btn-accent" if f else "btn-soft"}" href="/book?pkg={p["id"]}">Book This Package</a></div>'''

def page_hero(eyebrow, h1, p):
    return f'<section class="page-hero"><div class="container"><div class="eyebrow">{eyebrow}</div><h1>{h1}</h1><p>{p}</p></div></section>'

def map_block(h=380):
    pins = [("Charlotte", 50, 50, True), ("Huntersville", 42, 16), ("Cornelius", 30, 8), ("Concord", 76, 26), ("Matthews", 70, 70), ("Mint Hill", 80, 52), ("Pineville", 40, 80)]
    pin_html = "".join(
        f'<div class="pin" style="left:{x}%;top:{y}%">{"<svg width=40 height=40 viewBox=&quot;0 0 24 24&quot;" if False else ""}'
        f'<svg width="{40 if m else 28}" height="{40 if m else 28}" viewBox="0 0 24 24" fill="{"#F5A524" if m else "#1565D8"}" stroke="#fff" stroke-width="1.5" aria-hidden="true"><path d="M12 22s7-6.2 7-12a7 7 0 1 0-14 0c0 5.8 7 12 7 12z"/><circle cx="12" cy="10" r="2.6" fill="#fff"/></svg>'
        f'<span style="font-size:{14 if m else 12}px">{n}</span></div>'
        for n, x, y, *rest in pins for m in [bool(rest and rest[0])])
    return f'''<div class="map" role="img" aria-label="Map of the Greater Charlotte service area" style="height:{h}px">
<div class="road" style="left:8%;top:62%;width:90%;height:10px;transform:rotate(-14deg)"></div>
<div class="road" style="left:44%;top:0;width:10px;height:100%;transform:rotate(18deg)"></div>
<div style="position:absolute;left:18%;top:4%;width:60%;height:18%;background:#C9E2D3;border-radius:40% 60% 50% 50%"></div>
<div style="position:absolute;right:-6%;bottom:-10%;width:34%;height:40%;background:#C6DCF0;border-radius:50%"></div>
<div class="radius"></div>{pin_html}<div class="note">About 25 miles around Charlotte</div></div>'''

def faq_list(items, open_first=True):
    return '<div class="faq">' + "".join(
        f'<details{" open" if (i == 0 and open_first) else ""}><summary>{E(q)}</summary><p>{E(a)}</p></details>' for i, (q, a) in enumerate(items)) + '</div>'

# ================================================================ HOME
reviews = [
    ("Our siding had green mildew all along the north side. They soft washed the whole house in about three hours and it honestly looks like new paint. On time, friendly and they cleaned up everything.", "Jennifer M.", "Ballantyne", "JM", "#DCE9FB", "#0D4DA8"),
    ("Booked online on Sunday night and they came out Tuesday morning. The black streaks on our roof are completely gone. Great price compared to the other quotes we got.", "David R.", "Huntersville", "DR", "#FFE8C2", "#7A4E00"),
    ("We used the Full Exterior package before listing our house. Driveway, gutters, roof and siding all look amazing. Our realtor asked who we used!", "Priya S.", "Matthews", "PS", "#DDF3E5", "#1F6B40"),
]
trust = [("Licensed & Insured", "Full coverage on every job"), ("Satisfaction Guarantee", "Not happy? We'll re-clean free"), ("8+ Years", "Serving Charlotte homeowners"), ("4.9★ on Google", "From 186 reviews")]
home = f'''
<section class="hero"><div class="container wrap">
<div class="copy">
<div class="eyebrow" style="color:#7FB3FF">Residential pressure &amp; soft washing in Charlotte, NC</div>
<h1>Make your home look brand new again.</h1>
<p class="lead" style="color:var(--on-dark);font-size:19px;max-width:540px">House washing, roof soft washing, driveways, decks and more. Safe for your home, tough on dirt, mold and grime. Fully licensed and insured.</p>
<div class="btns"><a class="btn btn-accent" href="/book" style="font-size:17px;padding:16px 28px">Book Your Cleaning</a><a class="btn btn-line" href="/contact" style="font-size:17px">Get a Free Quote</a></div>
<div class="small">No obligation · Fast response · Satisfaction guaranteed</div>
</div>
<div class="media"><img src="/assets/img/cv-hero.jpg" data-photo="hero" alt="Before and after soft washing of a two-story home with vinyl siding" width="1024" height="1024" fetchpriority="high">
<div class="next-slot" id="next-slot" hidden><small>Next available slot</small><strong id="next-slot-text"></strong></div></div>
</div></section>

<section class="trust"><div class="container grid" style="padding-left:24px;padding-right:24px">
{"".join(f'<div class="item"><div class="icon-circle">{ico("shield", 22)}</div><div><strong>{E(t)}</strong><span>{E(s)}</span></div></div>' for t, s in trust)}
</div></section>

<section class="section"><div class="container">
<div class="head"><div class="eyebrow">Our services</div><h2 class="h2">Everything outside your home, cleaned right</h2>
<p class="lead">We use soft washing on delicate surfaces and high pressure only where it's safe, so your home gets clean without damage.</p></div>
<div class="grid-3">{"".join(svc_card(s) for s in SERVICES)}</div>
<p class="center muted" style="margin-top:40px;font-size:15px">Also offering window cleaning, pool decks, rust &amp; oil stain removal, outdoor furniture, solar panels and play sets. <a class="more" href="/services">See all services</a></p>
</div></section>

<section class="section bg-tint"><div class="container split">
<div class="stack" style="gap:18px;flex:1 1 360px"><div class="eyebrow">Before &amp; after</div><h2 class="h2">See the difference for yourself</h2>
<p class="lead" style="font-size:17px">Drag the slider to compare. Moss, algae and black streaks, gone in a single soft wash visit.</p><a class="more" href="/gallery">View full gallery →</a></div>
<div data-ba style="flex:1.4 1 520px;display:flex;flex-direction:column;gap:16px">
<div class="ba"><img src="/assets/img/cv-roof-before.jpg" data-photo="ba-before" alt="Roof covered in moss before cleaning">
<img class="after" src="/assets/img/cv-roof.jpg" data-photo="ba-after" alt="Clean roof after soft washing">
<div class="divider"></div><div class="knob">{ico("arrows", 20, "#0B1F33")}</div>
<span class="label dark">AFTER</span><span class="label light">BEFORE</span></div>
<label class="muted" style="display:flex;align-items:center;gap:12px;font-size:14px">Compare<input class="ba-range" type="range" min="0" max="100" value="50"></label>
</div></div></section>

<section class="section"><div class="container">
<div class="head"><div class="eyebrow">Packages</div><h2 class="h2">Bundle and save</h2><p class="lead" style="font-size:17px">Prices are for an average-size home (up to 2,500 sq ft). Final price confirmed after a free quote.</p></div>
<div class="grid-3">{"".join(pkg_card(p) for p in PACKAGES)}</div>
</div></section>

<section class="section bg-navy" style="padding:88px 0"><div class="container">
<h2 class="h2 center" style="margin-bottom:48px">How it works</h2>
<div class="grid-3" style="grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:32px">
<div class="step"><div class="num">1</div><h3>Book online</h3><p>Choose your service, pick a date and time that suits you, and get instant confirmation.</p></div>
<div class="step"><div class="num">2</div><h3>We clean</h3><p>Our insured team arrives on time and cleans safely with the right method for each surface.</p></div>
<div class="step"><div class="num">3</div><h3>Enjoy the results</h3><p>Your home looks brand new. Not satisfied? We come back and fix it at no charge.</p></div>
</div></div></section>

<section class="section"><div class="container">
<div class="head" style="margin-bottom:40px"><div class="eyebrow">Reviews</div><h2 class="h2">What your neighbors say</h2><p class="muted">4.9 stars from 186 Google reviews</p></div>
<div class="grid-3">{"".join(f'<div class="card review"><div class="stars" aria-label="5 out of 5 stars">★★★★★</div><p>{E(t)}</p><div class="who"><div class="avatar" style="background:{bg};color:{fg}" aria-hidden="true">{ini}</div><div><strong>{n}</strong><small>{pl} · Google review</small></div></div></div>' for t, n, pl, ini, bg, fg in reviews)}</div>
</div></section>

<section class="section bg-tint"><div class="container split">
<div class="stack" style="gap:18px;flex:1 1 380px"><div class="eyebrow">Service area</div><h2 class="h2">Proudly serving Charlotte and nearby</h2>
<div class="chips">{"".join(f'<span class="chip">{c}</span>' for c in CITIES)}</div>
<p class="muted" style="font-size:15px">Don't see your area? <a class="more" href="/contact">Ask us</a>, we may still cover you.</p></div>
<div style="flex:1 1 460px">{map_block()}</div>
</div></section>

<section class="section"><div class="container" style="max-width:860px">
<h2 class="h2 center" style="margin-bottom:32px">Frequently asked questions</h2>{faq_list(HOME_FAQ)}
<p class="center" style="margin-top:24px"><a class="more" href="/faq">See all questions →</a></p>
</div></section>'''
home_js = '''<script>
(function(){ /* show next available booking slot on the hero */
  if(!window.CV||!CV.supabaseReady) return;
  fetch('/api/availability?next=1').then(r=>r.ok?r.json():null).then(d=>{
    if(!d||!d.next) return;
    document.getElementById('next-slot-text').textContent=d.next.label;
    document.getElementById('next-slot').hidden=false;
  }).catch(()=>{});
})();
</script>'''
page("index.html", "ClearView Pressure Washing | House, Roof & Driveway Cleaning in Charlotte, NC",
     "Professional pressure washing and soft washing in Charlotte, NC. House washing, roof cleaning, driveways, decks, patios and gutters. Book online in under a minute.",
     "home", home, home_js)

# ================================================================ SERVICE PAGES
for s in SERVICES:
    others = "".join(f'<a class="other-link card" href="/services/{o["slug"]}">{E(o["name"])}<span>from <span data-price="{o["id"]}">${o["price"]}</span> →</span></a>' for o in SERVICES if o is not s)
    if s.get("before"):
        left = (s["before"][0], s["before"][1], "BEFORE"); right_label = "AFTER"; res_title = "Real results"
    else:
        left = ("cv-worker.jpg", "Technician pressure washing", "OUR CREW"); right_label = "THE RESULT"; res_title = "On the job"
    steps = [("Inspect", "We walk the property, check surfaces and protect plants, lights and outlets."), ("Pre-treat", "Eco-friendly solutions loosen dirt, mold and stains for a deeper clean."), ("Clean", "The right pressure for each surface, from gentle soft wash to surface cleaners."), ("Final check", "We rinse everything, walk the job with you and send after photos.")]
    body = f'''
<section class="svc-hero"><div class="container wrap">
<div class="copy">
<div class="crumbs"><a href="/">Home</a> / <a href="/services">Services</a> / <strong style="color:var(--text)">{E(s["name"])}</strong></div>
<span class="tag" style="align-self:flex-start;font-size:13px;padding:6px 12px">{E(s["tag"])}</span>
<h1>{E(s["title"])}</h1>
<p class="lead">{E(s["intro"])}</p>
<div class="muted" style="font-size:15px">Starting at <strong style="font-family:var(--display);font-size:30px;color:var(--text)" data-price="{s["id"]}">${s["price"]}</strong> <span style="font-size:14px">{E(s["note"])}</span></div>
<div class="btns"><a class="btn btn-accent" href="/book?service={s["id"]}">Book This Service</a><a class="btn btn-soft" href="/contact">Get a Free Quote</a></div>
</div>
<img src="/assets/img/{s["img"]}" data-photo="banner-{s["id"]}" alt="{E(s["name"])}" width="1400" height="900">
</div></section>

<section class="section"><div class="container split" style="align-items:flex-start">
<div class="stack" style="gap:20px"><h2 class="h2" style="font-size:36px">What's included</h2><ul class="checks">{"".join(f"<li>{ico('check', 22, '#3B9B5E', 3)}{E(i)}</li>" for i in s["includes"])}</ul></div>
<div class="stack"><h2 class="h2" style="font-size:36px">Why it matters</h2>{"".join(f'<div class="card benefit"><h3>{E(t)}</h3><p>{E(d)}</p></div>' for t, d in s["benefits"])}</div>
</div></section>

<section class="section bg-navy" style="padding:80px 0"><div class="container">
<h2 class="h2 center" style="font-size:36px;margin-bottom:40px">Our process</h2>
<div class="grid-4" style="gap:28px">{"".join(f'<div class="stack" style="gap:12px"><div class="step"><div class="num" style="width:52px;height:52px;font-size:22px">{i+1}</div></div><h3 style="font-size:20px;text-align:center">{t}</h3><p style="color:var(--on-dark);line-height:1.6;text-align:center;font-size:15px">{d}</p></div>' for i, (t, d) in enumerate(steps))}</div>
</div></section>

<section class="section" style="padding-bottom:40px"><div class="container stack" style="gap:28px">
<h2 class="h2" style="font-size:36px">{res_title}</h2>
<div class="grid-3" style="grid-template-columns:repeat(auto-fit,minmax(320px,1fr));gap:20px">
<div class="result-img"><img src="/assets/img/{left[0]}" alt="{E(left[1])}" loading="lazy"><span class="label light tl">{left[2]}</span></div>
<div class="result-img"><img src="/assets/img/{s["img"]}" alt="{E(s["name"])}" loading="lazy"><span class="label dark">{right_label}</span></div>
</div></div></section>

<section class="section" style="padding-top:48px"><div class="container split" style="align-items:flex-start">
<div class="stack" style="flex:1.3 1 480px"><h2 class="h2" style="font-size:36px">Common questions</h2>{"".join(f'<div class="qa"><h3>{E(q)}</h3><p>{E(a)}</p></div>' for q, a in s["faqs"])}</div>
<div class="stack" style="gap:12px;flex:1 1 320px"><h2 style="font-size:24px">Other services</h2>{others}</div>
</div></section>'''
    page(f'services/{s["slug"]}.html', f'{s["name"]} in Charlotte, NC | ClearView Pressure Washing',
         f'{s["intro"]} Starting at ${s["price"]}. Book online today.', "services", body)

# ================================================================ ALL SERVICES
body = page_hero("Our services", "Every exterior surface, cleaned the right way", "Soft washing for delicate surfaces, pressure washing where it is safe. Pick a service to see what is included.") + f'''
<section class="section" style="padding-bottom:40px"><div class="container stack" style="gap:32px">
<h2 class="h2" style="font-size:36px">Main services</h2>
<div class="grid-3">{"".join(svc_card(s, "View details →", "short") for s in SERVICES)}</div>
</div></section>
<section class="section" style="padding-top:48px"><div class="container stack" style="gap:32px">
<div class="stack" style="gap:10px"><h2 class="h2" style="font-size:36px">Add-on services</h2><p class="muted" style="font-size:17px">Add any of these to your booking, or book them on their own.</p></div>
<div class="grid-3" style="grid-template-columns:repeat(auto-fit,minmax(340px,1fr));gap:16px">
{"".join(f'<div class="card" style="padding:22px;display:flex;gap:18px;align-items:flex-start"><img src="/assets/img/{img}" data-photo="addon-{i}" alt="{E(n)}" loading="lazy" style="width:96px;height:96px;flex:none;border-radius:12px;object-fit:cover"><div class="stack" style="gap:6px;flex:1"><div class="row-between"><h3 style="font-size:18px">{E(n)}</h3><span class="muted" style="font-size:14px;white-space:nowrap">from <strong style="color:var(--text)" data-price="{i}">${p}</strong></span></div><p class="muted" style="font-size:15px;line-height:1.55">{E(d)}</p></div></div>' for i, n, p, img, d in ADDONS)}
</div>
<div class="bg-tint" style="border-radius:18px;padding:24px 28px;display:flex;flex-wrap:wrap;gap:16px;justify-content:space-between;align-items:center">
<p style="font-size:17px"><strong>Don't see what you need?</strong> <span class="muted">We clean most outdoor surfaces. Just ask.</span></p><a class="btn btn-soft" href="/contact">Ask for a quote</a></div>
</div></section>'''
page("services.html", "Pressure Washing Services in Charlotte, NC | ClearView",
     "House washing, roof cleaning, driveway and concrete, deck and fence, patio and paver, gutter cleaning plus add-ons. See starting prices and book online.", "services", body)

# ================================================================ PACKAGES
rows = [(s["id"], s["name"], s["price"], b) for s, b in zip(SERVICES, ["Home size and number of stories", "Roof size, pitch and growth level", "Square footage and staining", "Square footage; staining extra", "Square footage; sealing from $399", "Linear feet and number of stories"])]
rows += [("window", "Window Cleaning", 149, "Number of windows"), ("pool", "Pool Deck Cleaning", 149, "Square footage"), ("rust", "Rust & Oil Stain Removal", 99, "Number and size of stains"), ("solar", "Solar Panel Cleaning", 129, "Number of panels")]
for p in PACKAGES: p["show_blurb"] = True
body = page_hero("Packages &amp; pricing", "Simple, upfront pricing", "Starting prices for an average home up to 2,500 sq ft. We confirm your exact price before any work begins, with no hidden fees.") + f'''
<section class="section" style="padding-bottom:48px"><div class="container"><div class="grid-3">{"".join(pkg_card(p) for p in PACKAGES)}</div></div></section>
<section class="section-sm"><div class="container stack" style="gap:24px"><h2 class="h2" style="font-size:34px">Individual service prices</h2>
<div class="table-wrap"><table style="min-width:640px"><thead><tr><th>Service</th><th>Starting at</th><th>Based on</th><th></th></tr></thead><tbody>
{"".join(f'<tr><td style="font-weight:600">{E(n)}</td><td style="font-family:var(--display);font-weight:700;font-size:18px" data-price="{i}">${p}</td><td class="muted">{E(b)}</td><td style="text-align:right"><a class="more" href="/book?service={i}">Book →</a></td></tr>' for i, n, p, b in rows)}
</tbody></table></div></div></section>
<section class="section" style="padding-top:48px"><div class="container stack" style="gap:24px"><h2 class="h2" style="font-size:34px">What affects your price?</h2>
<div class="grid-4" style="gap:20px">{"".join(f'<div class="bg-tint" style="border-radius:16px;padding:24px"><h3 style="font-size:19px;margin-bottom:8px">{t}</h3><p class="muted" style="font-size:15px;line-height:1.6">{d}</p></div>' for t, d in [("Size", "Larger homes and surfaces take more time and solution."), ("Height", "Two- and three-story homes need extra equipment and care."), ("Condition", "Heavy mold, moss or old stains need extra treatment."), ("Access", "Steep slopes, tight spaces or no water access can add time.")])}</div>
</div></section>'''
page("packages.html", "Pressure Washing Prices & Packages | ClearView Charlotte",
     "Upfront starting prices for house washing, roof cleaning, driveways and more. Save with the Curb Appeal, Full Exterior and Seasonal packages.", "packages", body)

# ================================================================ GALLERY
G = [("Ballantyne", "Vinyl siding soft wash", "House", "cv-house.jpg", None), ("Huntersville", "Moss & streak removal", "Roof", "cv-roof.jpg", "cv-roof-before.jpg"),
     ("Matthews", "Concrete driveway & stains", "Driveway", "cv-driveway.jpg", "cv-rust.jpg"), ("Cornelius", "Composite deck refresh", "Deck & Fence", "cv-deck.jpg", None),
     ("Mint Hill", "Paver patio clean & seal", "Patio", "cv-patio.jpg", None), ("Concord", "Gutter clean-out & brightening", "Gutters", "cv-house.jpg", "cv-gutter.jpg"),
     ("Myers Park", "Pool deck cleaning", "Patio", "cv-pool.jpg", None), ("Pineville", "Fire pit patio & furniture", "Patio", "cv-furniture.jpg", None),
     ("South End", "Play set cleaning", "Deck & Fence", "cv-playset.jpg", None)]
def gcard(pl, t, cat, after, before):
    if before:
        media = f'''<div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));height:240px">
<div style="position:relative"><img src="/assets/img/{before}" alt="Before: {E(t)}" loading="lazy" style="width:100%;height:100%;object-fit:cover"><span class="label light tl" style="font-size:11px;padding:4px 8px">BEFORE</span></div>
<div style="position:relative;border-left:3px solid #fff"><img src="/assets/img/{after}" alt="After: {E(t)}" loading="lazy" style="width:100%;height:100%;object-fit:cover"><span class="label dark" style="font-size:11px;padding:4px 8px;left:10px;top:10px">AFTER</span></div></div>'''
    else:
        media = f'<img src="/assets/img/{after}" alt="{E(t)}" loading="lazy" style="width:100%;height:240px;object-fit:cover">'
    return f'<div class="card" data-cat="{E(cat)}">{media}<div style="padding:18px 20px" class="row-between"><div><strong>{E(t)}</strong><div class="muted" style="font-size:14px">{pl}</div></div><span class="tag">{E(cat)}</span></div></div>'
cats = ["All", "House", "Roof", "Driveway", "Deck & Fence", "Patio", "Gutters"]
body = page_hero("Gallery", "Before &amp; after", "Real homes, real results. Filter by service to see the difference a professional clean makes.") + f'''
<section class="section" style="padding-top:56px"><div class="container stack" style="gap:32px">
<div class="chips" style="justify-content:center" role="group" aria-label="Filter by service">{"".join(f'<button class="chip" type="button" data-filter="{E(c)}" aria-pressed="{"true" if c == "All" else "false"}">{E(c)}</button>' for c in cats)}</div>
<div class="grid-3" style="grid-template-columns:repeat(auto-fit,minmax(340px,1fr))">{"".join(gcard(*g) for g in G)}</div>
</div></section>'''
page("gallery.html", "Before & After Gallery | ClearView Pressure Washing Charlotte",
     "See before and after photos of house washing, roof cleaning, driveways, decks and patios across Charlotte, NC.", "gallery", body)

# ================================================================ ABOUT
values = [("Safety first", "The right pressure for every surface. Soft wash where it matters."), ("Fully insured", "Licensed and insured, so your home is protected on every job."), ("Eco-friendly", "Biodegradable cleaning solutions that are safe for plants and pets."), ("Guaranteed work", "Not happy? We'll come back and make it right at no charge.")]
team = [("MR", "#DCE9FB", "#0D4DA8", "Marcus Reed", "Founder & Lead Technician"), ("DO", "#FFE8C2", "#7A4E00", "Daniel Ortiz", "Senior Technician"), ("TG", "#DDF3E5", "#1F6B40", "Tasha Greene", "Customer Care & Scheduling")]
body = f'''
<section class="bg-tint"><div class="container split" style="padding-top:72px;padding-bottom:72px">
<div class="stack" style="gap:20px;flex:1 1 480px"><div class="eyebrow">About us</div><h1 style="font-size:clamp(36px,5vw,50px)">A local business that treats your home like our own</h1>
<p class="lead">ClearView started in 2018 with one pressure washer, one truck and a simple idea: homeowners in Charlotte deserved a cleaning company that shows up on time and does careful work. Founder Marcus Reed spent years in exterior painting and saw how much damage the wrong pressure could do to a home.</p>
<p class="lead">Today our insured team has cleaned more than 2,400 homes across Greater Charlotte. We believe in showing up on time, doing the job right the first time, and leaving every property cleaner than we found it.</p></div>
<img src="/assets/img/cv-worker.jpg" data-photo="about" alt="ClearView technician pressure washing" style="flex:1 1 440px;height:440px;border-radius:20px;object-fit:cover;box-shadow:0 16px 40px rgba(11,31,51,.18)">
</div></section>
<section class="section"><div class="container"><h2 class="h2 center" style="margin-bottom:40px">What we stand for</h2>
<div class="grid-4">{"".join(f'<div class="card" style="padding:28px;display:flex;flex-direction:column;gap:12px"><div class="icon-circle" style="border-radius:12px;width:48px;height:48px">{ico("shield", 24)}</div><h3 style="font-size:20px">{t}</h3><p class="muted" style="font-size:15px;line-height:1.6">{d}</p></div>' for t, d in values)}</div></div></section>
<section class="bg-navy"><div class="container grid-4 center" style="padding-top:72px;padding-bottom:72px;gap:32px">
{"".join(f'<div class="stack" style="gap:6px"><span style="font-family:var(--display);font-size:44px;font-weight:700;color:var(--accent)">{n}</span><span style="color:var(--on-dark)">{l}</span></div>' for n, l in [("2,400+", "Homes cleaned"), ("8", "Years in business"), ("4.9★", "Google rating"), ("100%", "Satisfaction guarantee")])}
</div></section>
<section class="section"><div class="container"><h2 class="h2 center" style="margin-bottom:40px">Meet the team</h2>
<div class="grid-3">{"".join(f'<div class="stack center" style="align-items:center;gap:12px"><div class="avatar" style="width:160px;height:160px;font-size:48px;background:{bg};color:{fg}" aria-hidden="true">{ini}</div><strong style="font-size:18px">{n}</strong><span class="muted">{r}</span></div>' for ini, bg, fg, n, r in team)}</div></div></section>'''
page("about.html", "About ClearView Pressure Washing | Charlotte, NC",
     "Locally owned and insured pressure washing company serving Charlotte since 2018. Meet the team behind ClearView.", "about", body)

# ================================================================ FAQ
body = page_hero("FAQ", "Frequently asked questions", "Everything you need to know about our services, booking and pricing. Can't find an answer? Call or message us.") + f'''
<section class="section" style="padding-top:64px"><div class="container stack" style="max-width:900px;gap:40px">
{"".join(f'<div class="stack" style="gap:12px"><h2 style="font-size:26px">{E(g)}</h2>{faq_list(items, gi == 0)}</div>' for gi, (g, items) in enumerate(FAQ_GROUPS))}
</div></section>'''
faq_ld = '<script type="application/ld+json">' + json.dumps({"@context": "https://schema.org", "@type": "FAQPage", "mainEntity": [{"@type": "Question", "name": q, "acceptedAnswer": {"@type": "Answer", "text": a}} for _, items in FAQ_GROUPS for q, a in items]}) + '</script>'
page("faq.html", "Pressure Washing FAQ | ClearView Charlotte",
     "Answers about soft washing, booking, rain, pricing and payment for ClearView Pressure Washing in Charlotte, NC.", "faq", body, faq_ld)

# ================================================================ CONTACT / QUOTE
svc_checks = [s["name"] for s in SERVICES] + ["Other / not sure"]
body = f'''
<section class="bg-tint"><div class="container" style="padding-top:56px;padding-bottom:88px"><div class="book-layout" style="gap:40px">
<div class="stack" style="flex:999 1 560px;min-width:0;gap:24px">
<div class="stack" style="gap:12px"><h1 style="font-size:clamp(36px,5vw,46px)">Get a free quote</h1><p class="lead">Tell us what you need and we'll send you an exact price, usually within 2 business hours. No obligation.</p></div>
<form class="form-card" id="quote-form" novalidate>
<div class="fields-2">
<label class="field">Full name<input name="name" type="text" required autocomplete="name" placeholder="Jane Smith" maxlength="80"></label>
<label class="field">Phone<input name="phone" type="tel" required autocomplete="tel" placeholder="(704) 555-0100" pattern="[0-9\\(\\)\\+\\.\\s\\-]{{7,20}}"></label>
<label class="field">Email<input name="email" type="email" required autocomplete="email" placeholder="you@email.com" maxlength="120"></label>
<label class="field">Property address<input name="address" type="text" autocomplete="street-address" placeholder="Street, city, ZIP" maxlength="160"></label>
</div>
<fieldset style="border:0;padding:0;margin:0" class="stack"><legend class="field" style="margin-bottom:10px">Services you're interested in</legend>
<div class="fields-2" style="grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:10px">{"".join(f'<label class="check check-box"><input type="checkbox" name="services" value="{E(n)}">{E(n)}</label>' for n in svc_checks)}</div></fieldset>
<label class="field">Tell us about the job<textarea name="message" rows="5" maxlength="2000" placeholder="Size of the area, how dirty it is, any stains or problem spots…"></textarea></label>
<label class="field">Photos help us quote faster (optional)<span class="dropzone">Up to 5 photos, 8 MB each<input type="file" accept="image/*" multiple></span></label>
<label class="field">Best way to reach you<select name="contact_pref"><option>Phone call</option><option>Text message</option><option>Email</option></select></label>
<label class="hp" aria-hidden="true">Leave this empty<input name="website" tabindex="-1" autocomplete="off"></label>
<div id="quote-msg" class="alert" hidden role="status"></div>
<button class="btn btn-accent" type="submit" style="align-self:flex-start;font-size:17px">Send My Free Quote Request</button>
<p class="muted" style="font-size:13px">We never share your information. Protected by spam filtering.</p>
</form></div>
<aside class="stack" style="flex:1 1 320px;min-width:0;gap:20px">
<div class="bg-navy stack" style="border-radius:20px;padding:28px"><h2 style="font-size:22px">Prefer to talk?</h2>
<a class="btn btn-accent" href="tel:{BIZ["tel"]}" data-biz-href="tel">Call <span data-biz="phone" style="margin-left:4px">{BIZ["phone"]}</span></a>
<a class="btn btn-line" href="sms:{BIZ["tel"]}" data-biz-href="sms">Text us</a>
<div class="stack" style="gap:6px;font-size:15px;color:var(--on-dark)"><a style="color:var(--on-dark)" href="mailto:{BIZ["email"]}" data-biz-href="mailto" data-biz="email">{BIZ["email"]}</a><span>Serving Charlotte, NC and 25 miles around</span></div></div>
<div class="card stack" style="padding:28px;gap:10px;font-size:15px"><h2 style="font-size:20px">Business hours</h2>
<div class="row-between"><span>Monday – Friday</span><strong data-biz="hoursWeekdays">{BIZ["wk"]}</strong></div>
<div class="row-between"><span>Saturday</span><strong data-biz="hoursSaturday">{BIZ["sat"]}</strong></div>
<div class="row-between"><span>Sunday</span><strong data-biz="hoursSunday">{BIZ["sun"]}</strong></div></div>
{map_block(240)}
<a class="more center" href="/book">Already know what you need? Book online →</a>
</aside></div></div></section>'''
page("contact.html", "Get a Free Pressure Washing Quote | ClearView Charlotte",
     "Request a free, no-obligation pressure washing quote in Charlotte, NC. Add photos for a faster, exact price.", "contact", body, cta=False)

# ================================================================ BOOK
body = '''
<section class="bg-tint"><div class="container stack" style="padding-top:48px;padding-bottom:88px;gap:32px">
<div class="stack" style="gap:10px"><h1 style="font-size:clamp(34px,5vw,44px)">Book your cleaning</h1><p class="muted" style="font-size:17px">Choose your services, pick a time that works for you, and you're done. No payment needed today.</p></div>
<ol class="steps-bar" id="steps" style="list-style:none;padding:0;margin:0"></ol>
<div class="book-layout">
<div class="book-main" id="book-main">

<div data-step="1" class="stack" style="gap:20px">
<h2 style="font-size:26px">1. What do you need cleaned?</h2>
<div class="sub-label">Services</div><div class="opt-grid" id="opt-service"></div>
<div class="sub-label">Or save with a package</div><div class="opt-grid" id="opt-package"></div>
<div class="sub-label">Add-ons</div><div class="opt-grid" id="opt-addon"></div>
<label class="field">Approximate home size<select id="home-size"><option>Up to 1,500 sq ft</option><option selected>1,500 – 2,500 sq ft</option><option>2,500 – 3,500 sq ft</option><option>Over 3,500 sq ft</option></select></label>
</div>

<div data-step="2" class="stack" style="gap:20px" hidden>
<h2 style="font-size:26px">2. Pick a date and time</h2>
<div style="display:flex;flex-wrap:wrap;gap:28px">
<div class="stack" style="flex:1 1 340px;min-width:0;gap:14px">
<div class="cal-head"><button type="button" id="cal-prev" aria-label="Previous month">‹</button><strong id="cal-title" style="font-size:18px" aria-live="polite"></strong><button type="button" id="cal-next" aria-label="Next month">›</button></div>
<div class="cal" aria-hidden="true"><span class="dow">Sun</span><span class="dow">Mon</span><span class="dow">Tue</span><span class="dow">Wed</span><span class="dow">Thu</span><span class="dow">Fri</span><span class="dow">Sat</span></div>
<div class="cal" id="cal-days"></div>
<div class="legend"><span><i style="background:#DCE9FB"></i>Available</span><span><i style="background:#1565D8"></i>Selected</span><span><i style="background:#EEF1F4"></i>Fully booked / closed</span></div>
</div>
<div class="stack" style="flex:1 1 240px;min-width:0;gap:12px">
<strong id="slot-title" style="font-size:16px">Pick a date first</strong>
<div class="stack" id="slots" style="gap:12px"></div>
<p class="muted" style="font-size:13px;line-height:1.5">Arrival window is 30 minutes. We'll let you know when we're on the way.</p>
</div></div></div>

<form data-step="3" class="stack" style="gap:18px" id="details" hidden novalidate>
<h2 style="font-size:26px">3. Your details</h2>
<div class="fields-2">
<label class="field">Full name<input name="name" required autocomplete="name" placeholder="Jane Smith" maxlength="80"></label>
<label class="field">Phone<input name="phone" type="tel" required autocomplete="tel" placeholder="(704) 555-0100" pattern="[0-9\\(\\)\\+\\.\\s\\-]{7,20}"></label>
<label class="field">Email<input name="email" type="email" required autocomplete="email" placeholder="you@email.com" maxlength="120"></label>
<label class="field">Service address<input name="address" required autocomplete="street-address" placeholder="Street, city, ZIP" maxlength="160"></label>
</div>
<label class="field">Anything we should know? (optional)<textarea name="notes" rows="4" maxlength="2000" placeholder="Gate code, pets, problem areas…"></textarea></label>
<label class="field">Add photos (optional)<span class="dropzone">Up to 5 photos, 8 MB each<input type="file" id="photos" accept="image/*" multiple></span></label>
<label class="check"><input type="checkbox" name="sms_reminder" checked>Text me a reminder the day before</label>
<label class="hp" aria-hidden="true">Leave this empty<input name="website" tabindex="-1" autocomplete="off"></label>
</form>

<div data-step="4" class="stack center" style="align-items:center;gap:18px;padding:24px 0" hidden>
<div class="success-icon">CHECK_ICON</div>
<h2 style="font-size:32px" id="done-title">You're booked!</h2>
<p class="muted" style="font-size:17px;max-width:500px;line-height:1.6" id="done-text"></p>
<div class="btns" style="justify-content:center"><a class="btn btn-soft" id="ics" href="#" download="clearview-booking.ics">Add to calendar</a><a class="btn btn-blue" href="/">Back to home</a></div>
</div>

<div id="book-error" class="alert err" hidden role="alert"></div>
<div class="nav-row" id="nav-row"><button type="button" class="btn btn-ghost" id="back">← Back</button><button type="button" class="btn btn-accent" id="next">Continue →</button></div>
</div>

<aside class="book-side" aria-label="Your booking summary">
<h2 style="font-size:22px">Your booking</h2>
<div class="stack" style="gap:10px;font-size:15px" id="sum-items"><span style="color:var(--on-dark-2)">No services selected yet</span></div>
<div class="divider-line stack" style="gap:8px"><div class="sum-row"><span class="k">Date</span><span id="sum-date">—</span></div><div class="sum-row"><span class="k">Arrival</span><span id="sum-time">—</span></div></div>
<div class="divider-line row-between" style="align-items:baseline"><span style="font-size:15px;color:var(--on-dark-2)">Estimated total</span><span class="total" id="sum-total">$0</span></div>
<p style="font-size:13px;color:var(--on-dark-2);line-height:1.5">Starting prices for an average home. Your final price is confirmed on site before we start. Pay after the job is done.</p>
<div style="display:flex;gap:10px;align-items:center;font-size:14px;color:var(--on-dark)">SHIELD_ICON Licensed, insured &amp; satisfaction guaranteed</div>
</aside>
</div></div></section>'''.replace("CHECK_ICON", ico("check", 40, "#2E7D4F", 3)).replace("SHIELD_ICON", ico("shield", 20, "#F5A524"))
page("book.html", "Book Online | ClearView Pressure Washing Charlotte",
     "Book house washing, roof cleaning, driveway cleaning and more online. Pick your date and time and get instant confirmation.", "book", body,
     '<script src="/assets/js/book.js"></script>', cta=False)

print("Pages built.")
