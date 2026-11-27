/* =====================================================================
   ClearView — WEBSITE SETTINGS
   Edit the values below, save, and redeploy. Everything on the site
   (phone, email, hours, banner…) updates automatically.
   ===================================================================== */
window.SITE_CONFIG = {
  // 1) From Supabase → Project Settings → API (both are safe to be public)
  supabaseUrl:"https://dphmdpfiqfajjwtsmuym.supabase.co",
  supabaseAnonKey: "sb_publishable_4ucjIKAItYQLBs4Et7qkCw_II3rPHGL",

  // 2) Business details
  businessName: "ClearView Pressure Washing",
  phone: "(704) 555-0182",
  phoneLink: "+17045550182",
  textLink: "+17045550182",          // number for "Text us" (SMS / WhatsApp)
  email: "hello@clearviewwash.com",
  areaLine: "Serving Greater Charlotte, NC",
  hoursWeekdays: "7:00 AM – 6:00 PM",
  hoursSaturday: "8:00 AM – 2:00 PM",
  hoursSunday: "Closed",
  year: new Date().getFullYear(),

  // 3) Offer banner at the top of every page (set show: false to hide it)
  banner: {
    show: true,
    text: "Holiday Special: 15% off house washing. Book by Dec 31",
    linkText: "Claim offer",
  },

  // 4) Social links (leave "" to hide)
  facebook: "#",
  instagram: "#",
  googleReviews: "#",
};
