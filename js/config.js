/*
  Nest & Rest Cleaning: site settings.
  Prices, services, offers, areas, FAQs and contact details all live here.
  Prices, offers and contact details update on every page as soon as this file is saved.
  New pages (a new service or area) need a rebuild: run `node tools/build.mjs`.
*/
window.NR_CONFIG = {
  siteUrl: "https://nestnrestcleaning.com",

  /* Opening soon. While open is false, the website says you're still getting ready: a notice on the home page's hero and
     in the top bar of every page, "Opening soon" on the header and phone buttons, and no form that sends anything (booking,
     quotes, "Text me this price", gift cards). Prices, services and guides stay, so people can see what to expect.
     WHEN YOU'RE READY FOR CLIENTS: change open to true, then run `node tools/build.mjs` and push. Everything comes back.
     badge: the short label. notice: the sentence visitors read (keep it to one or two sentences). */
  launch: {
    open: false,
    badge: "Opening soon",
    notice: "I'm still getting Nest & Rest ready, so I'm not taking bookings yet. Have a look around: prices and services are all here."
  },

  /* Which home page the site shows. "3d": the animated 3D house, with the waitlist while launch.open is false.
     "classic": the earlier page (the CN Tower at dawn). After changing it, run `node tools/build.mjs` and push. */
  homePage: "3d",

  business: {
    name: "Nest & Rest Cleaning",
    tagline: "We clean. You rest.",
    owner: "Mann Patel",
    ownerFirstName: "Mann",
    /* Your phone number: phoneDisplay as people see it (e.g. "647 555 0123"), phone with +1 (e.g. "+16475550123").
       Leave both "" to keep your number private: every call and text button is hidden and the site points people to email instead. */
    phoneDisplay: "",
    phone: "",
    // WhatsApp number in international format, digits only. Leave "" to hide every WhatsApp button.
    whatsapp: "",
    email: "nestnrestcleaning@gmail.com",
    /* Your business mailing address, e.g. "PO Box 12345, Scarborough, ON M1B 0A1". A PO box or mailbox service is fine.
       Canada's anti-spam law (CASL) needs it in every business email and text, and Ontario's Consumer Protection Act
       needs it shown when customers book online. Once set, it appears in the footer, the policies, the booking page and every email. */
    mailingAddress: "",
    base: "Scarborough, Toronto",
    region: "ON",
    hours: "Every day, 9am to 11pm",
    hoursShort: "Daily, 9am–11pm",
    areaLabel: "Scarborough & North York",
    replyPromise: "within 2 hours during business hours",
    // Paste your Google Business Profile review link here once it exists.
    googleReviewUrl: "",
    // Copy these from your Google Business Profile. A rating pill appears beside the founding offer once count is above 0.
    googleRating: { rating: 0, count: 0 },
    instagramUrl: "",
    facebookUrl: "",
    /* Your listings on other sites, so Google and AI assistants can tell they're all the same business.
       Paste each public profile link once it exists (the "Share" link from Google Maps is fine), then run `node tools/build.mjs`.
       They're added to the business data on every page. Leave "" for any you haven't set up. */
    googleBusinessUrl: "",
    yelpUrl: "",
    homestarsUrl: ""
  },

  /* Where booking requests, quotes and reviews are delivered.
     "formsubmit" emails each one to the address below through formsubmit.co (free, no account).
     The first request sends a one-time activation email to that inbox: click "Activate". */
  /* Where the website's forms go. "formsubmit" emails each request to the inbox below.
     To save every request to your Google Sheet instead (docs/google-sheet-setup.md), use:
       delivery: { provider: "sheet", endpoint: "https://script.google.com/macros/s/…/exec" },
     then run `node tools/build.mjs` so the privacy notes name the sheet.
     To send every request to your own n8n form flow instead, use:
       delivery: { provider: "webhook", endpoint: "https://n8n.your-domain.example/webhook/forms" },
     The endpoint must start with https://. It also needs the server block below filled in. Run `node tools/build.mjs` after changing it. */
  delivery: {
    provider: "formsubmit",
    endpoint: "https://formsubmit.co/ajax/nestnrestcleaning@gmail.com"
  },

  /* Optional tracking for ads and growth. Paste IDs to switch on; leave blank to keep off. */
  analytics: {
    ga4Id: "G-7YT1SGQCCS", // Google Analytics 4 Measurement ID
    metaPixelId: ""   // e.g. "123456789012345" from Meta Events Manager
  },

  /* Trust badges. Switch one to true only once it's actually true for your business.
     The insurance badge isn't here: its spot is commented out in the home hero's promises (heroFacts() in tools/build.mjs)
     until the policy starts in November 2026. */
  badges: {
    ecoProducts: false,
    backgroundChecked: false
  },

  currency: "CAD",
  // Small suppliers (under $30,000 in 12 months) don't charge HST in Ontario. Set 0.13 once registered.
  // While it's 0, prices and booking summaries say "No HST charged". Once set, they show HST as its own line.
  taxRate: 0,
  // Change this date whenever prices, extras or the checklist change. It travels with every booking request,
  // so you can tell which prices a customer saw.
  pricingVersion: "2026-10-28",

  offers: {
    founding: {
      active: true,
      label: "Founding household",
      percent: 20,
      spots: 50,
      // Add 1 here after each new founding household books.
      claimed: 0,
      /* Show "X of 50 founding spots left". Off by default: switch it on only while you update "claimed"
         after every founding booking, so the count is always true. */
      showSpotsLeft: false,
      text: "Our first 50 households receive 20% off their first visit."
    },
    // Referral credit in dollars, for both the existing client and the friend. Terms are on the Service Policies page.
    referral: 25,
    /* "Gift a clean": the gift page is always live; the home-page banner shows only in these months (11 = November). */
    gift: {
      active: true,
      bannerMonths: [11, 12],
      amounts: [100, 150, 200, 250],
      headline: "Gift a clean this holiday season.",
      text: "Give someone in Scarborough or North York a few hours back. Gift cards never expire and work for any service."
    }
  },

  /* The thin bar at the top of every page (not the booking page). Every message must be true today.
     The founding-household offer is added automatically while it's active. Set active: false to hide the bar. */
  announce: {
    active: true,
    messages: ["Free re-clean if anything's missed", "No deposit. You pay after your clean"]
  },

  /* Booking availability. leadDays: earliest booking is this many days from today (1 = tomorrow).
     blockedDates: days you can't take new bookings, as "YYYY-MM-DD". "Next opening" on the site skips them.
     calLink: your Cal.com booking link, the part after cal.com/ (e.g. "nestandrest/home-clean"). When set, customers
     pick a confirmed time on your calendar as the last step of booking. Leave "" to keep booking requests.
     After changing calLink, run `node tools/build.mjs`. Setup steps are in README.md.
     easyAppointments: your own Easy!Appointments booking calendar, as an alternative to Cal.com. Fill in only one of the two.
       url: the address of your calendar, starting with https://. Leave "" to keep it off.
       provider: your provider ID in Easy!Appointments, so every booking goes to you. Optional: leave "" to let the calendar choose.
       services: one entry per clean length, shortest first. upToHours is the longest clean that entry covers, in hours,
         and id is that service's number in Easy!Appointments, e.g. [{ upToHours: 3, id: 1 }, { upToHours: 5, id: 2 }].
     After changing easyAppointments, run `node tools/build.mjs`. */
  booking: {
    leadDays: 1,
    blockedDates: [],
    calLink: "",
    easyAppointments: { url: "", provider: "", services: [] },
    /* "How did you hear about us?" on the booking form (optional). The answer arrives with each request as "Found us via",
       and Google Analytics counts the answers (only the answer, never who gave it). Keep "ChatGPT or another AI assistant":
       it's how you'll see whether AI answers are sending you clients (docs/measurement.md). */
    foundVia: ["Google search", "Google Maps", "ChatGPT or another AI assistant", "Instagram or Facebook", "A friend or neighbour", "A flyer or door hanger", "Somewhere else"]
  },

  /* The server that runs your own tools (booking calendar, form delivery, chat, offers emails).
     The privacy policy says where it is, so fill both in before you switch any of those tools on.
     name: who runs it (e.g. "Hetzner"). location: where it is (e.g. "Toronto, Canada").
     Leave both "" while every tool is off. After changing it, run `node tools/build.mjs`. */
  server: {
    name: "",
    location: ""
  },

  /* The chat assistant: an AI (Claude) that answers visitors' questions from this file's prices, checklist, areas, FAQs
     and policies, and sends them to the booking form. It runs on the Cloudflare Worker in chatbot/ (setup: chatbot/README.md).
     endpoint: the Worker's address, starting with https://. Leave "" to keep the assistant off.
     Use the assistant or Chatwoot (chat, below), not both. After changing it, run `node tools/build.mjs`.
     After changing prices or policies, run the build and push: Cloudflare redeploys the Worker, so the assistant knows. */
  assistant: {
    endpoint: "",
    /* Up to 4 questions shown as buttons when the chat opens, so visitors don't face an empty box. Each one is sent as
       typed when tapped. Keep them short (40 characters or fewer reads best on phones; 60 at most) and answerable from this file. */
    suggestions: [
      "Deep clean price for a 2-bedroom condo?",
      "Do you clean in my area?",
      "What's in a regular clean?",
      "Do I need to be home?"
    ]
  },

  /* Live chat on your own Chatwoot. Fill in both to switch it on; leave both "" to keep it off.
     baseUrl: the address of your Chatwoot, starting with https://. websiteToken: the token Chatwoot gives for your website.
     After changing it, run `node tools/build.mjs`. */
  chat: {
    baseUrl: "",
    websiteToken: ""
  },

  /* Offers emails through your own listmonk. optIn: true adds an unticked "send me offers" box to the booking form.
     false keeps it off. Canada's anti-spam law (CASL) needs business.mailingAddress in every offers email, so fill that in first.
     The box reaches listmonk only through your n8n webhook: delivery.provider must be "webhook" and the workflow's listmonk step built,
     and server (above) must be filled in. With any other delivery, leave this off or add people in listmonk yourself.
     After changing it, run `node tools/build.mjs`. */
  newsletter: {
    optIn: false
  },

  /* Confirmation emails sent to the customer by FormSubmit when they give an email address.
     {name}, {ref}, {summary}, {items}, {reply}, {contact}, {notice}, {lateFee}, {terms}, {guarantee}, {calendar} and {calendarNote} are filled in automatically.
     {guarantee} is policies.guarantee, word for word, so the email promises exactly what the website does.
     Booking emails are the customer's written copy of the agreement, so keep the price, the change terms and the link to the policies.
     {contact} is how to reach us: your phone number while it's set in business.phone, otherwise your email address.
     The footer is added to every email: it says who we are and how to stop emails, as CASL requires. */
  emails: {
    booking: "Hi {name}, thank you for your booking request with Nest & Rest Cleaning (reference {ref}). Here's what you asked for: {summary}. Your estimate: {items}. Mann will confirm your day and arrival window {reply}. There's nothing to pay until after your clean (Interac e-Transfer, card or cash). {guarantee} Changes are free up to {notice} hours before your arrival window. Later changes, or if we can't get in at the agreed time, may cost {lateFee}. Full terms: {terms} Questions? {contact}. — Mann Patel, Nest & Rest Cleaning",
    bookingCal: "Hi {name}, thank you for booking with Nest & Rest Cleaning (reference {ref}). Your booking: {summary}. Your estimate: {items}. Your time is confirmed when you pick it on our calendar, and {calendarNote} Haven't picked a time yet? Pick one here: {calendar} There's nothing to pay until after your clean (Interac e-Transfer, card or cash). {guarantee} Changes are free up to {notice} hours before your booking. Later changes, or if we can't get in at the agreed time, may cost {lateFee}. Full terms: {terms} Questions? {contact}. — Mann Patel, Nest & Rest Cleaning",
    quote: "Hi {name}, thank you for your quote request with Nest & Rest Cleaning. Mann will reply {reply} with your free quote. Questions in the meantime? {contact}. — Mann Patel, Nest & Rest Cleaning",
    gift: "Hi {name}, thank you for your gift request with Nest & Rest Cleaning (reference {ref}). Mann will text you {reply} to confirm the details and send an Interac e-Transfer request. Your gift card is emailed as soon as it's paid. Questions? {contact}. — Mann Patel, Nest & Rest Cleaning",
    footer: "This email is from Nest & Rest Cleaning, owned and operated by {owner}{address}. {email} · {site}. To stop emails from us, email {email} with \"unsubscribe\" and we'll stop within 10 business days."
  },

  homeTypes: {
    condo: { label: "Condo or apartment", short: "Condo", factor: 1 },
    town: { label: "Townhouse", short: "Townhouse", factor: 1.1 },
    house: { label: "House", short: "House", factor: 1.2 }
  },

  /* Instant-price services. Price = base + per extra bedroom + per extra bathroom, × home type, rounded to $5.
     The base covers a 1-bedroom (or studio), 1-bathroom home. Keep bases at multiples of 5 so "from" prices match the price box.
     Set October 2026 against published Toronto, Scarborough and North York competitor prices (most quote before 13% HST):
     regular about 10-15% below the market median, deep about 5-10% below, move-in/out at the median. */
  services: {
    regular: {
      slug: "regular-home-cleaning",
      name: "Regular Home Cleaning",
      menuName: "Regular Cleaning",
      shortName: "Regular",
      short: "The weekly or biweekly reset that keeps a lived-in home effortless.",
      base: 145, perBed: 30, perBath: 25, hours: 2,
      recurring: true,
      intro: "A thorough, consistent clean of every room you live in: kitchen, bathrooms, bedrooms and living areas, done the same careful way every visit. Book every two weeks and you can stop thinking about it.",
      idealFor: ["Busy professionals and families", "Keeping a home guest-ready", "Anyone who would rather spend Saturday elsewhere"],
      checklistColumn: 1
    },
    deep: {
      slug: "deep-cleaning",
      name: "Deep Cleaning",
      menuName: "Deep Cleaning",
      shortName: "Deep",
      short: "A top-to-bottom reset for build-up, edges and everything in between.",
      base: 235, perBed: 50, perBath: 40, hours: 4,
      recurring: false,
      tag: "Recommended first visit",
      intro: "Everything in a regular clean, plus the detail work that builds up over months: baseboards, door frames, grout, fixtures, vents, and behind and under what can be moved. It is the visit we recommend before starting a regular plan.",
      idealFor: ["A first visit before regular cleaning", "Spring and holiday resets", "Homes that haven't had a professional clean in a while"],
      checklistColumn: 2
    },
    move: {
      slug: "move-in-move-out-cleaning",
      name: "Move-In / Move-Out Cleaning",
      menuName: "Move-In / Move-Out",
      shortName: "Move-out",
      short: "An empty-home clean for landlord walk-throughs, closings and fresh starts.",
      base: 250, perBed: 50, perBath: 40, hours: 5,
      recurring: false,
      tag: "Fridge and oven included",
      intro: "A complete clean of an empty home, inside every cabinet, drawer and closet, with the fridge and oven included. Built for landlord walk-throughs, new owners and the first night in a new place.",
      idealFor: ["Tenants handing back keys", "Buyers before move-in day", "Landlords and property managers between tenants"],
      checklistColumn: 3
    },
    detail: {
      slug: "kitchen-and-bath-detailing",
      name: "Kitchen & Bath Detailing",
      menuName: "Kitchen & Bath Detailing",
      short: "Just the hardest-working rooms, restored properly.",
      base: 165, perBed: 0, perBath: 60, hours: 2.5,
      recurring: false,
      intro: "A focused deep clean of the kitchen and bathrooms only: degreasing, descaling, grout and fixtures. Ideal between regular cleans, or before hosting.",
      idealFor: ["Between regular cleans", "Before hosting family or guests", "Kitchens and baths that need more than a wipe-down"],
      checklistColumn: 2,
      rooms: ["Kitchen", "Bathrooms"]
    }
  },

  /* Quote-only services (no instant price). Each gets its own page and request form. */
  quoteServices: {
    residence: {
      slug: "residence-care",
      name: "Residence Care",
      menuName: "Residence Care",
      short: "For larger homes and fine finishes: a walkthrough, a written care plan, the same cleaner each visit.",
      intro: "For homes over about 3,000 square feet, or homes with natural stone, marble, hardwood and glass that need the right product on the right surface. We start with a walkthrough, write a room-by-room care plan, and keep the same cleaner on your home whenever possible.",
      includes: [
        "In-person walkthrough before the first visit",
        "Written room-by-room care plan",
        "Surface-appropriate products for stone, marble, wood and glass",
        "The same cleaner each visit whenever possible",
        "Flexible scheduling around your household",
        "Discreet, house-shoes-only service"
      ],
      fields: [
        { id: "size", label: "Home size", type: "select", options: ["3,000 to 5,000 sq ft", "5,000 to 8,000 sq ft", "Over 8,000 sq ft", "Not sure"] },
        { id: "frequency", label: "How often", type: "select", options: ["Weekly", "Every 2 weeks", "Monthly", "One time to start"] },
        { id: "surfaces", label: "Special surfaces", type: "select", options: ["Natural stone or marble", "Hardwood throughout", "Lots of glass", "A mix of the above", "None in particular"] },
        { id: "walkthrough", label: "Best time for a walkthrough", type: "select", options: ["Weekday morning", "Weekday afternoon", "Weekday evening", "Weekend", "Flexible"] }
      ],
      replyPromise: "within one business day"
    },
    office: {
      slug: "office-cleaning",
      name: "Small Office Cleaning",
      menuName: "Office Cleaning",
      short: "Offices, clinics, studios and shops, cleaned around your opening hours.",
      intro: "Reliable cleaning for small offices, clinics, studios and shops, scheduled around your opening hours. Free quote, no contract needed to start.",
      includes: [
        "Desks, shelves and electronics dusted",
        "Washrooms cleaned top to bottom",
        "Kitchenette or break room cleaned",
        "High-touch points: handles, switches, phones",
        "Floors vacuumed and mopped",
        "Bins emptied and liners replaced"
      ],
      fields: [
        { id: "business", label: "Business name", type: "text", required: true, span: 2 },
        { id: "type", label: "Type of space", type: "select", options: ["Office", "Clinic or dental office", "Studio or gym", "Retail shop", "Other"] },
        { id: "size", label: "Approximate size", type: "select", options: ["Under 1,000 sq ft", "1,000 to 2,500 sq ft", "2,500 to 5,000 sq ft", "Over 5,000 sq ft"] },
        { id: "washrooms", label: "Washrooms", type: "select", options: ["1", "2", "3", "4 or more"] },
        { id: "frequency", label: "How often", type: "select", options: ["One time", "Weekly", "2 to 3 times a week", "Every weekday", "Every 2 weeks"] },
        { id: "when", label: "Best time to clean", type: "select", options: ["Before we open", "During business hours", "After we close", "Weekends"] }
      ],
      replyPromise: "within one business day"
    },
    /* Airbnb and short-term rental turnovers: its own page (/services/airbnb-cleaning/) and the host section on the home page.
       Anything still null stays off the site: until prices are set, turnovers are "quoted per unit" through the host form,
       and linens, restocking and photo reports aren't mentioned. Fill each one in here, then run `node tools/build.mjs`;
       the host page and the home page both update. Every turnover follows the regular-clean checklist further down. */
    airbnb: {
      host: true,
      slug: "airbnb-cleaning",
      name: "Airbnb Turnover Cleaning",
      menuName: "Airbnb Turnovers",
      short: "Same-day turnovers between guests, checkout to check-in, 7 days a week until 11pm.",
      intro: "Same-day turnovers between guests, done by me, the owner, every time. I plan around your checkout and check-in, 7 days a week, until 11pm.",
      // Price per turnover, by unit size. e.g. { size: "Studio or 1 bedroom", price: 95 }
      prices: [
        { size: "Studio or 1 bedroom", price: null },
        { size: "2 bedrooms", price: null },
        { size: "3 bedrooms", price: null }
      ],
      // A monthly package, e.g. { turnovers: 8, price: 640 }
      package: { turnovers: null, price: null },
      // Your first-turnover offer, as it should read, e.g. "20% off your first turnover"
      firstOffer: null,
      // How linens work, as it should read, e.g. "I strip the beds and make them with your spare set."
      linens: null,
      // Whether you send photos after each turnover, as it should read, e.g. "A photo of every room, sent by text."
      photoReport: null,
      // Whether you restock supplies, as it should read, e.g. "I restock toilet paper, soap and coffee from your supply."
      restock: null,
      fields: [
        { id: "units", label: "Number of units", type: "select", options: ["1", "2", "3 to 5", "6 or more"] },
        { id: "bedrooms", label: "Bedrooms (your largest unit)", type: "select", options: ["Studio", "1", "2", "3", "4 or more"] },
        // step: 2 puts a field on the form's second step ("Turnovers and linens"), after contact and property details.
        { id: "turnovers", label: "Turnovers a month, about", type: "select", options: ["1 to 4", "5 to 8", "9 to 15", "16 or more", "Not sure yet"], step: 2 },
        { id: "times", label: "Usual checkout and check-in", type: "select", options: ["11am out, 4pm in", "10am out, 3pm in", "12pm out, 4pm in", "It varies"], step: 2 },
        { id: "linens", label: "Linens", type: "select", options: ["I keep spare sets in the unit", "I'd like them washed for me", "Not sure yet"], step: 2 },
        { id: "calendar", label: "Listing or calendar link", type: "text", span: 2, step: 2 }
      ],
      replyPromise: "within 2 hours during business hours"
    }
  },

  /* Extras. "task" links an extra to its row in the checklist below, and that row decides, for each service,
     whether the extra is included ("yes"), a paid extra ("add") or not offered (""). The booking form, the price
     box, the service pages and the pricing page all follow it, so an included task can never be charged twice.
     "limit" says exactly what the price covers. It's shown wherever the extra is offered: keep each one true.
     "priceBox" is for a charge that depends on the home rather than a choice (heavy pet hair): the price box asks it as a
     question with this wording, so the instant price is the price that household pays. Canada's rules on advertised
     prices (Bill C-59) count a price that can't be paid because of a charge added later as misleading. */
  addons: [
    { id: "oven", name: "Inside oven", price: 40, hours: 0.5, task: "Inside fridge and oven", limit: "One oven, inside and racks." },
    { id: "fridge", name: "Inside fridge", price: 40, hours: 0.5, task: "Inside fridge and oven", limit: "One fridge. Please empty it before we arrive." },
    { id: "cabinets", name: "Inside kitchen cabinets", price: 45, hours: 0.75, task: "Inside cabinets and drawers", limit: "Kitchen cabinets and drawers. Please empty them first." },
    { id: "windows", name: "Interior windows", price: 50, hours: 0.75, task: "Interior windows", limit: "Inside glass, frames and sills, up to 10 windows. More by quote." },
    { id: "walls", name: "Wall spot cleaning", price: 25, hours: 0.5, task: "Walls spot-cleaned", limit: "Marks and scuffs on reachable walls. Not a full wall wash." },
    { id: "laundry", name: "Laundry, wash and fold", price: 25, hours: 0.5, task: "Laundry, wash and fold", limit: "One load in your machines, washed, dried and folded during the visit." },
    { id: "balcony", name: "Balcony or patio", price: 30, hours: 0.5, task: "Balcony or patio", limit: "One balcony or patio, swept and wiped down." },
    { id: "pets", name: "Heavy pet hair", price: 20, hours: 0.5, limit: "Extra time for heavy shedding across the home.", priceBox: "Pets that shed a lot" }
  ],

  /* "Anything unusual about your home?" on the booking form. All optional, so a simple booking skips them.
     quote: the home is priced by quote instead: the customer goes to that quote form with their choices carried over.
     Otherwise the estimate stays, and Mann confirms any change to the price before the clean. */
  homeChecks: [
    { id: "large", label: "Over about 3,000 sq ft", quote: "residence" },
    { id: "halfbath", label: "Half bathrooms (powder rooms)", note: "Count full bathrooms only above. Mann confirms any change to your price for half baths before the clean." },
    { id: "basement", label: "A finished basement", note: "Mann confirms the time and price for a basement before the clean." },
    { id: "kitchen2", label: "A second kitchen", note: "Mann confirms the time and price for a second kitchen before the clean." },
    { id: "buildup", label: "Heavy build-up, or no professional clean in a long while", note: "A deep clean is usually the right first visit. Mann confirms the time needed before the clean." }
  ],

  frequencies: {
    once: { label: "One time", discount: 0 },
    biweekly: { label: "Every 2 weeks", discount: 15, recommended: true },
    weekly: { label: "Weekly", discount: 20 },
    monthly: { label: "Every 4 weeks", discount: 10 }
  },

  /* Preferred arrival windows. start and end are the earliest and latest arrival, in 24-hour time.
     A window is offered only if a clean of that length, arriving at the end of the window, finishes by closing time. */
  timeSlots: [
    { id: "morning", label: "Morning", time: "9am to 12pm", start: 9, end: 12 },
    { id: "midday", label: "Midday", time: "12 to 3pm", start: 12, end: 15 },
    { id: "afternoon", label: "Afternoon", time: "3 to 6pm", start: 15, end: 18 },
    { id: "evening", label: "Evening", time: "6 to 8pm", start: 18, end: 20 },
    { id: "any", label: "Any time", time: "Earliest suitable", any: true }
  ],
  opens: "09:00", closes: "23:00",
  openDays: [0, 1, 2, 3, 4, 5, 6],   // 0 = Sunday
  daysAhead: 21,

  /* Where we clean, by postal area: the first 3 characters of a postal code (the FSA). 41 areas, confirmed by Mann
     on 30 Oct 2026. In an area, the postal check offers "Request a clean"; anywhere else, a friendly note and a waitlist email.
     The area pages list these, so the page and the check always agree. */
  serviceArea: {
    label: "Scarborough & North York",
    districts: [
      { name: "Scarborough", prefixes: ["M1B", "M1C", "M1E", "M1G", "M1H", "M1J", "M1K", "M1L", "M1M", "M1N", "M1P", "M1R", "M1S", "M1T", "M1V", "M1W", "M1X"] },
      { name: "North York", prefixes: ["M2H", "M2J", "M2K", "M2L", "M2M", "M2N", "M2P", "M2R", "M3A", "M3B", "M3C", "M3H", "M3J", "M3K", "M3L", "M3M", "M3N", "M4A", "M5M", "M6A", "M6B", "M6L", "M9L", "M9M"] }
    ]
  },

  /* Area pages, one per entry. "wiki" tells Google exactly which place we mean. */
  areas: [
    { slug: "scarborough", name: "Scarborough", wiki: "https://en.wikipedia.org/wiki/Scarborough,_Toronto",
      neighbourhoods: ["Agincourt", "Malvern", "Wexford", "Highland Creek", "Guildwood", "Scarborough Village", "Birch Cliff", "Cliffside", "L'Amoreaux", "Morningside", "Woburn", "Bendale", "Clairlea", "Milliken", "Rouge"],
      intro: "Scarborough is home. We're based here, so Scarborough households get our widest choice of days and arrival windows." },
    { slug: "north-york", name: "North York", wiki: "https://en.wikipedia.org/wiki/North_York",
      neighbourhoods: ["Willowdale", "Don Mills", "York Mills", "Bayview Village", "Newtonbrook", "Bathurst Manor", "Downsview", "Parkwoods", "Flemingdon Park", "Hillcrest Village", "Lawrence Manor", "Bedford Park", "Victoria Village"],
      intro: "From Willowdale condos to family homes in Don Mills and York Mills, we clean across North York, seven days a week." }
  ],

  /* Neighbourhood pages, one per entry, at /areas/<district>/<slug>/. Keep every fact true and local.
     fsas must be postal codes listed in serviceArea above.
     condo: true adds a "Booking a condo clean" section (concierge, parking, service elevator) to that page.
     typical: the kind of home most common there ("condo", "town" or "house"), from what "homes" says. The page's price box
     starts on it, and its prices for a typical home are listed. Leave it out where there's no clear answer (a condo is assumed).
     Reviews whose "area" is the neighbourhood's name appear on its page, and on its district's page. */
  neighbourhoods: [
    { slug: "agincourt", name: "Agincourt", district: "scarborough", fsas: ["M1S", "M1T", "M1V"],
      intro: "Agincourt runs along Sheppard Avenue East around Kennedy Road, with Agincourt GO and Agincourt Mall at its heart. We clean its condos, townhouses and family homes, from newer buildings near the GO line to the bungalows on its quieter streets.",
      homes: "Condos and townhouses near Sheppard, and detached bungalows and back-splits on the side streets.",
      near: ["malvern", "wexford"] },
    { slug: "malvern", name: "Malvern", district: "scarborough", fsas: ["M1B"],
      intro: "Malvern, in Scarborough's northeast, is home to Malvern Town Centre and sits beside Rouge National Urban Park. Many of its homes are townhouses and semi-detached houses, which is exactly what our townhouse price is built for.",
      homes: "Townhouses, semis and detached family homes, plus low-rise and high-rise apartments.",
      near: ["agincourt", "highland-creek"], typical: "town" },
    { slug: "guildwood", name: "Guildwood", district: "scarborough", fsas: ["M1E"],
      intro: "Guildwood is a quiet, leafy corner of Scarborough by the lake, known for Guild Park and Gardens and Guildwood GO. For its larger detached homes, a deep clean first and then a regular plan is a good way to start.",
      homes: "Mostly detached houses on large lots, with some townhouses and apartments near Kingston Road.",
      near: ["highland-creek", "birch-cliff"], typical: "house" },
    { slug: "birch-cliff", name: "Birch Cliff", district: "scarborough", fsas: ["M1N"],
      intro: "Birch Cliff sits along Kingston Road at Scarborough's southwest edge, above the Scarborough Bluffs. From older family homes to newer townhouses near Kingston Road, we clean it the same careful way.",
      homes: "Older detached homes and bungalows, newer townhouses and low-rise condos along Kingston Road.",
      near: ["guildwood", "wexford"], typical: "house" },
    { slug: "highland-creek", name: "Highland Creek", district: "scarborough", fsas: ["M1C"],
      intro: "Highland Creek is home to the University of Toronto Scarborough and to plenty of family homes around Military Trail and Old Kingston Road. We clean family homes on a regular plan, and empty units between tenants near campus.",
      homes: "Detached family homes, townhouses, and rentals close to campus.",
      near: ["guildwood", "malvern"], typical: "house" },
    { slug: "wexford", name: "Wexford", district: "scarborough", fsas: ["M1R", "M1P"],
      intro: "Wexford, around Lawrence Avenue East and Warden Avenue, is a neighbourhood of bungalows, semis and apartment towers. We clean its homes seven days a week, evenings included.",
      homes: "Bungalows and semis on residential streets, and apartment towers along the main roads.",
      near: ["agincourt", "birch-cliff"], typical: "house" },
    { slug: "willowdale", name: "Willowdale", district: "north-york", fsas: ["M2M", "M2N", "M2R"],
      intro: "Willowdale stretches along Yonge Street north of the 401, with North York Centre and Mel Lastman Square at its core. It's one of Toronto's busiest condo areas, and condos are where our prices start.",
      homes: "High-rise condos along Yonge Street, and detached homes on the streets east and west of it.",
      near: ["bayview-village", "bathurst-manor"], typical: "condo", condo: true },
    { slug: "don-mills", name: "Don Mills", district: "north-york", fsas: ["M3B", "M3C"],
      intro: "Don Mills, around Don Mills Road and Lawrence Avenue East, was one of Canada's first planned communities and is home to the Shops at Don Mills. We clean its mid-century homes, townhouses and condos alike.",
      homes: "Mid-century detached homes, townhouses, and condos near the Shops at Don Mills.",
      near: ["york-mills", "bayview-village"], typical: "house" },
    { slug: "york-mills", name: "York Mills", district: "north-york", fsas: ["M2L", "M2P"],
      intro: "York Mills, around Yonge Street and York Mills Road, includes Hogg's Hollow and some of North York's largest homes. For homes over about 3,000 square feet, our Residence Care service starts with a walkthrough and a written care plan.",
      homes: "Large detached homes, plus condos and townhouses near Yonge Street.",
      near: ["don-mills", "bayview-village"], typical: "house" },
    { slug: "bayview-village", name: "Bayview Village", district: "north-york", fsas: ["M2K"],
      intro: "Bayview Village, around Bayview Avenue and Sheppard Avenue East, mixes condos near Bayview Village Shopping Centre and the subway with quiet streets of detached homes.",
      homes: "Condos near Bayview and Sheppard, and detached homes on the surrounding streets.",
      near: ["willowdale", "don-mills"], typical: "condo", condo: true },
    { slug: "bathurst-manor", name: "Bathurst Manor", district: "north-york", fsas: ["M3H"],
      intro: "Bathurst Manor, around Bathurst Street and Sheppard Avenue West, sits beside Earl Bales Park. Its family homes and apartments are a short drive from us, any day of the week.",
      homes: "Detached and semi-detached family homes, and apartment buildings along Bathurst Street.",
      near: ["willowdale", "lawrence-manor"], typical: "house" },
    { slug: "lawrence-manor", name: "Lawrence Manor", district: "north-york", fsas: ["M6A", "M5M"],
      intro: "Lawrence Manor, around Lawrence Avenue West between Bathurst Street and Allen Road, is a neighbourhood of family homes with condos along its main roads. We clean them all, evenings and weekends included.",
      homes: "Detached and semi-detached homes, with newer condos along Lawrence and Bathurst.",
      near: ["bathurst-manor", "york-mills"], typical: "house" }
  ],

  /* Room-by-room checklist: [task, regular, deep, move] with "yes" (included), "add" (a paid extra) or "" (not offered).
     This is the one scope rule for the whole site: rows linked to an extra (see "task" in addons) also decide
     whether the booking form charges for that extra. Kitchen & Bath Detailing follows the deep column. */
  checklist: [
    { room: "Kitchen", tasks: [
      ["Counters and backsplash wiped", "yes", "yes", "yes"],
      ["Sink and taps cleaned and shined", "yes", "yes", "yes"],
      ["Stovetop degreased", "yes", "yes", "yes"],
      ["Appliance fronts and handles", "yes", "yes", "yes"],
      ["Microwave inside and out", "", "yes", "yes"],
      ["Cabinet fronts wiped", "", "yes", "yes"],
      ["Inside cabinets and drawers", "add", "add", "yes"],
      ["Inside fridge and oven", "add", "add", "yes"],
      ["Floors vacuumed and mopped", "yes", "yes", "yes"]
    ] },
    { room: "Bathrooms", tasks: [
      ["Toilet cleaned inside and out", "yes", "yes", "yes"],
      ["Tub, shower and glass", "yes", "yes", "yes"],
      ["Sink, counter and taps", "yes", "yes", "yes"],
      ["Mirrors polished", "yes", "yes", "yes"],
      ["Build-up removed from tile and grout", "", "yes", "yes"],
      ["Fixtures descaled", "", "yes", "yes"],
      ["Inside vanity and drawers", "", "", "yes"],
      ["Floors washed", "yes", "yes", "yes"]
    ] },
    { room: "Bedrooms & living", tasks: [
      ["Reachable surfaces and décor dusted", "yes", "yes", "yes"],
      ["Beds made", "yes", "yes", ""],
      ["Mirrors and glass", "yes", "yes", "yes"],
      ["Floors vacuumed and mopped", "yes", "yes", "yes"],
      ["Baseboards and door frames", "", "yes", "yes"],
      ["Switches and door handles", "", "yes", "yes"],
      ["Under and behind movable furniture", "", "yes", "yes"],
      ["Window sills and vents", "", "yes", "yes"],
      ["Inside closets", "", "", "yes"]
    ] },
    { room: "Whole home", tasks: [
      ["Bins emptied", "yes", "yes", "yes"],
      ["Entryway and stairs", "yes", "yes", "yes"],
      ["Walls spot-cleaned", "add", "add", "yes"],
      ["Interior windows", "add", "add", "add"],
      ["Laundry, wash and fold", "add", "add", ""],
      ["Balcony or patio", "add", "add", "add"]
    ] }
  ],

  /* FAQs. "on" lists where each appears: home, regular, deep, move, detail, residence, office, area, pricing, help.
     "{guarantee}" in an answer is replaced by policies.guarantee, word for word.
     requestsOnly: true hides a question once booking.calLink is set (it describes booking requests, not the live calendar). */
  faqs: [
    { q: "Who will clean my unit?", a: "Me. I'm Mann Patel, the owner, and I do every turnover myself, so your unit is cleaned the same careful way each time.", on: ["airbnb"] },
    { q: "How do you get in if I'm not there?", a: "With your lockbox, door code or smart lock. I ask for the code by text once a turnover is confirmed. I never copy keys or write codes on them, and I delete codes within 7 days of your last scheduled clean.", on: ["airbnb"] },
    { q: "Can you do same-day turnovers?", a: "Yes. I clean 7 days a week from 9am to 11pm. Tell me your usual checkout and check-in times, and I'll confirm I can fit each turnover in between before you rely on it.", on: ["airbnb"] },
    { q: "How does payment work for my listings?", a: "You pay after each turnover by Interac e-Transfer, credit or debit card, or cash. There's no deposit, and each property gets its own receipt.", on: ["airbnb"] },
    { q: "How is my price calculated?", a: "Your price is based on the service, the number of bedrooms and bathrooms, the type of home and any extras you add. You see it before you book. If your home needs much more or less time than expected, we tell you before we start, never after.", on: ["condo", "home", "regular", "deep", "move", "detail", "area", "pricing"] },
    { q: "Do I pay when I book?", a: "No. There's no deposit. You pay after the clean by Interac e-Transfer, credit or debit card, or cash.", on: ["condo", "home", "regular", "deep", "move", "detail", "area", "pricing"] },
    { q: "What if something is missed?", a: "{guarantee}", on: ["condo", "home", "regular", "deep", "move", "detail", "residence", "area", "help", "airbnb"] },
    { q: "Do you bring supplies and equipment?", a: "Yes. We bring cloths, mops, a vacuum and our products. If you'd like us to use your own products, or need fragrance-free, choose it under Products when you book.", on: ["home", "regular", "deep", "detail", "office"] },
    { q: "Do I need to be home?", a: "No. You can leave access with a concierge, lockbox or key code. Choose how we get in when you book and we'll confirm the details by text.", on: ["condo", "home", "regular", "deep", "area"] },
    { q: "Can I reschedule or cancel?", a: "Yes. Send a change request from the Help page, or email Mann, at least 24 hours before your arrival window and there's no charge.", on: ["condo", "home", "regular", "deep", "move", "detail", "office", "area", "help", "airbnb"] },
    { q: "Is my clean booked as soon as I send the form?", a: "Not yet. Sending the form is a request. Mann replies within 2 hours during business hours to agree your day, arrival window and final price. Your time is held once Mann confirms it with you.", on: ["home", "help"], requestsOnly: true },
    { q: "How do I change or cancel a booking?", a: "Use the change request form at the top of this page with your reference (it starts with NR-), or email Mann, or reply to your confirmation message. Your booking stays as it is until Mann confirms the change. Changes are free up to 24 hours before your arrival window.", on: ["help"] },
    { q: "How do I book again?", a: "Use the booking form any time. On the same device, it remembers your home and the extras you chose last time, so you only check them and pick a day.", on: ["help"] },
    { q: "Are pets OK?", a: "Absolutely. Tell us about them when you book. For heavy shedding, add the pet hair extra so we schedule enough time.", on: ["home", "regular", "deep"] },
    { q: "Why do you wear house shoes?", a: "Street shoes carry grit and salt, especially in a Toronto winter. We change into indoor-only shoes at your door, so your floors only meet clean soles.", on: ["home", "residence"] },
    { q: "Should I book a deep clean first?", a: "If your home hasn't had a professional clean in the last few months, yes. A deep clean resets the build-up so every regular visit after it stays quick and consistent.", on: ["regular", "deep", "pricing"] },
    { q: "Are supplies included in the price?", a: "Yes. Every price includes our products and equipment: cloths, mops, a vacuum and cleaning products. There's nothing extra to buy.", on: ["pricing"] },
    { q: "Why do townhouses and houses cost more?", a: "A townhouse or house usually has stairs, more floor area and more entrances than a condo with the same number of bedrooms, so it takes longer to clean. The price box adjusts for this automatically.", on: ["pricing"] },
    { q: "Do regular plans cost less?", a: "Yes. Visits every week, every 2 weeks or every 4 weeks cost less than a one-time clean, and you can pause or change your plan with 24 hours' notice.", on: ["pricing", "regular"] },
    { q: "Is the oven and fridge included in a move-out clean?", a: "Yes. Inside the fridge, oven, cabinets, drawers and closets, and spot-cleaning the walls, are all included in a move-in or move-out clean. Laundry isn't part of it, because the home is empty.", on: ["move"] },
    { q: "Does the home need to be empty?", a: "For a move-in or move-out clean, it's best if furniture and boxes are out so we can reach every surface. If some items remain, mention it in your notes.", on: ["move"] },
    { q: "How long does a residence walkthrough take?", a: "Usually 20 to 30 minutes. We walk each room with you, note surfaces and priorities, and send a written care plan and quote afterwards.", on: ["residence"] },
    { q: "Can you clean outside business hours?", a: "Tell us what suits your business in the quote form. We'll confirm the times we can offer in your quote.", on: ["office"] },
    { q: "Do I need a contract?", a: "No. You can start with a single visit, then choose a schedule if it suits you.", on: ["office"] },
    { q: "Do you clean apartments as well as condos?", a: "Yes. Apartments and condos are cleaned the same way, at the same prices. A studio is priced as 1 bedroom.", on: ["condo"] },
    { q: "My building has a concierge. What do I need to do?", a: "Choose concierge under Getting in when you book. If your building registers visitors, tick that box and we'll give you the cleaner's name to pass on. If the service elevator has to be booked, add the times your building allows in your notes.", on: ["condo"] },
    { q: "Which areas do you serve?", a: "Scarborough and North York. Enter your postal code on the site to check. If you're just outside these areas, get in touch and we'll tell you honestly whether we can help.", on: ["area", "residence", "office", "realtors", "airbnb"] },
    { q: "How do I get in touch?", a: "Email nestnrestcleaning@gmail.com, or send your details through the booking form. Mann replies within 2 hours during business hours (every day, 9am to 11pm).", on: ["area"] },
    { q: "Do gift cards expire?", a: "No. Nest & Rest gift cards never expire, and they can be used toward any service. Any balance left after a clean stays on the card.", on: ["gift"] },
    { q: "How do I pay for a gift card?", a: "Send the form and we'll text you to confirm the details and send an Interac e-Transfer request. Your gift card is emailed as soon as it's paid.", on: ["gift"] },
    { q: "How does the person I'm gifting book?", a: "They book online like anyone else and mention the code on their gift card. We take the gift value off their price after the clean.", on: ["gift"] },
    { q: "Can the gift be for someone outside Scarborough or North York?", a: "The clean has to be in Scarborough or North York. If you're not sure, enter their postal code on the gift page to check.", on: ["gift"] },
    { q: "Can you clean before listing photos or a showing?", a: "Yes. Tell us the date of your photos or first showing and we'll aim to clean the day before. Evenings and weekends are available.", on: ["realtors"] },
    { q: "Does someone need to be there?", a: "No. A lockbox or the concierge works well. We ask for the code by text once the clean is confirmed, and delete it within 7 days of the last scheduled clean.", on: ["realtors"] },
    { q: "How does payment work for multiple properties?", a: "You pay after each clean by Interac e-Transfer, credit or debit card. Each property gets its own receipt, so it's easy to bill back to an owner or seller.", on: ["realtors"] }
  ],

  /* Service policies shown on the Service Policies page. Confirm these before launch. */
  policies: {
    effectiveDate: "October 25, 2026",
    cancelNoticeHours: 24,
    lateCancelFee: "up to 50% of the estimated price",
    recleanWindowHours: 24,
    /* The re-clean guarantee, word for word. The service pages, the home page, policies, help, the booking review, the confirmation
       emails and the FAQ all use this one sentence, so the promise can never read differently in two places.
       {hours} is recleanWindowHours. Keep it one sentence and keep {hours} in it: the build stops if it's missing. */
    guarantee: "Report anything missed within {hours} hours of your clean and I'll come back and re-clean those areas, free.",
    damageReportHours: 48,
    accessCodeDeleteDays: 7
  },

  /* Real jobs, shown on the area pages (and the home page) once you add them. Only with the client's permission,
     and never anything that identifies the home: no street, building name or unit. One per entry:
     { area: "north-york", neighbourhood: "Willowdale", month: "November 2026", service: "Deep Cleaning",
       home: "2-bed condo", hours: 4.5, text: "What was done, and anything that made it easier or harder." } */
  jobs: [],

  /* Real reviews only. Add them as they come in:
     { name: "Priya S.", area: "Agincourt", rating: 5, service: "Deep Cleaning", text: "..." } */
  reviews: [],

  /* The vision page (/vision/), written in Mann's voice. Edit freely, then run `node tools/build.mjs`.
     Keep every "always" and "never" true: each one is a public promise. */
  vision: {
    headline: "Home is for rest.",
    intro: "Nest & Rest exists to give families in Scarborough and North York their time back, and to set a new standard for the care that comes into your home. Here is what we believe, what we promise, and where we're going.",
    letter: [
      "For most families, a clean home is something you earn on the weekend. Saturday goes to the bathrooms and the floors, and rest waits until the list is done. Often, it never is.",
      "I started Nest & Rest because I think that trade is backwards. Your home should give you rest, not take it away. Every hour spent scrubbing is an hour not spent with your kids, your parents, your friends or yourself.",
      "So I take the list off your hands. I do it the same careful way every visit, so you never have to check, and I hold Nest & Rest to the promises on this page. I would rather grow slowly and keep them than grow quickly and break them.",
      "Today, I clean every home myself. As we grow, every family will still get their time back and a fresh, healthy home, with the same care and value in every visit."
    ],
    beliefs: [
      { title: "Rest is the real product.", text: "Cleaning is how we deliver it. We measure ourselves by the hours a family gets back, not the rooms we finish." },
      { title: "Trust is earned at the door.", text: "Who walks into your home matters as much as what they do there. So every visit begins and ends the same way, and we publish exactly how." },
      { title: "Care is a craft.", text: "Cleaning well is skilled work. The people who do it deserve proper training, the right tools, and to be introduced by name." },
      { title: "Small promises, kept, become a reputation.", text: "Your price before you book. Payment after it's done. Every rating published. Kept every visit, these are worth more than any advertisement." }
    ],
    always: [
      "Your price before you book, confirmed before we start",
      "Nothing to pay until the clean is done",
      "You'll know who is coming, by name",
      "A free re-clean if anything isn't right",
      "Every rating published, not only the good ones"
    ],
    never: [
      "A deposit to hold your booking",
      "A price change after we start",
      "Street shoes on your floors",
      "Keys copied, or codes written on them",
      "A paid, filtered or hidden review"
    ],
    chapters: [
      { when: "Now", title: "Our founding households", text: "I clean every home myself, for the first families in Scarborough and North York to trust Nest & Rest. Their feedback shapes everything: the checklist, the timing, the standard itself." },
      { when: "Next", title: "A team that carries the standard", text: "When I hire, every person will be trained in the standard by me, and you'll see the same familiar face in your home whenever possible." },
      { when: "Then", title: "Toronto's standard for home care", text: "The name families across Toronto trust with their keys. We'll grow one neighbourhood at a time, and only as fast as we can keep every promise on this page." }
    ],
    join: "Right now, I clean every home myself. When Nest & Rest grows, the first people I hire will be people who take pride in careful work. If that's you, introduce yourself now and I'll be in touch when the time comes."
  },

  /* The one number we measure ourselves by. Shown on /vision/ once it's above 0.
     hoursGivenBack: total hours on site across completed cleans. households: homes cleaned so far. */
  impact: {
    hoursGivenBack: 0,
    households: 0
  }
};
