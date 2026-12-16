/* Nest & Rest Cleaning: site behaviour. Reads all business data from window.NR_CONFIG (js/config.js). */
(function () {
  "use strict";

  var C = window.NR_CONFIG;
  var B = C.business;
  var PREVIEW = !!C.preview;
  // Home choices (service, size, extras) are kept on this device for a return visit.
  // Personal details (name, contact, address, notes) are kept only for this browser tab.
  var QUOTE_KEY = "nr-quote-v1", DETAILS_KEY = "nr-details-v1", OLD_DRAFT_KEY = "nr-booking-v2", DRAFT_DAYS = 14;
  // Home details handed from the booking form to a quote form: kept in this tab for 30 minutes, never in a page address.
  var HANDOFF_KEY = "nr-quote-handoff", HANDOFF_MS = 30 * 60 * 1000;
  var QUOTE_FIELDS = ["service", "homeType", "beds", "baths", "addons", "checks", "freq"];
  var host = document.querySelector("[data-page]");
  var PAGE = host ? host.getAttribute("data-page") : "";
  var ROOT = host ? host.getAttribute("data-root") || "" : "";

  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var money = function (n) { return "$" + Math.round(n).toLocaleString("en-CA"); };
  // Amounts that can carry HST show cents only when there are some.
  var moneyC = function (n) {
    var c = Math.round(n * 100);
    return c % 100 ? "$" + (c / 100).toLocaleString("en-CA", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : money(c / 100);
  };
  var roundTo = function (n, s) { return Math.round(n / s) * s; };
  // One rounding rule everywhere: a discounted price is rounded to the nearest dollar,
  // and the discount line is the difference, so the lines always add up to the total.
  function afterDiscount(amount, pct) { return Math.round(amount * (100 - pct) / 100); }
  function taxOf(n) { return Math.round(n * (C.taxRate || 0) * 100) / 100; }
  var TAX_TEXT = C.taxRate ? "Prices are before " + Math.round(C.taxRate * 100) + "% HST" : "No HST charged";
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  // session: true keeps the value for this browser tab only.
  function store(key, val, session) {
    try {
      var s = session ? sessionStorage : localStorage;
      if (val === undefined) return JSON.parse(s.getItem(key) || "null");
      if (val === null) s.removeItem(key); else s.setItem(key, JSON.stringify(val));
    } catch (e) { return null; }
  }
  // The saved home choices, if any. Expired ones are deleted, not just ignored.
  function quoteDraft() {
    var d = store(QUOTE_KEY), old = store(OLD_DRAFT_KEY);
    if (old) {
      // Earlier versions kept personal details on the device. Keep only the home choices, then delete the rest.
      if (!d && old.state && old.at) {
        var keep = {};
        QUOTE_FIELDS.forEach(function (k) { if (old.state[k] != null) keep[k] = old.state[k]; });
        d = { state: keep, at: old.at };
        store(QUOTE_KEY, d);
      }
      store(OLD_DRAFT_KEY, null);
    }
    if (d && !(d.at && Date.now() - d.at < DRAFT_DAYS * 86400000)) { store(QUOTE_KEY, null); d = null; }
    return d && d.state ? d.state : null;
  }
  function saveQuoteDraft(st) {
    var keep = {};
    QUOTE_FIELDS.forEach(function (k) { if (st[k] != null) keep[k] = st[k]; });
    store(QUOTE_KEY, { state: Object.assign(quoteDraft() || {}, keep), at: Date.now() });
  }
  function clearDrafts() {
    store(QUOTE_KEY, null);
    store(OLD_DRAFT_KEY, null);
    store(DETAILS_KEY, null, true);
  }

  /* ---------- Scope: one rule for every extra ---------- */
  function addonById(id) { return C.addons.filter(function (a) { return a.id === id; })[0]; }
  // The checklist row an extra is linked to decides, per service: "included", "extra" (paid) or "none" (not offered).
  function addonStatus(key, id) {
    var a = addonById(id), s = C.services[key], row = null;
    if (!a || !s || !a.task || !s.checklistColumn) return "extra";
    C.checklist.some(function (r) { return r.tasks.some(function (t) { if (t[0] === a.task) { row = t; return true; } return false; }); });
    var v = row ? row[s.checklistColumn] : "add";
    return v === "yes" ? "included" : v === "add" ? "extra" : "none";
  }
  function toast(msg) {
    var t = $("[data-toast]");
    if (!t) return;
    t.textContent = msg;
    t.hidden = false;
    clearTimeout(toast.t);
    toast.t = setTimeout(function () { t.hidden = true; }, 3000);
  }
  // A price that changed glows once (css/site.css; nothing happens under reduced motion).
  function pulse(el) {
    if (!el) return;
    el.classList.remove("is-updated");
    void el.offsetWidth;
    el.classList.add("is-updated");
  }
  // Script-set headings get the same .stop as built ones (tools/build.mjs), so the full stop doesn't drift.
  function setHeading(el, text) {
    if (!el) return;
    var m = /^(.*[^\s.])\.$/.exec(text);
    if (m) el.innerHTML = esc(m[1]) + '<span class="stop">.</span>'; else el.textContent = text;
  }
  function waHref(msg) { return B.whatsapp ? "https://wa.me/" + B.whatsapp + "?text=" + encodeURIComponent(msg) : ""; }
  // How to reach us: by phone while business.phone is set, otherwise by email (the number can be kept private).
  var REACH = B.phone ? "call or text " + B.phoneDisplay : "email " + B.email;
  function fillTpl(t, vals) { return String(t || "").replace(/\{(\w+)\}/g, function (m, k) { return vals[k] != null ? vals[k] : m; }); }
  // The re-clean guarantee, word for word from config.policies.guarantee (the same sentence tools/build.mjs puts on every page).
  function guaranteeText() { return fillTpl(C.policies.guarantee, { hours: C.policies.recleanWindowHours }); }
  // Every confirmation email ends with who we are and how to stop emails (CASL), from config.emails.footer.
  function autoReply(tpl, vals) {
    var E = C.emails || {};
    vals.contact = B.phone ? (B.whatsapp ? "Call, text or WhatsApp " : "Call or text ") + B.phoneDisplay : "Email " + B.email;
    var foot = fillTpl(E.footer, { owner: B.owner, address: B.mailingAddress ? ", " + B.mailingAddress : "", phone: B.phoneDisplay, email: B.email, site: C.siteUrl.replace(/^https?:\/\//, "") });
    return fillTpl(tpl, vals) + (E.footer ? "\n\n" + foot : "");
  }
  function isoDay(d) { return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); }
  // Today's date in Toronto, whatever time zone the visitor's device is in (noon, so a clock change never shifts the day).
  function torontoToday() {
    var now = new Date();
    try {
      var p = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Toronto", year: "numeric", month: "numeric", day: "numeric" }).formatToParts(now);
      var g = function (t) { return +p.filter(function (x) { return x.type === t; })[0].value; };
      return new Date(g("year"), g("month") - 1, g("day"), 12);
    } catch (e) { return new Date(now.getFullYear(), now.getMonth(), now.getDate(), 12); }
  }
  // Days a clean can be requested for: from booking.leadDays out, on open days, skipping booking.blockedDates.
  // These are days to ask for, not confirmed openings: Mann confirms every request.
  function openDates(n) {
    var bk = C.booking || {}, blocked = bk.blockedDates || [], out = [], today = torontoToday();
    for (var i = Math.max(0, bk.leadDays == null ? 1 : bk.leadDays); i <= C.daysAhead + 14 && out.length < n; i++) {
      var x = new Date(today.getFullYear(), today.getMonth(), today.getDate() + i, 12);
      if (C.openDays.indexOf(x.getDay()) > -1 && blocked.indexOf(isoDay(x)) === -1) out.push(x);
    }
    return out;
  }
  function nextOpenText() {
    var d = openDates(1)[0];
    if (!d) return B.phone ? "call or text us" : "email us";
    var t = torontoToday();
    var days = Math.round((new Date(d.getFullYear(), d.getMonth(), d.getDate()) - new Date(t.getFullYear(), t.getMonth(), t.getDate())) / 86400000);
    var label = new Intl.DateTimeFormat("en-CA", { weekday: "short", month: "short", day: "numeric" }).format(d);
    return days === 0 ? "today, " + label : days === 1 ? "tomorrow, " + label : label;
  }
  function link(p) {
    var href = ROOT + p;
    if (PREVIEW && (p === "" || /\/$/.test(p))) href += "index.html";
    return href;
  }

  /* ---------- Analytics (only when IDs are set) ---------- */
  var A = C.analytics || {};
  function initAnalytics() {
    if (PREVIEW) return;
    if (A.ga4Id) {
      var s = document.createElement("script");
      s.async = true;
      s.src = "https://www.googletagmanager.com/gtag/js?id=" + encodeURIComponent(A.ga4Id);
      document.head.appendChild(s);
      window.dataLayer = window.dataLayer || [];
      window.gtag = function () { window.dataLayer.push(arguments); };
      window.gtag("js", new Date());
      // Measurement only: Google's advertising signals stay off, as the privacy policy says.
      window.gtag("config", A.ga4Id, { allow_google_signals: false, allow_ad_personalization_signals: false });
    }
    if (A.metaPixelId) {
      /* Standard Meta Pixel loader */
      (function (f, b, e, v, n, t, s) {
        if (f.fbq) return; n = f.fbq = function () { n.callMethod ? n.callMethod.apply(n, arguments) : n.queue.push(arguments); };
        if (!f._fbq) f._fbq = n; n.push = n; n.loaded = true; n.version = "2.0"; n.queue = [];
        t = b.createElement(e); t.async = true; t.src = v; s = b.getElementsByTagName(e)[0]; s.parentNode.insertBefore(t, s);
      })(window, document, "script", "https://connect.facebook.net/en_US/fbevents.js");
      window.fbq("init", A.metaPixelId);
      window.fbq("track", "PageView");
    }
  }
  // Events carry categories and amounts only: never names, contact details, addresses, postal codes, codes or notes.
  function track(name, params, lead) {
    try {
      if (window.gtag) window.gtag("event", name, params || {});
      if (window.fbq) window.fbq(lead ? "track" : "trackCustom", lead ? "Lead" : name, params || {});
    } catch (e) { /* tracking must never break the page */ }
  }
  // quote_viewed: once a price has been on screen for a moment, and again only when the quote actually changes.
  function quoteViewed(key, params) {
    clearTimeout(quoteViewed.t);
    quoteViewed.t = setTimeout(function () {
      if (key === quoteViewed.last) return;
      quoteViewed.last = key;
      params.pricing_version = C.pricingVersion || "";
      track("quote_viewed", params);
    }, 1500);
  }

  /* ---------- Shared content from config ---------- */
  function fillCommon() {
    $$("[data-phone-text]").forEach(function (el) { el.textContent = B.phoneDisplay; });
    $$("[data-email-text]").forEach(function (el) { el.textContent = B.email; });
    $$("[data-tel]").forEach(function (el) { if (B.phone) el.href = "tel:" + B.phone; else el.hidden = true; });
    $$("[data-sms]").forEach(function (el) { if (B.phone) el.href = "sms:" + B.phone; else el.hidden = true; });
    $$("[data-mailto]").forEach(function (el) { el.href = "mailto:" + B.email; });
    $$("[data-wa]").forEach(function (el) { if (B.whatsapp) { if (!/wa\.me/.test(el.href)) el.href = waHref("Hi " + B.ownerFirstName + ", I'd like to ask about a clean."); } else el.hidden = true; });
    $$("[data-next-open]").forEach(function (el) { el.textContent = nextOpenText(); });
    $$("[data-hours]").forEach(function (el) { el.textContent = B.hours; });
    $$("[data-reply]").forEach(function (el) { el.textContent = B.replyPromise; });
    $$("[data-owner]").forEach(function (el) { el.textContent = B.owner; });
    $$("[data-year]").forEach(function (el) { el.textContent = new Date().getFullYear(); });
    $$("[data-referral]").forEach(function (el) { el.textContent = C.offers.referral; });
    $$("[data-from]").forEach(function (el) {
      var s = C.services[el.getAttribute("data-from")];
      if (s) el.textContent = money(s.base);
    });
    // Price tables: data-price="service:beds:baths:homeType"
    $$("[data-price]").forEach(function (el) {
      var p = el.getAttribute("data-price").split(":");
      if (C.services[p[0]] && C.homeTypes[p[3]]) el.textContent = money(price(p[0], +p[1], +p[2], p[3]));
    });
    $$("[data-factor]").forEach(function (el) {
      var h = C.homeTypes[el.getAttribute("data-factor")];
      if (h) el.textContent = Math.round((h.factor - 1) * 100) + "%";
    });
    // Pricing examples: data-ex="service:beds:baths:homeType", priced like a booking (one discount, the larger).
    $$("[data-ex]").forEach(function (fig) {
      var p = fig.getAttribute("data-ex").split(":");
      if (!C.services[p[0]] || !C.homeTypes[p[3]]) return;
      var addon = C.addons.filter(function (a) { return a.id === fig.getAttribute("data-ex-addon"); })[0];
      var freq = C.frequencies[fig.getAttribute("data-ex-freq")];
      var f = C.offers.founding, fp = f && f.active ? f.percent : 0, rec = freq ? freq.discount : 0;
      var base = price(p[0], +p[1], +p[2], p[3]), total = base + (addon ? addon.price : 0);
      var v = { base: base, addon: addon ? addon.price : 0, total: total, first: afterDiscount(total, Math.max(fp, rec)), later: afterDiscount(total, rec) };
      $$("[data-amount]", fig).forEach(function (el) { el.textContent = money(v[el.getAttribute("data-amount")]); });
      var label = $("[data-first-label]", fig);
      if (label) label.textContent = !Math.max(fp, rec) ? "First visit" : fp >= rec && fp > 0 ? "First visit (" + fp + "% founding discount)" : "First visit (" + rec + "% plan discount)";
    });

    $$("[data-tax-note]").forEach(function (el) { el.textContent = TAX_TEXT; });

    var f = C.offers.founding;
    var founding = $("[data-founding]");
    var left = f ? Math.max(0, f.spots - (f.claimed || 0)) : 0;
    // A live count only while the owner keeps it true (offers.founding.showSpotsLeft).
    var spotsText = f && f.showSpotsLeft ? (left > 0 ? left + " of " + f.spots + " founding spots left" : "Last founding spots") : "For our first " + (f ? f.spots : "") + " households";
    if (founding && f && f.active) {
      $("[data-founding-pct]").textContent = f.percent;
      $("[data-founding-text]").textContent = f.text;
      founding.hidden = false;
    }
    $$("[data-spots]").forEach(function (el) { el.textContent = spotsText; });
    $$("[data-spots-fill]").forEach(function (el) { el.style.width = (f && f.spots ? Math.round(left / f.spots * 100) : 0) + "%"; });
    $$("[data-offer-note]").forEach(function (el) { el.hidden = !(f && f.active); });

    var g = C.offers.gift, band = $("[data-gift-banner]");
    if (band && g && g.active && (g.bannerMonths || []).indexOf(new Date().getMonth() + 1) > -1) band.hidden = false;

    var im = C.impact || {};
    var impact = $("[data-impact]");
    if (impact && im.hoursGivenBack > 0) {
      $("[data-impact-hours]").textContent = Math.round(im.hoursGivenBack).toLocaleString("en-CA");
      $("[data-impact-cap]").textContent = "hours given back" + (im.households > 0 ? " to " + im.households.toLocaleString("en-CA") + " household" + (im.households > 1 ? "s" : "") : "") + " so far";
      impact.hidden = false;
      $("[data-impact-empty]").hidden = true;
    }

    var assure = $("[data-assure]");
    var bd = C.badges || {};
    if (assure) {
      [[bd.ecoProducts, "i-leaf", "Eco-friendly, pet-safe products"], [bd.backgroundChecked, "i-user", "Police-checked cleaners"]]
        .filter(function (x) { return x[0]; })
        .forEach(function (x) { assure.insertAdjacentHTML("beforeend", '<li><svg class="ic" aria-hidden="true"><use href="#' + x[1] + '"/></svg>' + esc(x[2]) + "</li>"); });
    }

    var plans = $("[data-plans]");
    if (plans) {
      var ex = price("regular", +plans.getAttribute("data-beds"), +plans.getAttribute("data-baths"), "condo");
      $$("[data-plan]", plans).forEach(function (p) {
        var fr = C.frequencies[p.getAttribute("data-plan")];
        if (fr) $("[data-plan-price]", p).textContent = money(afterDiscount(ex, fr.discount));
      });
    }

    $$("[data-social]").forEach(function (el) {
      var url = B[el.getAttribute("data-social") + "Url"];
      if (url) { el.href = url; el.target = "_blank"; el.rel = "noopener"; el.removeAttribute("aria-disabled"); }
    });

    var gr = $("[data-google-review]");
    if (gr && B.googleReviewUrl) { gr.href = B.googleReviewUrl; gr.hidden = false; }
  }

  function renderReviews() {
    var box = $("[data-reviews]");
    var list = C.reviews || [];
    if (!box || !list.length) return;
    var avg = list.reduce(function (t, r) { return t + r.rating; }, 0) / list.length;
    $("[data-reviews-sub]").textContent = avg.toFixed(1) + " out of 5 from " + list.length + " verified review" + (list.length > 1 ? "s" : "") + ".";
    $("[data-reviews-list]").innerHTML = list.map(function (r) {
      var stars = "";
      for (var i = 1; i <= 5; i++) stars += '<svg class="ic' + (i > r.rating ? " off" : "") + '" aria-hidden="true"><use href="#i-star"/></svg>';
      return '<figure class="review-card"><div class="stars" role="img" aria-label="' + r.rating + ' out of 5 stars">' + stars + "</div><blockquote><p>" + esc(r.text) +
        "</p></blockquote><footer><strong>" + esc(r.name) + "</strong>" + (r.area ? ", " + esc(r.area) : "") + (r.service ? " · " + esc(r.service) : "") + "</footer></figure>";
    }).join("");
    box.hidden = false;
  }

  /* ---------- Pricing ---------- */
  function price(key, beds, baths, home) {
    var s = C.services[key];
    var f = (C.homeTypes[home] || C.homeTypes.condo).factor;
    var b = key === "detail" ? 1 : beds;
    return roundTo((s.base + Math.max(0, b - 1) * s.perBed + Math.max(0, baths - 1) * s.perBath) * f, 5);
  }
  // What a price is for, the same wording as priceFor in tools/build.mjs: "Regular Cleaning · 1-bedroom, 1-bathroom condo".
  function priceFor(key, beds, baths, home) {
    var h = (C.homeTypes[home] || C.homeTypes.condo).short.toLowerCase();
    return C.services[key].menuName + " · " + (key === "detail" ? "kitchen and " + baths + " bathroom" + (baths > 1 ? "s" : "") + ", " + h : beds + "-bedroom, " + baths + "-bathroom " + h);
  }
  // The line above a price, in two parts (the service; the home) so a narrow box breaks it between them, never inside
  // "1-bedroom". Same text as before; tools/build.mjs (forLine) writes the first one the same way.
  function setFor(el, text) {
    var i = text.indexOf(" · ");
    if (i < 0) { el.textContent = text; return; }
    var a = document.createElement("span"), b = document.createElement("span");
    a.textContent = text.slice(0, i);
    b.textContent = text.slice(i + 3);
    el.textContent = "";
    el.appendChild(a);
    el.appendChild(document.createTextNode(" · "));
    el.appendChild(b);
  }
  function hoursFor(key, beds, baths, home, addons) {
    var s = C.services[key];
    var f = (C.homeTypes[home] || C.homeTypes.condo).factor;
    var b = key === "detail" ? 1 : beds;
    var h = s.hours * f + (b - 1) * 0.5 + (baths - 1) * (key === "detail" ? 0.75 : 0.5);
    (addons || []).forEach(function (a) { h += a.hours || 0; });
    return Math.max(1.5, roundTo(h, 0.5));
  }

  /* ---------- Postal codes ---------- */
  function normPostal(v) { return String(v || "").toUpperCase().replace(/[^A-Z0-9]/g, ""); }
  function fullPostalOk(v) { return /^[ABCEGHJ-NPRSTVXY]\d[A-Z]\d[A-Z]\d$/.test(normPostal(v)); }
  function formatPostal(v) { var p = normPostal(v); return p.length > 3 ? p.slice(0, 3) + " " + p.slice(3, 6) : p; }
  function zoneFor(v) {
    var p = normPostal(v);
    // A real postal area: letter, digit, letter, from the letters Canada Post uses.
    if (!/^[ABCEGHJ-NPRSTVXY]\d[ABCEGHJ-NPRSTV-Z]/.test(p)) return null;
    var fsa = p.slice(0, 3);
    var hit = C.serviceArea.districts.filter(function (d) {
      return d.prefixes.some(function (x) { return fsa.indexOf(x) === 0; });
    })[0];
    return { fsa: fsa, area: hit ? hit.name : null };
  }
  function zoneMessage(z) {
    if (!z) return { cls: "no", text: "Enter a postal code like M1B 2K3." };
    // A postal-area match, not a check of the street address itself.
    if (z.area) return { cls: "ok", text: "Yes, " + z.fsa + " is in our " + z.area + " area." };
    return { cls: "no", text: "This postal area (" + z.fsa + ") is outside our usual coverage of Scarborough and North York. If you're close by, " + REACH + " to ask whether we can help." };
  }
  // Outside the area: an email that asks to join the waitlist, with the postal area filled in.
  function waitlistLink(fsa) {
    return "mailto:" + B.email + "?subject=" + encodeURIComponent("Waitlist: " + fsa) +
      "&body=" + encodeURIComponent("Hi " + B.ownerFirstName + ", please let me know when you start cleaning in " + fsa + ".\n\nMy postal code: \nWhat I'd like cleaned (home, Airbnb or office): \n");
  }
  function bindPostalChecks() {
    $$("[data-pc-form]").forEach(function (form) {
      form.addEventListener("submit", function (e) {
        e.preventDefault();
        var z = zoneFor($("input", form).value);
        var out = $("[data-pc-result]", form);
        // A page can send the in-area button to its own form (the host page sends it to the host form).
        var href = form.getAttribute("data-pc-href") || link("book/"), go = form.getAttribute("data-pc-label") || "Request a clean";
        out.className = "pc-result " + (!z ? "no" : z.area ? "ok" : "out");
        // In the area: a way straight into booking. Outside it: a friendly note and the waitlist. Not a postal code: how to write one.
        out.innerHTML = !z ? "Enter a postal code like M1B 2K3."
          : z.area ? '<span>Yes, I clean in ' + esc(z.fsa) + " (" + esc(z.area) + ').</span> <a class="btn btn-primary btn-sm" href="' + esc(href) + '" data-track="' + (form.hasAttribute("data-pc-href") ? "host_click" : "book_click") + '">' + esc(go) + "</a>"
          : "<span>Sorry, " + esc(z.fsa) + " is outside Scarborough and North York, where I clean for now. I'm growing one neighbourhood at a time.</span> " +
            '<a class="text-link" href="' + esc(waitlistLink(z.fsa)) + '" data-track="email_click">Join the waitlist by email</a>';
        var fill = z && z.area && form.getAttribute("data-pc-fill") && document.getElementById(form.getAttribute("data-pc-fill"));
        if (fill && !fill.value) fill.value = formatPostal($("input", form).value);
        if (z && z.area) {
          // Carried to the booking form in this tab only, like every personal detail.
          var d = store(DETAILS_KEY, undefined, true) || {};
          d.fields = d.fields || {};
          d.fields["f-postal"] = formatPostal($("input", form).value);
          d.at = Date.now();
          store(DETAILS_KEY, d, true);
        }
      });
    });
  }

  /* ---------- Build your clean: the price box's house (houseArt in tools/build.mjs) ---------- */
  // Rooms fill as the home is described: bedrooms on top, the kitchen and bathrooms below, in the service's hue. Rooms the
  // service doesn't clean show as outlines; past six bedrooms or four bathrooms a small "+n" counts the rest.
  function renderHouse(svg, service, beds, baths, home, pets) {
    if (!svg) return;
    var s = C.services[service] || {};
    var bedsIn = !s.rooms || s.rooms.some(function (r) { return /bed/i.test(r); });
    svg.setAttribute("class", "house hue-" + service);
    svg.setAttribute("data-home", home);
    $$("[data-bed]", svg).forEach(function (r) {
      var n = +r.getAttribute("data-bed");
      r.classList.toggle("is-on", bedsIn && n <= beds);
      r.classList.toggle("is-out", !bedsIn);
    });
    $$("[data-bath]", svg).forEach(function (r) { r.classList.toggle("is-on", +r.getAttribute("data-bath") <= baths); });
    var more = function (sel, n, max) { var t = $(sel, svg); if (t) t.textContent = n > max ? "+" + (n - max) : ""; };
    more("[data-more-beds]", bedsIn ? beds : 0, $$("[data-bed]", svg).length);
    more("[data-more-baths]", baths, $$("[data-bath]", svg).length);
    var paw = $("[data-house-pets]", svg);
    if (paw) paw.classList.toggle("is-on", !!pets);
  }

  /* ---------- Instant pricer (home, service and area pages) ---------- */
  function bindPricer() {
    var form = $("[data-pricer]");
    if (!form) return;
    var st = { service: form.getAttribute("data-default-service") || "regular", home: C.homeTypes[form.getAttribute("data-default-home")] ? form.getAttribute("data-default-home") : "condo", beds: 1, baths: 1, addons: [] };
    // Questions about the home that change the price (heavy pet hair): config.addons with "priceBox".
    var boxChecks = $$("[data-p-addon]", form), boxIds = boxChecks.map(function (el) { return el.getAttribute("data-p-addon"); });
    var d = PAGE === "home" ? quoteDraft() : null;
    if (d) {
      if (C.services[d.service]) st.service = d.service;
      if (C.homeTypes[d.homeType]) st.home = d.homeType;
      ["beds", "baths"].forEach(function (k) { var n = parseInt(d[k], 10); if (n >= 1) st[k] = Math.min(k === "beds" ? 8 : 6, n); });
      if (Array.isArray(d.addons)) st.addons = boxIds.filter(function (id) { return d.addons.indexOf(id) > -1; });
    }
    // The price-box extras that apply, and the price with them: what the booking form charges for the same home.
    function boxAddons() { return C.addons.filter(function (a) { return st.addons.indexOf(a.id) > -1 && addonStatus(st.service, a.id) === "extra"; }); }
    function boxPrice() { return price(st.service, st.beds, st.baths, st.home) + boxAddons().reduce(function (t, a) { return t + a.price; }, 0); }
    var sel = $("[data-p-service]", form), homeSel = $("[data-p-home]", form), touched = false;
    sel.value = st.service; homeSel.value = st.home;
    var bedsBox = $("[data-p-beds]", form), bathsBox = $("[data-p-baths]", form);

    function render() {
      $("output", bedsBox).textContent = st.beds;
      $("output", bathsBox).textContent = st.baths;
      $("[data-dec]", bedsBox).disabled = st.beds <= 1 || st.service === "detail";
      $("[data-inc]", bedsBox).disabled = st.beds >= 8 || st.service === "detail";
      $("[data-dec]", bathsBox).disabled = st.baths <= 1;
      $("[data-inc]", bathsBox).disabled = st.baths >= 6;
      bedsBox.hidden = st.service === "detail";
      boxChecks.forEach(function (el) { el.checked = st.addons.indexOf(el.getAttribute("data-p-addon")) > -1; });
      var extras = boxAddons(), p = boxPrice();
      renderHouse($("[data-house]", form), st.service, st.service === "detail" ? 1 : st.beds, st.baths, st.home, extras.some(function (a) { return a.id === "pets"; }));
      // While the founding offer runs, the first-visit price leads and the regular price sits under it (the booking total's rule).
      var f = C.offers.founding, on = !!(f && f.active), h = hoursFor(st.service, st.beds, st.baths, st.home, extras);
      var pf = $("[data-p-for]", form);
      if (pf) setFor(pf, priceFor(st.service, st.beds, st.baths, st.home) + extras.map(function (a) { return " + " + a.name.toLowerCase(); }).join(""));
      var amt = $("[data-p-amount]", form), shown = money(on ? afterDiscount(p, f.percent) : p);
      if (touched && amt.textContent !== shown) pulse($(".pricer-result", form));
      amt.textContent = shown;
      var unit = $("[data-p-unit]", form);
      if (unit) unit.hidden = !on;
      $("[data-p-meta]", form).textContent = on ? "Regular price " + money(p) + " · estimate, about " + h + " hours on site" : "Estimate · about " + h + " hours on site";
      var go = $("[data-p-go]", form);
      // x: the price-box extras, always sent (empty when none), so the booking form charges what this box showed.
      // (No button while the site is opening soon: launch.open in js/config.js.)
      if (go) go.href = link("book/") + "?s=" + st.service + "&h=" + st.home + "&bd=" + st.beds + "&ba=" + st.baths + "&x=" + extras.map(function (a) { return a.id; }).join(",");
      var incl = $("[data-p-incl]", form);
      if (incl) incl.href = link("services/" + C.services[st.service].slug + "/") + "#included";
      // Counted once the visitor has changed something: the default price on page load isn't their quote yet.
      if (touched) quoteViewed(["pricer", st.service, st.home, st.beds, st.baths, st.addons.join("+")].join("|"), { form: "pricer", service: st.service, home_type: st.home, value: p, currency: C.currency });
      var wa = $("[data-p-wa]", form);
      if (wa) wa.href = waHref("Hi " + B.ownerFirstName + ", I'd like " + summary() + " (" + money(p) + "). When's your next opening?");
    }
    function summary() {
      var s = C.services[st.service], h = C.homeTypes[st.home];
      return s.name + " for a " + (st.service === "detail" ? h.short.toLowerCase() + " with " + st.baths + " bath" + (st.baths > 1 ? "s" : "") : st.beds + "-bed, " + st.baths + "-bath " + h.short.toLowerCase()) +
        boxAddons().map(function (a) { return ", with " + a.name.toLowerCase(); }).join("");
    }
    var tmBox = $("[data-textme]", form), tmOpen = $("[data-textme-open]", form);
    if (tmBox && tmOpen) {
      tmOpen.addEventListener("click", function () {
        var open = tmBox.hidden;
        tmBox.hidden = !open;
        tmOpen.setAttribute("aria-expanded", String(open));
        if (open) $("[data-textme-phone]", tmBox).focus();
      });
      var tmPhone = $("[data-textme-phone]", tmBox), tmSend = $("[data-textme-send]", tmBox), tmNote = $("[data-textme-note]", tmBox), tmIds = null;
      var sendTm = function () {
        if (!phoneOk(tmPhone.value)) { fieldError(tmPhone, "Enter a 10-digit mobile number, like 647 555 0123."); tmPhone.focus(); tmBox.scrollIntoView({ block: "center" }); return; }
        fieldError(tmPhone, "");
        var p = boxPrice();
        tmSend.disabled = true; tmSend.textContent = "Sending…";
        tmIds = tmIds || newIds("NR");
        send({ _subject: "Text this price: " + money(p) + " to " + tmPhone.value.trim(), _template: "table", _captcha: "false", _honey: ($("[data-textme-honey]", tmBox) || {}).value || "",
          "Text this price to": tmPhone.value.trim(), "Quote": summary() + ", " + money(p), "Estimated time": "about " + hoursFor(st.service, st.beds, st.baths, st.home, boxAddons()) + " hours", "Page": location.pathname
        }, "pricetext", tmIds).then(function (res) {
          tmIds = null;
          tmBox.classList.add("is-sent");
          if (res && res.skipped) {
            tmBox.innerHTML = '<p class="field-note"><strong>Preview only.</strong> On the live site, ' + esc(B.ownerFirstName) + " gets this request and texts " + esc(money(p)) + " to " + esc(tmPhone.value.trim()) + ".</p>";
            return;
          }
          track("generate_lead", { form: "text_me_price", service: st.service, value: p, currency: C.currency }, true);
          tmBox.innerHTML = '<p class="field-note"><strong>Sent.</strong> ' + esc(B.ownerFirstName) + " will text " + esc(money(p)) + " to " + esc(tmPhone.value.trim()) + " " + esc(B.replyPromise) + ".</p>";
        }).catch(function () {
          var ask = "Hi, please text me a price for " + summary() + " (" + money(p) + ").";
          tmNote.innerHTML = B.phone ? 'That didn\'t send. Please <a href="sms:' + B.phone + "?&body=" + encodeURIComponent(ask) + '">text us</a> instead.'
            : 'That didn\'t send. Please <a href="mailto:' + B.email + "?subject=" + encodeURIComponent("Price request") + "&body=" + encodeURIComponent(ask) + '">email us</a> instead.';
          tmSend.disabled = false; tmSend.textContent = "Send";
        });
      };
      tmSend.addEventListener("click", sendTm);
      tmPhone.addEventListener("keydown", function (e) { if (e.key === "Enter") { e.preventDefault(); sendTm(); } });
    }
    sel.addEventListener("change", function () { st.service = sel.value; touched = true; render(); });
    homeSel.addEventListener("change", function () { st.home = homeSel.value; touched = true; render(); });
    [[bedsBox, "beds", 8], [bathsBox, "baths", 6]].forEach(function (x) {
      x[0].addEventListener("click", function (e) {
        var b = e.target.closest("button");
        if (!b) return;
        st[x[1]] = Math.min(x[2], Math.max(1, st[x[1]] + (b.hasAttribute("data-inc") ? 1 : -1)));
        touched = true;
        render();
      });
    });
    boxChecks.forEach(function (el) {
      el.addEventListener("change", function () {
        var id = el.getAttribute("data-p-addon");
        st.addons = st.addons.filter(function (x) { return x !== id; }).concat(el.checked ? [id] : []);
        touched = true;
        render();
      });
    });
    var goBtn = $("[data-p-go]", form);
    if (goBtn) goBtn.addEventListener("click", function () {
      // Other extras saved from an earlier booking stay; the price-box ones follow the box.
      var kept = (((quoteDraft() || {}).addons) || []).filter(function (id) { return boxIds.indexOf(id) === -1; });
      saveQuoteDraft({ service: st.service, homeType: st.home, beds: st.beds, baths: st.baths, addons: kept.concat(st.addons) });
      track("pricer_continue", { service: st.service, value: boxPrice(), currency: C.currency });
    });
    form.addEventListener("submit", function (e) { e.preventDefault(); });
    render();
  }

  /* ---------- Booking flow ---------- */
  function bindBooking() {
    var form = $("#booking-form");
    if (!form) return;
    var state = { step: 1, service: "regular", homeType: "condo", beds: 1, baths: 1, addons: [], checks: [], freq: "once", date: null, flex: false, slot: null };
    var fieldIds = ["f-name", "f-phone", "f-email", "f-address", "f-postal", "f-access", "f-parking", "f-referrer", "f-found", "f-notes"];
    var radioNames = ["pets", "contactPref", "products"];
    var boxIds = ["f-elevator", "f-register", "f-offers"];
    // The page decides the flow: built with a Cal.com link, it has no day-and-window step and ends on the calendar.
    var LAST = $$(".step", form).length;
    var datesBox = $("[data-dates]");
    var calStep = $("[data-cal-step]");
    var calPath = String((C.booking || {}).calLink || "").trim().replace(/^https?:\/\/(app\.)?cal\.com\//, "").replace(/^\/+|\/+$/g, "");
    // The page says which calendar it was built for; Easy!Appointments also needs its address in the settings.
    var eaUrl = String(((C.booking || {}).easyAppointments || {}).url || "").trim();
    var EA = !!(calStep && calStep.getAttribute("data-cal-provider") === "easyappointments" && eaUrl);
    var CAL = !!(calStep && (EA || calPath));
    // The sentence in the booking email about the calendar's own confirmation (the {calendarNote} in config.emails.bookingCal).
    function calNote() {
      return EA ? "our booking calendar emails that confirmation separately, with a link to reschedule or cancel."
        : "Cal.com emails that confirmation separately, with links to reschedule or cancel.";
    }
    // Where a customer can pick a time (the {calendar} in config.emails.bookingCal).
    function calHome() { return EA ? eaUrl : "https://cal.com/" + calPath; }
    var CLOSES = parseInt(C.closes, 10) || 23;
    var CLEANERS = (C.booking || {}).cleaners || 1;
    // Step errors sit beside the choice they're about (built in tools/build.mjs as [data-step-error]),
    // and every option in that choice is described by them, so a screen reader hears why on arrival.
    var STEP_TARGETS = { date: "[data-dates] input", slot: ".slot-grid input", quote: "[data-quote-link]" };
    function stepError(name, msg) {
      var box = $('[data-step-error="' + name + '"]', form);
      if (!box) return;
      box.textContent = msg || "";
      box.hidden = !msg;
      $$(STEP_TARGETS[name], form).forEach(function (el) { if (msg) el.setAttribute("aria-describedby", box.id); else el.removeAttribute("aria-describedby"); });
    }
    function firstOption(sel) { return $$(sel + " input", form).filter(function (i) { return !i.disabled; })[0]; }
    // Arriving from a price box, the service and home sit in one card with Edit; optional parts fold into sections.
    // Anything about to take focus (an error, an Edit from the review) is unfolded first.
    var homeFields = $("[data-home-fields]"), picked = $("[data-picked]");
    function showHomeFields(focus) {
      if (!homeFields) return;
      homeFields.hidden = false;
      if (picked) picked.hidden = true;
      if (focus) { var i = $('input[name="service"]:checked', form) || $('input[name="service"]', form); if (i) i.focus(); }
    }
    function reveal(el) {
      if (!el) return;
      var d = el.closest("details");
      if (d) d.open = true;
      if (homeFields && homeFields.hidden && homeFields.contains(el)) showHomeFields(false);
    }
    // One reference per request. A retry after a failed send keeps it, so a request that arrives twice is easy to spot.
    var ref = null, attempt = null;
    var started = false;
    // On phones the Continue bar sits just above the price bar; follow the price bar's real height (it grows with larger text).
    var sumBar = $(".summary-toggle");
    if (sumBar && window.ResizeObserver) new ResizeObserver(function () {
      document.documentElement.style.setProperty("--sum-h", Math.ceil(sumBar.getBoundingClientRect().height) + "px");
    }).observe(sumBar);

    function availableDates() { return openDates(C.daysAhead); }
    var iso = isoDay;
    function parseIso(s) { var p = s.split("-"); return new Date(+p[0], +p[1] - 1, +p[2], 12); }
    function longDate(s) { return new Intl.DateTimeFormat("en-CA", { weekday: "long", month: "long", day: "numeric" }).format(parseIso(s)); }
    function shortDate(s) { return new Intl.DateTimeFormat("en-CA", { weekday: "short", month: "short", day: "numeric" }).format(parseIso(s)); }
    function slotById(id) { return C.timeSlots.filter(function (t) { return t.id === id; })[0]; }
    // A window is offered only if a clean this long, arriving at the end of the window, finishes by closing time.
    function slotFits(t, hours) { return !!t && (!!t.any || t.end == null || t.end + hours <= CLOSES); }
    function hourLabel(h) { return h === 12 ? "noon" : h >= 24 ? "midnight" : h > 12 ? (h - 12) + "pm" : h + "am"; }
    function cleanersText() { return CLEANERS === 1 ? "one cleaner" : CLEANERS + " cleaners"; }
    function val(id) { var el = $("#" + id); return el ? el.value.trim() : ""; }
    function radioVal(n) { return ($('input[name="' + n + '"]:checked', form) || {}).value || ""; }
    function listJoin(a) { return a.length > 1 ? a.slice(0, -1).join(", ") + " and " + a[a.length - 1] : a.join(""); }

    var wd = new Intl.DateTimeFormat("en-CA", { weekday: "short" }), mo = new Intl.DateTimeFormat("en-CA", { month: "short" });
    if (datesBox) datesBox.innerHTML = availableDates().map(function (d) {
      return '<label class="date-chip"><input type="radio" name="date" value="' + iso(d) + '" aria-label="' + esc(longDate(iso(d))) + '"><span><small>' +
        wd.format(d) + "</small><strong>" + d.getDate() + "</strong><small>" + mo.format(d) + "</small></span></label>";
    }).join("");
    // Earlier and Later page through the strip a screen at a time, and the line between them says which dates are in view.
    var dateNav = $("[data-date-nav]");
    function dateChips() { return $$(".date-chip", datesBox); }
    function dateRange() {
      if (!dateNav || !datesBox.clientWidth) return;
      var x = datesBox.scrollLeft, w = datesBox.clientWidth;
      var seen = dateChips().filter(function (c) { return c.offsetLeft >= x - 2 && c.offsetLeft + c.offsetWidth <= x + w + 2; });
      if (!seen.length) return;
      $("[data-date-range]", dateNav).textContent = shortDate($("input", seen[0]).value) + " – " + shortDate($("input", seen[seen.length - 1]).value);
      var steps = $$("[data-date-step]", dateNav);
      steps[0].disabled = x <= 2;
      steps[1].disabled = x + w >= datesBox.scrollWidth - 2;
    }
    if (dateNav && datesBox) {
      dateNav.hidden = false;
      $$("[data-date-step]", dateNav).forEach(function (b) {
        b.addEventListener("click", function () {
          var dir = +b.getAttribute("data-date-step"), x = datesBox.scrollLeft, w = datesBox.clientWidth, chips = dateChips(), to;
          // Later: the first date cut off on the right comes first. Earlier: the date before the first in view comes last.
          if (dir > 0) { var next = chips.filter(function (c) { return c.offsetLeft + c.offsetWidth > x + w + 2; })[0]; to = next ? next.offsetLeft - 2 : x + w; }
          else { var prev = chips.filter(function (c) { return c.offsetLeft < x - 2; }).pop(); to = prev ? prev.offsetLeft + prev.offsetWidth + 2 - w : 0; }
          var still = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
          datesBox.scrollTo({ left: Math.max(0, to), behavior: still ? "auto" : "smooth" });
        });
      });
      datesBox.addEventListener("scroll", function () { cancelAnimationFrame(dateRange.f); dateRange.f = requestAnimationFrame(dateRange); }, { passive: true });
      window.addEventListener("resize", dateRange);
    }

    function quote() {
      var s = C.services[state.service];
      var ht = C.homeTypes[state.homeType] || C.homeTypes.condo;
      var beds = state.service === "detail" ? 1 : state.beds;
      var base = price(state.service, beds, state.baths, state.homeType);
      // Only extras this service charges for are priced, however they were selected (a saved draft, an old link).
      var addons = C.addons.filter(function (a) { return state.addons.indexOf(a.id) > -1 && addonStatus(state.service, a.id) === "extra"; });
      var included = C.addons.filter(function (a) { return addonStatus(state.service, a.id) === "included"; });
      var addonTotal = addons.reduce(function (t, a) { return t + a.price; }, 0);
      var subtotal = base + addonTotal;
      var freq = s.recurring ? C.frequencies[state.freq] || C.frequencies.once : C.frequencies.once;
      var rec = freq ? freq.discount : 0;
      var f = C.offers.founding;
      var fp = f && f.active ? f.percent : 0;
      // First-visit discounts aren't combined: the larger one applies.
      var firstPct = Math.max(fp, rec);
      var firstLabel = fp >= rec && fp > 0 ? f.label : (freq ? freq.label + " plan" : "");
      var firstNet = afterDiscount(subtotal, firstPct);
      var repeatNet = rec ? afterDiscount(subtotal, rec) : null;
      var hours = hoursFor(state.service, beds, state.baths, state.homeType, addons);
      var checks = (C.homeChecks || []).filter(function (c) { return state.checks.indexOf(c.id) > -1; });
      var quoteOnly = checks.filter(function (c) { return c.quote; })[0] || null;
      var reasons = checks.filter(function (c) { return !c.quote; }).map(function (c) { return c.label.toLowerCase(); });
      if (hours > 8) reasons.push("more than 8 hours on site");
      return {
        s: s, ht: ht, beds: beds, base: base, addons: addons, included: included, subtotal: subtotal, freq: freq, zone: zoneFor($("#f-postal").value),
        firstPct: firstPct, firstLabel: firstLabel, firstDisc: subtotal - firstNet, firstTax: taxOf(firstNet), first: firstNet + taxOf(firstNet),
        repeat: repeatNet == null ? null : repeatNet + taxOf(repeatNet), tax: C.taxRate || 0,
        hours: hours, checks: checks, quoteOnly: quoteOnly, reasons: reasons, review: reasons.length > 0
      };
    }
    function homeLine(q) {
      if (state.service === "detail") return q.ht.label + " · kitchen + " + state.baths + " bath" + (state.baths > 1 ? "s" : "");
      return q.ht.label + " · " + q.beds + " bed, " + state.baths + " bath";
    }
    function priceText(q) {
      if (q.quoteOnly) return "Priced by quote after a walkthrough.";
      return moneyC(q.first) + (q.firstDisc > 0 ? " for your first visit (" + q.firstPct + "% off: " + q.firstLabel.toLowerCase() + ")" : "") +
        (q.repeat ? ", then " + moneyC(q.repeat) + " a visit, " + q.freq.label.toLowerCase() : "") + ". " +
        (q.tax ? "Includes HST." : "No HST charged.") + (q.review ? " " + B.ownerFirstName + " confirms the final price before the clean." : "");
    }
    function whenLine() {
      var t = slotById(state.slot);
      var day = state.flex ? "Flexible: the earliest suitable day" : state.date ? longDate(state.date) : "";
      if (!day) return "";
      return day + (t ? ", " + (t.any ? "any arrival time" : t.label.toLowerCase() + " arrival (" + t.time + ")") : "");
    }
    function buildingText() {
      if (val("f-access") !== "Concierge or front desk") return "";
      var bits = [], pk = val("f-parking");
      if (pk && pk !== "Not sure") bits.push(pk.toLowerCase());
      if (($("#f-elevator") || {}).checked) bits.push("the service elevator needs booking");
      if (($("#f-register") || {}).checked) bits.push("cleaners register with the concierge");
      return bits.length ? ": " + bits.join(", ") : "";
    }

    function renderSummary() {
      var q = quote(), t = slotById(state.slot);
      var line = function (dt, dd, cls) { return "<div" + (cls ? ' class="' + cls + '"' : "") + "><dt>" + dt + "</dt><dd>" + dd + "</dd></div>"; };
      var html = line("<strong>" + esc(q.s.name) + "</strong><br>" + esc(homeLine(q)), money(q.base));
      q.addons.forEach(function (a) { html += line(esc(a.name), "+" + money(a.price)); });
      q.included.forEach(function (a) { html += line(esc(a.name), "Included", "incl"); });
      if (q.quoteOnly) html += line("Over about 3,000 sq ft", "By quote", "total");
      else {
        if (q.firstDisc > 0) html += line(esc(q.firstLabel) + " · " + q.firstPct + "%", "−" + money(q.firstDisc), "disc");
        if (q.tax) html += line("HST", "+" + moneyC(q.firstTax));
        html += line(q.repeat ? "First visit" : "Estimated total", moneyC(q.first), "total");
        if (q.repeat) html += line("Then " + esc(q.freq.label.toLowerCase()), moneyC(q.repeat), "then");
      }
      if (!CAL && (state.date || state.flex)) html += line("Preferred day", esc(state.flex ? "Flexible" : shortDate(state.date)), "then");
      if (!CAL && t) html += line("Arrival window", esc(t.any ? "Any time" : t.time), "then");
      html += line("Time on site", "about " + q.hours + " hrs, " + (CLEANERS === 1 ? "1 cleaner" : CLEANERS + " cleaners"), "then");
      if (q.review && !q.quoteOnly) html += line("Final price", esc(B.ownerFirstName) + " confirms", "then warn");
      $("[data-lines]").innerHTML = html;
      renderSections(q);
      var tot = $("[data-total]"), shownTotal = q.quoteOnly ? "Quote" : moneyC(q.first);
      if (started && tot.textContent !== shownTotal) pulse(tot);
      tot.textContent = shownTotal;
      $("[data-sum-label]").textContent = q.quoteOnly ? "Larger home" : q.firstDisc > 0 ? "First visit · " + q.firstPct + "% off" : "Your estimate";
      $("[data-fine]").textContent = "Estimate in " + C.currency + ". " + (q.tax ? "Includes " + Math.round(q.tax * 100) + "% HST. " : "No HST charged. ") +
        "Nothing to pay now. " + (CAL ? "You pick a confirmed time in the last step." : B.ownerFirstName + " confirms your time and final price before the clean.");
      renderReview(q);
      if (!q.quoteOnly) quoteViewed(["book", state.service, state.homeType, q.beds, state.baths, q.addons.map(function (a) { return a.id; }).join("+"), state.freq].join("|"),
        { form: "booking", service: state.service, home_type: state.homeType, frequency: state.freq, value: q.first, currency: C.currency });
    }

    // "Check your clean": what decides the clean and its price comes first, at full size: service, extras, plan,
    // preferred time and the estimate. Contact details and visit preferences follow as a compact summary.
    // Every row has a way back to change it before the request is sent.
    var reviewHtml = "";
    function renderReview(q) {
      var box = $("[data-review]");
      if (!box) return;
      q = q || quote();
      var acc = val("f-access");
      var who = [val("f-name"), val("f-phone"), val("f-email")].filter(Boolean).join(" · ");
      var where = [val("f-address"), normPostal(val("f-postal")).length === 6 ? formatPostal(val("f-postal")) : ""].filter(Boolean).join(", ");
      var main = [
        ["Service", q.s.name + " · " + homeLine(q), 1, 'input[name="service"]:checked'],
        q.checks.length ? ["Your home", listJoin(q.checks.map(function (c) { return c.label; })), 1, 'input[name="check"]'] : null,
        ["Extras", (q.addons.length ? q.addons.map(function (a) { return a.name + " (+" + money(a.price) + ")"; }).join(", ") : "None") +
          (q.included.length ? ". Included: " + listJoin(q.included.map(function (a) { return a.name.toLowerCase(); })) : ""), 1, "[data-addons] input:not(:disabled)"],
        q.s.recurring ? ["Plan", q.freq.label, CAL ? 1 : 2, 'input[name="freq"]:checked'] : null,
        CAL ? null : ["Preferred time", whenLine() || "Not chosen yet", 2, state.flex ? "[data-flex]" : "[data-dates] input:checked, [data-dates] input"],
        ["Estimate", priceText(q) + " About " + q.hours + " hours on site with " + cleanersText() + ".", 0, "", "is-key"]
      ];
      var minor = [
        ["Contact", (who || "Not added yet") + " · confirm by " + radioVal("contactPref").toLowerCase(), LAST, "#f-name"],
        $("#f-offers") ? ["Offers emails", $("#f-offers").checked ? "Yes, by email" : "No", LAST, "#f-offers"] : null,
        ["Address", where || "Not added yet", LAST, "#f-address"],
        ["Visit", [acc + buildingText() + (acc === "Lockbox or key code" ? " (" + B.ownerFirstName + " asks for the code by text once your clean is confirmed)" : ""),
          radioVal("pets"), radioVal("products")].join(" · "), LAST, "#f-access"],
        val("f-notes") ? ["Notes", shortenAtWord(val("f-notes"), 200), LAST, "#f-notes"] : null,
        val("f-referrer") ? ["Referred by", val("f-referrer"), LAST, "#f-referrer"] : null
      ];
      var list = function (rows, cls) {
        return '<dl class="review-list' + (cls ? " " + cls : "") + '">' + rows.filter(Boolean).map(function (r) {
          return "<div" + (r[4] ? ' class="' + r[4] + '"' : "") + "><dt>" + esc(r[0]) + "</dt><dd>" + esc(r[1]) + "</dd>" + (r[2] ? '<dd class="review-edit"><button type="button" class="link-btn" data-edit-step="' + r[2] +
            '" data-edit-focus="' + esc(r[3]) + '">Edit<span class="sr-only"> ' + esc(r[0].toLowerCase()) + "</span></button></dd>" : "") + "</div>";
        }).join("") + "</dl>";
      };
      // The guarantee doesn't decide the clean, so it follows both lists, in its one wording (config.policies.guarantee).
      var html = list(main) + '<p class="review-sub">Your details and visit</p>' + list(minor, "review-minor") +
        '<p class="fine review-guarantee" data-review-guarantee><strong>Our guarantee.</strong> ' + esc(guaranteeText()) + "</p>";
      // Only when something changed: leaving a field fires "change", and replacing the list then would swallow a click on Edit.
      if (html !== reviewHtml) { box.innerHTML = html; reviewHtml = html; }
    }

    // Each folded section's summary says what's chosen in it.
    function renderSections(q) {
      q = q || quote();
      var set = function (name, text, on) {
        var el = $('[data-section-status="' + name + '"]', form);
        if (!el) return;
        el.textContent = text;
        el.classList.toggle("is-set", !!on);
      };
      set("checks", q.checks.length ? q.checks.map(function (c) { return c.label; }).join(" · ") : "None", q.checks.length);
      var extra = q.addons.reduce(function (t, a) { return t + a.price; }, 0);
      set("extras", q.addons.length ? q.addons.map(function (a) { return a.name; }).join(" · ") + " · +" + money(extra)
        : "None added" + (q.included.length ? " · " + q.included.length + " included in " + q.s.menuName : ""), q.addons.length);
      var visit = [val("f-access") || "I'll be home", radioVal("pets"), radioVal("products")];
      if (val("f-notes")) visit.push("Notes added");
      set("visit", visit.join(" · "), visit.join(" · ") !== "I'll be home · No pets · Our products");
      set("referral", val("f-referrer") || "No", val("f-referrer"));
    }

    // Extras this service includes or doesn't offer can't stay selected. Say what changed, rather than change it silently.
    function normalizeAddons(notify) {
      var s = C.services[state.service], msgs = [];
      state.addons = state.addons.filter(function (id) {
        var a = addonById(id), st = a ? addonStatus(state.service, id) : "none";
        if (a && st === "included") msgs.push(a.name + " is included in " + s.name + ", so it's no longer charged as an extra.");
        if (a && st === "none") msgs.push(a.name + " isn't part of " + s.name + ", so we've taken it off.");
        return st === "extra";
      });
      if (!s.recurring) state.freq = "once";
      var note = $("[data-scope-note]");
      if (note && notify) note.textContent = msgs.join(" ");
    }
    function normalizeSlot(notify) {
      var t = slotById(state.slot), hrs = quote().hours;
      if (!t || slotFits(t, hrs)) return;
      state.slot = null;
      var note = $("[data-slot-note]");
      if (note && notify) note.textContent = "Your clean is now too long to finish by " + hourLabel(CLOSES) + " after a " + t.label.toLowerCase() + " arrival, so please choose another window.";
    }

    function sync() {
      ["service", "homeType", "freq", "slot", "date"].forEach(function (n) {
        $$('input[name="' + n + '"]', form).forEach(function (i) { i.checked = i.value === state[n]; });
      });
      if (datesBox) {
        $("[data-flex]").checked = state.flex;
        datesBox.classList.toggle("is-disabled", state.flex);
      }
      var beds = $('[data-counter="beds"]'), baths = $('[data-counter="baths"]');
      $("output", beds).textContent = state.beds;
      $("output", baths).textContent = state.baths;
      $("[data-dec]", beds).disabled = state.beds <= 1;
      $("[data-inc]", beds).disabled = state.beds >= 8;
      $("[data-dec]", baths).disabled = state.baths <= 1;
      $("[data-inc]", baths).disabled = state.baths >= 6;
      beds.hidden = state.service === "detail";
      var s = C.services[state.service];
      if (picked) {
        $("[data-picked-what]", picked).textContent = s.name;
        $("[data-picked-home]", picked).textContent = homeLine(quote());
      }
      var incl = [], none = [];
      $$("[data-addon]", form).forEach(function (row) {
        var id = row.getAttribute("data-addon"), input = $("input", row), st = addonStatus(state.service, id), a = addonById(id);
        row.classList.toggle("is-included", st === "included");
        row.classList.toggle("is-none", st === "none");
        input.disabled = st !== "extra";
        input.checked = st === "included" || (st === "extra" && state.addons.indexOf(id) > -1);
        $("[data-addon-price]", row).textContent = st === "included" ? "Included" : st === "none" ? "Not offered" : "+" + money(a.price);
        if (st === "included") incl.push(a.name.toLowerCase());
        if (st === "none") none.push(a.name.toLowerCase());
      });
      var line = $("[data-scope-line]");
      if (line) line.textContent = incl.length || none.length
        ? s.name + (incl.length ? " includes " + listJoin(incl) + " at no extra cost." : ".") + (none.length ? " " + listJoin(none).replace(/^./, function (c) { return c.toUpperCase(); }) + (none.length > 1 ? " aren't" : " isn't") + " part of it." : "")
        : "";
      $$('input[name="check"]', form).forEach(function (i) { i.checked = state.checks.indexOf(i.value) > -1; });
      var q = quote();
      var notes = $("[data-check-notes]");
      if (notes) notes.innerHTML = q.checks.filter(function (c) { return c.note; }).map(function (c) { return "<li>" + esc(c.note) + "</li>"; }).join("");
      var route = $("[data-quote-route]");
      if (route) {
        route.hidden = !q.quoteOnly;
        var ql = $("[data-quote-link]", route);
        // The quote form opens with these home details filled in. They wait in this tab, not in the link,
        // so the page address (and analytics) never carries them.
        if (ql && q.quoteOnly) {
          var qs = C.quoteServices[q.quoteOnly.quote];
          if (qs) ql.href = link("services/" + qs.slug + "/") + "?from=booking";
          store(HANDOFF_KEY, { at: Date.now(), service: q.s.name, home: homeLine(q),
            checks: q.checks.map(function (c) { return c.label; }), extras: q.addons.map(function (a) { return a.name; }),
            often: { once: "One time to start", weekly: "Weekly", biweekly: "Every 2 weeks", monthly: "Monthly" }[s.recurring ? state.freq : "once"] || "One time to start",
            postal: formatPostal(val("f-postal")) }, true);
        } else if (!q.quoteOnly) store(HANDOFF_KEY, null, true);
      }
      $("[data-freq-field]").hidden = !s.recurring;
      $$("[data-slot]", form).forEach(function (lab) {
        var t = slotById(lab.getAttribute("data-slot")), ok = slotFits(t, q.hours), input = $("input", lab);
        input.disabled = !ok;
        lab.classList.toggle("is-off", !ok);
        $("small", lab).textContent = ok ? t.time : "Too late to finish";
      });
      var jh = $("[data-job-hours]");
      if (jh) jh.textContent = q.hours;
      var acc = val("f-access"), bld = $("[data-building]"), cn = $("[data-code-note]");
      if (bld) bld.hidden = acc !== "Concierge or front desk";
      if (cn) cn.hidden = acc !== "Lockbox or key code";
    }
    function markDots(n) {
      $$("[data-dot]").forEach(function (li) {
        var i = +li.getAttribute("data-dot");
        li.classList.toggle("is-done", i < n);
        li.classList.toggle("is-current", i === n);
        if (i === n) li.setAttribute("aria-current", "step"); else li.removeAttribute("aria-current");
      });
    }
    function showStep(n, focus) {
      state.step = n;
      $$(".step", form).forEach(function (fs) { fs.hidden = +fs.getAttribute("data-step") !== n; });
      markDots(n);
      $("[data-prev]").hidden = n === 1;
      $("[data-next]").hidden = n === LAST;
      var nextLabel = (JSON.parse($("[data-next]").getAttribute("data-next-labels") || "[]"))[n - 1];
      if (nextLabel) $("[data-next-label]").textContent = nextLabel;
      if (datesBox && n === 2) {
        var on = $("[data-dates] input:checked");
        if (on) datesBox.scrollLeft = Math.max(0, on.parentNode.offsetLeft - 2);
        dateRange();
      }
      $("[data-submit]").hidden = n !== LAST;
      $("[data-form-error]").hidden = true;
      Object.keys(STEP_TARGETS).forEach(function (k) { stepError(k, ""); });
      if (focus) {
        var top = $(".book-head").getBoundingClientRect().top;
        if (top < -10) $(".book-head").scrollIntoView({ behavior: "smooth", block: "start" });
        var lg = $('.step[data-step="' + n + '"] legend', form);
        lg.setAttribute("tabindex", "-1");
        lg.focus({ preventScroll: true });
      }
      save();
    }
    var checks = {
      "f-name": [function (v) { return v.trim().length >= 2; }, "Add your name."],
      "f-phone": [phoneOk, "Enter a 10-digit mobile number, like 647 555 0123."],
      "f-email": [emailOk, "Check your email address, or leave it blank."],
      "f-address": [function (v) { return v.trim().length >= 5; }, "Add your street address and unit."],
      // Optional, but a referral is credited by name, so it needs a first and a last name.
      "f-referrer": [function (v) { return !v.trim() || v.trim().split(/\s+/).filter(function (w) { return /[A-Za-zÀ-ÿ]/.test(w); }).length >= 2; }, "Add their first and last name, so we can credit the right person."],
      "f-postal": [function (v) { return fullPostalOk(v) && !!(zoneFor(v) || {}).area; }, null]
    };
    function checkField(el) {
      var c = checks[el.id];
      if (!c) return true;
      var ok = c[0](el.value), msg = "";
      if (!ok) {
        if (el.id === "f-postal") msg = fullPostalOk(el.value) ? "This postal area is outside our usual coverage. If you're close by, " + REACH + " to ask whether we can help." : "Enter a full postal code, like M1B 2K3.";
        else msg = c[1];
      }
      fieldError(el, msg);
      return ok;
    }
    // The offers box (built only with newsletter.optIn) needs an email address to send the offers to.
    function offersCheck() {
      var box = $("#f-offers");
      if (!box) return true;
      var bad = box.checked && !val("f-email");
      fieldError(box, bad ? "Add your email to get offers, or untick the box." : "");
      return !bad;
    }
    // The words beside the box as the customer saw them: sent with the request as the record of what was ticked.
    function offersWording() { return $("#f-offers").closest("label").querySelector("span").textContent.replace(/\s+/g, " ").trim(); }
    // validation_failed carries the step, the field and a fixed code: never what was typed.
    function failed(step, field, code) { track("validation_failed", { step: step, field: field, code: code }); }
    function validate(n) {
      var msg = "";
      if (n === 1) {
        var pc = $("#f-postal");
        if (!checkField(pc)) { failed(1, "postal", fullPostalOk(pc.value) ? "outside_area" : "postal_format"); pc.focus(); return false; }
        if (quote().quoteOnly) {
          failed(1, "home", "needs_quote");
          stepError("quote", "Homes over about 3,000 sq ft are priced by quote. Use the Residence Care button, or untick that box.");
          var ql = $("[data-quote-link]");
          reveal(ql);
          if (ql) ql.focus();
          return false;
        }
      }
      if (n === 2 && datesBox) {
        var miss = null;
        if (!state.date && !state.flex) { miss = "date"; stepError("date", "Choose a preferred day, or tick “I'm flexible”."); failed(2, "date", "missing"); }
        else if (!state.slot) { miss = "slot"; stepError("slot", "Choose a preferred arrival window, or “Any time”."); failed(2, "slot", "missing"); }
        if (miss) {
          var opt = miss === "date" ? firstOption("[data-dates]") : firstOption(".slot-grid");
          if (opt) { opt.focus({ preventScroll: true }); opt.closest(".field").scrollIntoView({ block: "center" }); }
          return false;
        }
      }
      if (n === LAST) {
        var first = null;
        ["f-name", "f-phone", "f-email", "f-offers", "f-address", "f-referrer"].forEach(function (id) {
          var el = $("#" + id);
          if (!el) return;
          if (!(id === "f-offers" ? offersCheck() : checkField(el))) { failed(n, id.slice(2), "invalid"); if (!first) first = el; }
        });
        if (first) { msg = "Please fix the highlighted fields."; reveal(first); first.focus(); }
      }
      if (msg) {
        var err = $("[data-form-error]");
        // The details step shows its message inline and focuses the first field to fix, so it needs no toast.
        if (n === LAST) { err.textContent = msg; err.hidden = false; return false; }
        toast(msg);
        return false;
      }
      return true;
    }
    function save() {
      var q = {};
      QUOTE_FIELDS.forEach(function (k) { q[k] = state[k]; });
      saveQuoteDraft(q);
      var fields = {};
      fieldIds.forEach(function (id) { var el = $("#" + id); if (el) fields[id] = el.value; });
      radioNames.forEach(function (n) { fields[n] = radioVal(n); });
      boxIds.forEach(function (id) { var el = $("#" + id); if (el) fields[id] = el.checked; });
      store(DETAILS_KEY, { fields: fields, step: state.step, date: state.date, flex: state.flex, slot: state.slot, ref: ref, attempt: attempt, at: Date.now() }, true);
    }
    function restore() {
      var qd = quoteDraft();
      if (qd) QUOTE_FIELDS.forEach(function (k) { if (qd[k] != null) state[k] = qd[k]; });
      var dd = store(DETAILS_KEY, undefined, true);
      if (dd && dd.at && Date.now() - dd.at < DRAFT_DAYS * 86400000) {
        ["step", "date", "flex", "slot"].forEach(function (k) { if (dd[k] != null) state[k] = dd[k]; });
        if (typeof dd.ref === "string" && /^NR-[A-Z0-9]{4}$/.test(dd.ref)) ref = dd.ref;
        if (typeof dd.attempt === "string" && /^[A-Za-z0-9]{20}$/.test(dd.attempt)) attempt = dd.attempt;
        var f = dd.fields || {};
        fieldIds.forEach(function (id) { var el = $("#" + id); if (el && typeof f[id] === "string" && f[id]) el.value = f[id]; });
        radioNames.forEach(function (n) { var i = f[n] && $('input[name="' + n + '"][value="' + String(f[n]).replace(/"/g, "") + '"]', form); if (i) i.checked = true; });
        boxIds.forEach(function (id) { var el = $("#" + id); if (el && f[id] != null) el.checked = !!f[id]; });
      }
      var q = new URLSearchParams(location.search);
      if (q.get("s") && C.services[q.get("s")]) { state.service = q.get("s"); state.step = 1; }
      if (q.get("h") && C.homeTypes[q.get("h")]) state.homeType = q.get("h");
      var bd = parseInt(q.get("bd"), 10), ba = parseInt(q.get("ba"), 10);
      if (bd >= 1) state.beds = bd;
      if (ba >= 1) state.baths = ba;
      // A plan chosen on the plans strip (?f=biweekly) arrives selected.
      if (q.get("f") && C.frequencies[q.get("f")]) state.freq = q.get("f");
      // Extras in the link (?x=pets,oven): a price box always sends x, so the price-box extras (heavy pet hair) follow it
      // exactly and the form charges what the box showed. Other extras in a link are added to any saved ones.
      if (q.has("x")) {
        var xs = (q.get("x") || "").split(",").filter(function (id) { return !!addonById(id); });
        var boxed = C.addons.filter(function (a) { return a.priceBox; }).map(function (a) { return a.id; });
        state.addons = (Array.isArray(state.addons) ? state.addons : []).filter(function (id) { return boxed.indexOf(id) === -1 && xs.indexOf(id) === -1; }).concat(xs);
      }
      // A postal code in the link (?pc=M2N5W9), already taken out of the address bar (LINK_POSTAL), fills the postal field.
      if (LINK_POSTAL) $("#f-postal").value = formatPostal(LINK_POSTAL);
      // Anything saved on the device or typed into the address bar is checked again before it's used.
      if (!C.services[state.service]) state.service = "regular";
      if (!C.homeTypes[state.homeType]) state.homeType = "condo";
      state.beds = Math.min(8, Math.max(1, parseInt(state.beds, 10) || 1));
      state.baths = Math.min(6, Math.max(1, parseInt(state.baths, 10) || 1));
      state.addons = Array.isArray(state.addons) ? state.addons.filter(function (id) { return !!addonById(id); }) : [];
      state.checks = Array.isArray(state.checks) ? state.checks.filter(function (id) { return (C.homeChecks || []).some(function (c) { return c.id === id; }); }) : [];
      if (!C.frequencies[state.freq]) state.freq = "once";
      if (!slotById(state.slot)) state.slot = null;
      state.flex = state.flex === true;
      if (state.date && availableDates().map(iso).indexOf(state.date) === -1) state.date = null;
      state.step = parseInt(state.step, 10) || 1;
      if (state.step > LAST || state.step < 1) state.step = 1;
      // Built for the calendar but no link set: send a request and we'll arrange the earliest suitable time.
      if (calStep && !CAL) state.flex = true;
    }
    function onPostal() {
      var el = $("#f-postal"), out = $("[data-pc-booking]");
      var m = normPostal(el.value).length === 6 ? zoneMessage(zoneFor(el.value)) : null;
      out.className = "pc-result ok";
      out.textContent = m && m.cls === "ok" ? m.text : "";
      renderSummary();
    }
    // booking_started: the first real interaction with the form, not just opening the page.
    function start() {
      if (started) return;
      started = true;
      track("booking_started", { service: state.service, source: /[?&]f=/.test(location.search) ? "plan" : /[?&]s=/.test(location.search) ? "price_box" : "direct" });
    }

    form.addEventListener("change", function (e) {
      var t = e.target;
      start();
      if (t.name === "service") { state.service = t.value; normalizeAddons(true); normalizeSlot(true); }
      if (t.name === "homeType") { state.homeType = t.value; normalizeSlot(true); }
      if (t.name === "freq") state.freq = t.value;
      if (t.name === "slot") { state.slot = t.value; $("[data-slot-note]").textContent = ""; stepError("slot", ""); }
      if (t.name === "date") { state.date = t.value; state.flex = false; stepError("date", ""); }
      if (t.hasAttribute("data-flex")) {
        state.flex = t.checked;
        if (state.flex) state.date = null;
        stepError("date", "");
        // Flexible on the day usually means flexible on the time too: "Any time" is chosen with it, unless a window already is.
        var anyTime = C.timeSlots.filter(function (x) { return x.any; })[0];
        if (state.flex && !state.slot && anyTime) { state.slot = anyTime.id; stepError("slot", ""); }
      }
      if (t.name === "addon") { state.addons = $$('input[name="addon"]:checked:not(:disabled)', form).map(function (i) { return i.value; }); normalizeSlot(true); }
      if (t.name === "check") { state.checks = $$('input[name="check"]:checked', form).map(function (i) { return i.value; }); stepError("quote", ""); }
      sync();
      renderSummary();
      save();
    });
    form.addEventListener("focusout", function (e) {
      if (checks[e.target.id] && e.target.value.trim()) checkField(e.target);
    });
    form.addEventListener("input", function (e) {
      start();
      if (e.target.classList.contains("invalid")) checkField(e.target);
      if ((e.target.id === "f-offers" || e.target.id === "f-email") && $("#f-offers") && $("#f-offers").classList.contains("invalid")) offersCheck();
      if (e.target.id === "f-postal") onPostal();
      else { renderReview(); renderSections(); }
      clearTimeout(form.t);
      form.t = setTimeout(save, 400);
    });
    $("#f-postal").addEventListener("blur", function () { if (normPostal(this.value).length === 6) this.value = formatPostal(this.value); });
    $$("[data-counter]").forEach(function (c) {
      var key = c.getAttribute("data-counter");
      c.addEventListener("click", function (e) {
        var b = e.target.closest("button");
        if (!b) return;
        start();
        state[key] = Math.min(key === "beds" ? 8 : 6, Math.max(1, state[key] + (b.hasAttribute("data-inc") ? 1 : -1)));
        normalizeSlot(true);
        sync(); renderSummary(); save();
      });
    });
    // Edit, from the review: back to the step that holds the detail, with every choice still in place.
    form.addEventListener("click", function (e) {
      var b = e.target.closest("[data-edit-step]");
      if (!b) return;
      var n = +b.getAttribute("data-edit-step");
      if (n !== state.step) showStep(n, false);
      var el = $(b.getAttribute("data-edit-focus"), form);
      reveal(el);
      if (el) { el.focus({ preventScroll: true }); el.scrollIntoView({ block: "center" }); }
      track("review_edit", { step: n });
    });
    $("[data-next]").addEventListener("click", function () {
      start();
      if (!validate(state.step)) return;
      track("booking_step_completed", { step: state.step, service: state.service });
      if (state.step === 1) track("begin_checkout", { service: state.service, value: Math.round(quote().first), currency: C.currency });
      showStep(state.step + 1, true);
    });
    $("[data-prev]").addEventListener("click", function () { showStep(Math.max(1, state.step - 1), true); });
    form.addEventListener("keydown", function (e) {
      if (e.key === "Enter" && e.target.tagName === "INPUT" && state.step < LAST) { e.preventDefault(); $("[data-next]").click(); }
    });
    var sum = $("[data-summary]");
    // Keep whatever has focus (a field, an Edit link, the comparison) clear of the sticky Continue and price bars on phones.
    form.addEventListener("focusin", function (e) {
      var el = e.target;
      if (window.innerWidth >= 960 || el.closest(".step-nav")) return;
      // A tap that focuses a summary or button must not scroll it away before the tap ends, or the tap is lost.
      try { if (!el.matches(":focus-visible")) return; } catch (err) { /* older browsers: keep the guard */ }
      var box = (el.matches("input[type=radio], input[type=checkbox]") && el.closest("label")) || el;
      // The bars' real height: larger text can wrap the buttons onto two rows.
      var bars = $(".step-nav", form).getBoundingClientRect().height + (sumBar ? sumBar.getBoundingClientRect().height : 0) + 16;
      if (box.getBoundingClientRect().bottom > window.innerHeight - Math.max(150, bars)) box.scrollIntoView({ block: "center", behavior: "instant" });
    });
    $("[data-summary-toggle]").addEventListener("click", function () {
      var open = !sum.classList.contains("open");
      sum.classList.toggle("open", open);
      this.setAttribute("aria-expanded", String(open));
    });
    // A shared or public device: clear what's saved here and empty the form.
    $$("[data-clear-details]", form).forEach(function (b) {
      b.addEventListener("click", function () {
        clearDrafts();
        fieldIds.forEach(function (id) { var el = $("#" + id); if (el && el.tagName !== "SELECT") el.value = ""; });
        var acc = $("#f-access"); if (acc) acc.selectedIndex = 0;
        var pk = $("#f-parking"); if (pk) pk.selectedIndex = 0;
        boxIds.forEach(function (id) { var el = $("#" + id); if (el) el.checked = false; });
        radioNames.forEach(function (n) { var first = $('input[name="' + n + '"]', form); if (first) first.checked = true; });
        $$(".invalid", form).forEach(function (el) { fieldError(el, ""); });
        ref = null; attempt = null;
        sync(); renderSummary();
        toast("Your details are cleared from this device.");
      });
    });

    function itemsText(q) {
      var parts = [q.s.name + " (" + homeLine(q) + ") " + money(q.base)];
      q.addons.forEach(function (a) { parts.push(a.name + " +" + money(a.price)); });
      if (q.included.length) parts.push("included: " + q.included.map(function (a) { return a.name.toLowerCase(); }).join(", "));
      if (q.firstDisc > 0) parts.push(q.firstLabel + " " + q.firstPct + "% off −" + money(q.firstDisc));
      parts.push((q.repeat ? "first visit " : "estimated total ") + moneyC(q.first) + (q.tax ? " including HST" : ", no HST charged"));
      if (q.repeat) parts.push("then " + moneyC(q.repeat) + " a visit, " + q.freq.label.toLowerCase());
      if (q.review) parts.push(B.ownerFirstName + " confirms the final price for: " + q.reasons.join(", "));
      return parts.join("; ");
    }
    // Whether this booking goes to the live calendar: an Easy!Appointments clean longer than every band has no service to pick, so it is a request.
    function calendarFor(q) { return CAL && !(EA && eaService(q.hours) === null); }
    // What the customer is told when the page has a calendar but this booking has no day to show.
    function arrangedLine() { return B.ownerFirstName + " arranges a time with you"; }
    function whenText(calOn) {
      if (calOn) return "Picking a time on the calendar";
      if (CAL) return arrangedLine();
      return state.flex ? "Flexible: earliest suitable day" : longDate(state.date);
    }
    // A booked calendar time, shown in Toronto time whatever the visitor's device says.
    function fmtStart(d) {
      return new Intl.DateTimeFormat("en-CA", { weekday: "long", month: "long", day: "numeric", hour: "numeric", minute: "2-digit", timeZone: "America/Toronto" }).format(d);
    }
    function text(r, when) {
      var q = quote(), calOn = calendarFor(q);
      return [(calOn ? "Booking " : "Booking request ") + r, q.s.name + ", " + homeLine(q),
        q.checks.length ? "Home: " + q.checks.map(function (c) { return c.label; }).join(", ") : "",
        q.addons.length ? "Extras: " + q.addons.map(function (a) { return a.name; }).join(", ") : "",
        "When: " + (when || (CAL && !calOn ? arrangedLine() : whenLine())),
        q.repeat ? "Plan: " + q.freq.label : "",
        "Estimate: " + moneyC(q.first) + (q.repeat ? ", then " + moneyC(q.repeat) + "/visit" : ""),
        "Name: " + val("f-name"), "Phone: " + val("f-phone"),
        "Address: " + val("f-address") + ", " + formatPostal(val("f-postal")),
        "Getting in: " + val("f-access") + buildingText(), "Products: " + radioVal("products"),
        val("f-referrer") ? "Referred by: " + val("f-referrer") : "",
        val("f-notes") ? "Notes: " + val("f-notes") : ""].filter(Boolean).join("\n");
    }
    function mailHref(subject, body) { return "mailto:" + B.email + "?subject=" + encodeURIComponent(subject) + (body ? "&body=" + encodeURIComponent(body) : ""); }
    var last = null;
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      if ($("[data-submit]").disabled) return;
      if (!validate(LAST)) return;
      if (!ref) ref = newRef("NR");
      if (!attempt) attempt = newAttempt();
      save();
      var r = ref, q = quote(), slot = slotById(state.slot), z = q.zone;
      var calOn = calendarFor(q);
      var when = whenText(calOn);
      var btn = $("[data-submit]"), btnLabel = btn.innerHTML;
      btn.disabled = true; btn.textContent = "Sending…";
      var email = val("f-email"), firstName = val("f-name").split(/\s+/)[0];
      var plain = q.s.name + ", " + homeLine(q) + "; " + (CAL ? when : whenLine()) + "; estimate " + moneyC(q.first) + (q.repeat ? ", then " + moneyC(q.repeat) + " " + q.freq.label.toLowerCase() : "");
      send({
        _subject: (calOn ? "New booking " : "New booking request ") + r + ": " + q.s.name + ", " + when,
        _template: "table", _captcha: "false", _replyto: email || undefined,
        // Best effort only: FormSubmit documents its auto-reply as unsupported for forms sent like this one,
        // so the site never promises it. Mann's own reply is the customer's confirmation and written copy.
        _autoresponse: email ? autoReply(calOn ? (C.emails || {}).bookingCal : (C.emails || {}).booking, { name: firstName, ref: r, summary: plain, items: itemsText(q), reply: B.replyPromise, phone: B.phoneDisplay,
          notice: C.policies.cancelNoticeHours, lateFee: C.policies.lateCancelFee, terms: C.siteUrl + "/policies/", guarantee: guaranteeText(), calendar: calHome(), calendarNote: calNote() }) : undefined,
        _honey: $('[name="_honey"]', form).value,
        "Reference": r,
        "Status": calOn ? "Details sent; the customer picks a time on the calendar next" : "Request: not confirmed until Mann agrees the day, window and price",
        "Service": q.s.name, "Home": homeLine(q),
        "Home notes": q.checks.map(function (c) { return c.label; }).join(", ") || "None",
        "Extras": q.addons.map(function (a) { return a.name + " +" + money(a.price); }).join(", ") || "None",
        "Included in this service": q.included.map(function (a) { return a.name; }).join(", ") || "None",
        "Plan": q.freq ? q.freq.label : "One time",
        "Preferred day": when,
        "Preferred arrival window": calOn ? "" : slot ? (slot.any ? "Any time" : slot.label + " (" + slot.time + ")") : "",
        "Estimate, first visit": moneyC(q.first) + (q.firstDisc > 0 ? " (" + q.firstLabel + " " + q.firstPct + "% off −" + money(q.firstDisc) + ")" : ""),
        "Estimate, repeat visits": q.repeat ? moneyC(q.repeat) : "n/a",
        "HST": q.tax ? moneyC(q.firstTax) + " on the first visit" : "Not charged",
        "Price to confirm": q.review ? "Yes: " + q.reasons.join(", ") : "No",
        "Estimated time": "about " + q.hours + " hours with " + cleanersText(),
        "Pricing version": C.pricingVersion || "",
        "Name": val("f-name"), "Phone": val("f-phone"), email: email || "not given",
        "Address": val("f-address"), "Postal code": formatPostal(val("f-postal")) + (z && z.area ? " (" + z.area + ")" : ""),
        "Getting in": val("f-access") + buildingText(), "Pets": radioVal("pets"), "Products": radioVal("products"),
        "Referred by": val("f-referrer") || "None",
        "Found us via": $("#f-found") ? (val("f-found") || "Not said") : undefined,
        "Notes": val("f-notes") || "None", "Confirm by": radioVal("contactPref"),
        "Offers emails": $("#f-offers") ? ($("#f-offers").checked ? 'Yes (ticked: "' + offersWording() + '")' : "No") : undefined
      }, "booking", { ref: r, attempt: attempt }).then(function (res) {
        // The sheet may have issued a different reference (if this one was taken): show the one it saved.
        if (res && res.reference) r = res.reference;
        // found_via is one of the fixed answers in config.booking.foundVia, never anything typed.
        track("generate_lead", { form: "booking", service: state.service, value: Math.round(q.first), currency: C.currency, found_via: val("f-found") || "not_said" }, true);
        last = { ref: r, date: state.flex || calOn ? null : state.date, slot: slot, hours: q.hours, service: q.s.name, address: val("f-address") };
        var info = { r: r, q: q, slot: slot, email: email, firstName: firstName, skipped: !!(res && res.skipped), arranged: CAL && !calOn,
          how: { Text: "text", WhatsApp: "message", Call: "call", Email: "email" }[radioVal("contactPref")] || "text" };
        form.hidden = true;
        if (calOn && !info.skipped) (EA ? showEaCalendar : showCalendar)(info);
        else showDone(info, false, null);
        // The request is in: personal details leave this device. The home choices stay, for booking again.
        ref = null; attempt = null;
        store(DETAILS_KEY, null, true);
      }).catch(function () {
        track("request_not_confirmed", { service: state.service });
        var err = $("[data-form-error]");
        err.innerHTML = "We couldn't confirm that your request reached us. Please " + (B.phone ? "<a href=\"sms:" + B.phone + "?&body=" + encodeURIComponent(text(r)) + "\">text it to us</a> or " : "") +
          "<a href=\"" + mailHref("Booking request " + r, text(r)) + "\">email it</a>, with your details filled in. Or try again: it keeps the same reference, " + esc(r) + ", so if both reach us, " + esc(B.ownerFirstName) + " will match them up as one request.";
        err.hidden = false;
      }).then(function () { btn.disabled = false; btn.innerHTML = btnLabel; });
    });

    function showDone(info, booked, start) {
      var q = info.q, slot = info.slot;
      var when = booked ? (start ? fmtStart(start) : "The time you picked (see your Cal.com email)") : info.arranged ? arrangedLine() : whenLine();
      $("[data-progress]").hidden = true;
      $("[data-summary]").hidden = true;
      $(".book-head h1").textContent = booked ? "You're booked" : "Request received";
      $(".book-sub").hidden = true;
      $("[data-done-label]").textContent = booked ? "Booking confirmed" : "Request received · not confirmed yet";
      $("[data-ref]").textContent = info.r;
      var rows = [
        ["Status", booked ? "Confirmed for the time you picked." : "Waiting for " + B.ownerFirstName + " to confirm. Your time is held only once " + B.ownerFirstName + " confirms it with you."],
        [booked ? "When" : "You asked for", when],
        ["Where", val("f-address") + ", " + formatPostal(val("f-postal"))],
        ["Service", q.s.name + " · " + homeLine(q) + (q.addons.length ? ". Extras: " + q.addons.map(function (a) { return a.name.toLowerCase(); }).join(", ") : "")],
        val("f-referrer") ? ["Referred by", val("f-referrer") + ". We'll credit them once your clean is done and paid."] : null,
        ["Estimate", priceText(q) + " Paid after the clean."],
        ["Changes", (booked ? "Use the links in your Cal.com email. " : "") + "Free up to " + C.policies.cancelNoticeHours + " hours before your " + (booked ? "booking" : "arrival window") + ". Later changes may cost " + C.policies.lateCancelFee + "."],
        ["Guarantee", guaranteeText()]
      ];
      $("[data-done-list]").innerHTML = rows.filter(Boolean).map(function (x) { return "<div><dt>" + esc(x[0]) + "</dt><dd>" + esc(x[1]) + "</dd></div>"; }).join("");
      if (info.skipped) {
        setHeading($("[data-done-title]"), "Preview only.");
        $("[data-done-text]").textContent = "This preview doesn't send bookings. On the live site, " + B.ownerFirstName + " receives this request by email.";
      } else if (booked) {
        setHeading($("[data-done-title]"), "You're booked, " + info.firstName + ".");
        var at = start ? fmtStart(start) : "";
        $("[data-done-text]").textContent = (at ? at + (/\.$/.test(at) ? " " : ". ") : "") + "Cal.com emails your confirmation with links to reschedule or cancel. " +
          B.ownerFirstName + " will " + info.how + " you " + B.replyPromise + " to go over the details. Nothing to pay until after your clean.";
      } else {
        setHeading($("[data-done-title]"), "Thank you, " + info.firstName + ".");
        $("[data-done-text]").textContent = B.ownerFirstName + " has your request and will " + info.how + " you " + B.replyPromise + " to agree your day, arrival window and final price. Nothing to pay until after your clean.";
      }
      var msg = text(info.r, booked ? when : null);
      var smsb = $("[data-sms-booking]");
      if (smsb) smsb.href = "sms:" + B.phone + "?&body=" + encodeURIComponent(msg);
      var wab = $("[data-wa-booking]");
      if (wab) wab.href = waHref(msg);
      var chg = $("[data-change-mail]");
      if (chg) chg.href = mailHref((booked ? "Change to booking " : "Change to booking request ") + info.r, "Reference: " + info.r + "\nWhat I'd like to change: ");
      // A calendar booking already comes with its own calendar invite; a flexible request has no time to save yet.
      $("[data-ics]").hidden = PREVIEW || booked || !last.date || !last.slot || !!last.slot.any;
      var done = $("[data-done]");
      done.hidden = false;
      done.focus();
      window.scrollTo({ top: 0, behavior: "smooth" });
    }

    // Cal.com's standard embed loader, in this file's ES5 style. It queues calls until embed.js arrives.
    function loadCal() {
      if (window.Cal) return;
      var d = document, push = function (a, ar) { a.q.push(ar); };
      window.Cal = function () {
        var cal = window.Cal, ar = arguments;
        if (!cal.loaded) { cal.ns = {}; cal.q = cal.q || []; d.head.appendChild(d.createElement("script")).src = "https://app.cal.com/embed/embed.js"; cal.loaded = true; }
        if (ar[0] === "init") {
          var api = function () { push(api, arguments); }, ns = ar[1];
          api.q = api.q || [];
          if (typeof ns === "string") { cal.ns[ns] = cal.ns[ns] || api; push(cal.ns[ns], ar); push(cal, ["initNamespace", ns]); } else push(cal, ar);
          return;
        }
        push(cal, ar);
      };
    }
    // Everything the customer already typed, so Cal.com's form is filled in and the slot is the right length.
    function calConfig(info) {
      var q = info.q, digits = val("f-phone").replace(/\D/g, "").slice(-10);
      var notes = [
        "Booking " + info.r + ": " + q.s.name + ", " + homeLine(q),
        q.checks.length ? "Home: " + q.checks.map(function (c) { return c.label; }).join(", ") : "",
        q.addons.length ? "Extras: " + q.addons.map(function (a) { return a.name; }).join(", ") : "",
        q.repeat ? "Plan: " + q.freq.label : "",
        "Estimate: " + moneyC(q.first) + (q.repeat ? ", then " + moneyC(q.repeat) + "/visit" : "") + ", about " + q.hours + " hours",
        "Address: " + val("f-address") + ", " + formatPostal(val("f-postal")),
        "Getting in: " + val("f-access") + buildingText() + ". Pets: " + (radioVal("pets") || "No pets") + ". Products: " + radioVal("products"),
        val("f-referrer") ? "Referred by: " + val("f-referrer") : "",
        val("f-notes") ? "Notes: " + val("f-notes") : ""
      ].filter(Boolean).join("\n");
      var cfg = { name: val("f-name"), notes: notes, attendeePhoneNumber: "+1" + digits, "metadata[ref]": info.r,
        duration: String(Math.min(480, Math.max(60, Math.ceil(q.hours) * 60))), layout: "month_view", theme: isDark() ? "dark" : "light" };
      if (info.email) cfg.email = info.email;
      return cfg;
    }
    function showCalendar(info) {
      var cfg = calConfig(info);
      $(".book-head h1").textContent = "Almost booked";
      $(".book-sub").hidden = true;
      markDots(3);
      $("[data-cal-link]").href = "https://cal.com/" + calPath + "?" + Object.keys(cfg).map(function (k) { return encodeURIComponent(k) + "=" + encodeURIComponent(cfg[k]); }).join("&");
      calStep.hidden = false;
      calStep.focus();
      window.scrollTo({ top: 0, behavior: "smooth" });
      var booked = false;
      function onBooked(e) {
        if (booked) return;
        booked = true;
        var d = (e && e.detail && e.detail.data) || {};
        var start = d.startTime || (d.booking && d.booking.startTime) || d.date;
        track("booking_scheduled", { service: state.service, value: Math.round(info.q.first), currency: C.currency });
        calStep.hidden = true;
        showDone(info, true, start && !isNaN(new Date(start)) ? new Date(start) : null);
      }
      loadCal();
      window.Cal("init", { origin: "https://app.cal.com" });
      window.Cal("inline", { elementOrSelector: $("[data-cal-embed]"), calLink: calPath, config: cfg });
      window.Cal("ui", { theme: isDark() ? "dark" : "light", layout: "month_view", hideEventTypeDetails: false, cssVarsPerTheme: { light: { "cal-brand": "#0A2D5C" }, dark: { "cal-brand": "#6FC3E0" } } });
      window.Cal("on", { action: "bookingSuccessfulV2", callback: onBooked });
      window.Cal("on", { action: "bookingSuccessful", callback: onBooked });
      setTimeout(function () { if (!booked && !$("[data-cal-embed] iframe")) $("[data-cal-fail]").hidden = false; }, 10000);
    }
    // The Easy!Appointments service for a clean this long: the first band that is long enough, or null when none is.
    function eaService(hours) {
      var list = C.booking.easyAppointments.services || [];
      for (var i = 0; i < list.length; i++) if (list[i].upToHours >= hours) return list[i].id;
      return null;
    }
    // The calendar's own booking page with the service chosen and the customer's details filled in.
    function eaLink(info, id) {
      var ea = C.booking.easyAppointments, words = val("f-name").split(/\s+/), provider = String(ea.provider == null ? "" : ea.provider).trim();
      var pairs = [["service", id]];
      if (provider) pairs.push(["provider", provider]);
      pairs.push(["first_name", words[0]]);
      if (words.length > 1) pairs.push(["last_name", words.slice(1).join(" ")]);
      if (info.email) pairs.push(["email", info.email]);
      pairs.push(["phone", val("f-phone")], ["address", val("f-address")], ["zip", formatPostal(val("f-postal"))]);
      // An apostrophe is written %27 too, the way a browser writes the address, so the frame and the new-tab link read the same everywhere.
      return eaUrl + (eaUrl.indexOf("?") > -1 ? "&" : "?") + pairs.map(function (kv) { return kv[0] + "=" + encodeURIComponent(kv[1]).replace(/'/g, "%27"); }).join("&");
    }
    function showEaCalendar(info) {
      var id = eaService(info.q.hours);
      if (id === null) { showDone(info, false, null); return; }
      var href = eaLink(info, id), frame = document.createElement("iframe"), loaded = false, ref = $("[data-cal-ref]");
      $(".book-head h1").textContent = "Almost booked";
      $(".book-sub").hidden = true;
      markDots(3);
      if (ref) ref.textContent = info.r;
      $("[data-cal-link]").href = href;
      frame.title = "Booking calendar";
      frame.addEventListener("load", function () { loaded = true; });
      frame.src = href;
      $("[data-cal-embed]").appendChild(frame);
      calStep.hidden = false;
      calStep.focus();
      window.scrollTo({ top: 0, behavior: "smooth" });
      track("calendar_shown", { service: state.service, value: Math.round(info.q.first), currency: C.currency });
      setTimeout(function () { if (!loaded) $("[data-cal-fail]").hidden = false; }, 10000);
    }

    $("[data-ics]").addEventListener("click", function () {
      if (!last || !last.date || !last.slot || last.slot.any) return;
      var pad = function (n) { return String(n).padStart(2, "0"); };
      var start = last.slot.start || 9, d = last.date.replace(/-/g, "");
      var ics = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Nest & Rest Cleaning//Booking//EN", "BEGIN:VEVENT",
        "UID:" + last.ref + "@nestandrestcleaning", "DTSTAMP:" + new Date().toISOString().replace(/[-:]/g, "").split(".")[0] + "Z",
        "DTSTART;TZID=America/Toronto:" + d + "T" + pad(start) + "0000",
        "DTEND;TZID=America/Toronto:" + d + "T" + pad(Math.min(23, start + Math.ceil(last.hours + 3))) + "0000",
        "SUMMARY:Nest & Rest: " + last.service + " (requested, not confirmed yet)", "LOCATION:" + last.address.replace(/[,;]/g, "\\$&"),
        "DESCRIPTION:Booking request " + last.ref + ". Not confirmed until " + B.ownerFirstName + " agrees the time with you. " + (B.phone ? B.phoneDisplay : B.email), "STATUS:TENTATIVE", "END:VEVENT", "END:VCALENDAR"].join("\r\n");
      var a = document.createElement("a");
      a.href = URL.createObjectURL(new Blob([ics], { type: "text/calendar" }));
      a.download = "nest-and-rest-" + last.ref + ".ics";
      document.body.appendChild(a); a.click();
      setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 500);
    });

    restore();
    var qs = new URLSearchParams(location.search);
    // Arriving from a price box: its choices sit in one card with Edit, so nothing looks asked twice.
    if (picked && homeFields && qs.get("s") && qs.get("h")) {
      picked.hidden = false;
      homeFields.hidden = true;
      $("[data-picked-edit]", picked).addEventListener("click", function () { showHomeFields(true); });
    }
    // Arriving from a plan: say it's selected, and where to change it.
    var planNote = $("[data-plan-note]"), fr = C.frequencies[qs.get("f")];
    if (planNote && fr && C.services[state.service].recurring) {
      $("[data-plan-note-text]", planNote).innerHTML = "<strong>" + esc(fr.label) + "</strong> selected" + (fr.discount ? ", " + fr.discount + "% off every visit" : "") +
        ". Add your home below for your price. You can change the plan " + (CAL ? "below." : "on the next step.");
      planNote.hidden = false;
    }
    // A saved draft or an old link can't carry an extra this service includes or doesn't offer.
    normalizeAddons(true);
    normalizeSlot(false);
    sync();
    onPostal();
    renderSummary();
    showStep(state.step, false);
  }

  /* ---------- Light and dark mode ---------- */
  // The site opens in light mode; the header button switches to dark, and the choice is remembered.
  function isDark() {
    return document.documentElement.getAttribute("data-theme") === "dark";
  }
  function bindTheme() {
    var meta = $('meta[name="theme-color"]');
    function paint() {
      var dark = isDark();
      $$("[data-theme-toggle]").forEach(function (b) { b.setAttribute("aria-pressed", String(dark)); });
      if (meta) meta.setAttribute("content", dark ? "#0E1A2B" : "#FFFFFF");
    }
    $$("[data-theme-toggle]").forEach(function (b) {
      b.addEventListener("click", function () {
        var next = isDark() ? "light" : "dark";
        document.documentElement.setAttribute("data-theme", next);
        try { localStorage.setItem("nr-theme", next); } catch (e) { /* the choice lasts for this page only */ }
        paint();
        track("theme_toggle", { theme: next });
      });
    });
    paint();
  }

  /* ---------- Announcement bar and floating header ---------- */
  function bindAnnounce() {
    var bar = $("[data-announce]");
    if (!bar) return;
    $("[data-announce-close]", bar).addEventListener("click", function () {
      bar.hidden = true;
      try { localStorage.setItem("nr-announce", bar.getAttribute("data-key")); } catch (e) { /* the bar simply returns next visit */ }
    });
    var items = $$("[data-announce-msgs] > span", bar);
    if (items.length < 2 || (window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches)) return;
    var i = 0, paused = false;
    ["mouseenter", "focusin"].forEach(function (ev) { bar.addEventListener(ev, function () { paused = true; }); });
    ["mouseleave", "focusout"].forEach(function (ev) { bar.addEventListener(ev, function () { paused = false; }); });
    setInterval(function () {
      if (paused || bar.hidden || document.hidden) return;
      items[i].classList.remove("is-on");
      i = (i + 1) % items.length;
      items[i].classList.add("is-on");
    }, 5000);
  }
  function bindHeader() {
    var hdr = $(".site-header");
    if (!hdr) return;
    var onScroll = function () { hdr.classList.toggle("is-scrolled", window.scrollY > 24); };
    window.addEventListener("scroll", onScroll, { passive: true });
    onScroll();
  }

  /* ---------- Inline field errors ---------- */
  function fieldError(el, msg) {
    var id = "err-" + el.id;
    var box = document.getElementById(id);
    if (!box) {
      box = document.createElement("small");
      box.className = "field-error";
      box.id = id;
      box.setAttribute("aria-live", "polite");
      var anchor = el.closest(".select-wrap, .pc-row, .check") || el;
      anchor.insertAdjacentElement("afterend", box);
    }
    box.textContent = msg || "";
    box.hidden = !msg;
    el.classList.toggle("invalid", !!msg);
    if (msg) { el.setAttribute("aria-invalid", "true"); el.setAttribute("aria-describedby", id); }
    else { el.removeAttribute("aria-invalid"); el.removeAttribute("aria-describedby"); }
  }

  /* ---------- Delivery ---------- */
  // Long text cut at the last whole word, ending in "…".
  function shortenAtWord(text, max) {
    text = String(text || "").trim();
    if (text.length <= max) return text;
    var cut = text.slice(0, max + 1), at = cut.lastIndexOf(" ");
    return (at > 0 ? cut.slice(0, at) : text.slice(0, max)).trim() + "…";
  }
  function phoneOk(v) { var d = String(v).replace(/\D/g, ""); return d.length === 10 || (d.length === 11 && d[0] === "1"); }
  function emailOk(v) { return !v || /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v); }
  // A request's reference (NR-XXXX, or GIFT-XXXX for gift cards) and attempt ID. Both stay the same across retries
  // of one request, so the Google Sheet saves it once however many times it arrives.
  function newRef(prefix) { var c = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789", s = ""; for (var i = 0; i < 4; i++) s += c[Math.floor(Math.random() * c.length)]; return prefix + "-" + s; }
  function newAttempt() {
    var c = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789", n = new Uint8Array(20), s = "";
    if (window.crypto && crypto.getRandomValues) crypto.getRandomValues(n); else for (var j = 0; j < 20; j++) n[j] = Math.floor(Math.random() * 256);
    for (var i = 0; i < 20; i++) s += c[n[i] % c.length];
    return s;
  }
  function newIds(prefix) { return { ref: newRef(prefix), attempt: newAttempt() }; }
  // Only an explicit success counts as sent. An empty, unreadable or unexpected reply is treated as a failure,
  // so the customer is never told "sent" without that confirmation.
  // form: booking | quote | gift | review | pricetext | change | waitlist. ids: { ref, attempt }, kept by the form until a success.
  function send(data, form, ids) {
    if (PREVIEW || !C.delivery || C.delivery.provider === "none") return Promise.resolve({ skipped: true });
    if (C.delivery.provider === "sheet" || C.delivery.provider === "webhook") return sendRecord(data, form, ids || newIds("NR"), C.delivery.provider);
    return fetch(C.delivery.endpoint, {
      method: "POST", headers: { "Content-Type": "application/json", Accept: "application/json" }, body: JSON.stringify(data)
    }).then(function (r) {
      return r.text().then(function (t) {
        var j = null;
        try { j = JSON.parse(t); } catch (e) { /* not JSON: handled below */ }
        if (!r.ok || !j || String(j.success) !== "true") throw new Error((j && j.message) || "Not confirmed");
        return j;
      });
    });
  }
  // One request, as a record, to the Google Sheet script (tools/sheet/Code.gs) or to the n8n webhook. Both answer { ok: true, reference }.
  // The sheet gets a plain-text body, which keeps this a "simple" request: the browser sends it without the preflight Google's script can't answer.
  // n8n answers the preflight, so it gets JSON headers. No receipt text goes with it: the workflow writes its own fixed wording, so the website's forms can't be used to send someone's own words from Mann's Gmail.
  // Saved only when the reply says ok and gives a reference.
  function sendRecord(data, form, ids, kind) {
    var fields = {}, hook = kind === "webhook";
    Object.keys(data).forEach(function (k) {
      if (k[0] !== "_" && k !== "email" && k !== "Reference" && k !== "Status" && data[k] !== undefined) fields[k] = data[k];
    });
    var payload = { form: form, reference: ids.ref, attempt: ids.attempt, honey: data._honey || "", email: data._replyto || "", fields: fields };
    var headers = hook ? { "Content-Type": "application/json", Accept: "application/json" } : { "Content-Type": "text/plain;charset=utf-8" };
    return fetch(C.delivery.endpoint, { method: "POST", headers: headers, body: JSON.stringify(payload) }).then(function (r) {
      return r.text().then(function (t) {
        var j = null;
        try { j = JSON.parse(t); } catch (e) { /* not JSON: handled below */ }
        if (!r.ok || !j || j.ok !== true || typeof j.reference !== "string" || !j.reference) throw new Error((j && j.error) || "Not confirmed");
        return j;
      });
    });
  }

  /* ---------- Quote forms ---------- */
  function bindQuote() {
    var form = $("[data-quote-form]");
    if (!form) return;
    var name = form.getAttribute("data-quote-name"), qIds = null;
    // Arriving from the booking form (a home over about 3,000 sq ft): what the customer already told us is filled in.
    // Only on that route, only within 30 minutes, and the handoff is deleted once read.
    if (new URLSearchParams(location.search).get("from") === "booking") {
      var h = store(HANDOFF_KEY, undefined, true);
      store(HANDOFF_KEY, null, true);
      if (h && h.at && Date.now() - h.at <= HANDOFF_MS) {
        var pc = $("#q-postal", form), fq = $("#q-frequency", form), nb = $("#q-notes", form);
        if (pc && h.postal && !pc.value) pc.value = String(h.postal).slice(0, 7);
        if (fq && $$("option", fq).some(function (o) { return o.value === h.often; })) fq.value = h.often;
        if (nb && !nb.value) nb.value = ("From the booking form: " + h.service + ", " + h.home + (h.checks && h.checks.length ? ". Home: " + h.checks.join(", ") : "") +
          (h.extras && h.extras.length ? ". Extras: " + h.extras.join(", ") : "") + ".").slice(0, 600);
      }
    }
    function qCheck(el) {
      var v = el.value.trim(), m = "";
      if (el.hasAttribute("data-required") && v.length < 2) m = "Add your " + el.name.toLowerCase() + ".";
      if (el.hasAttribute("data-phone") && !phoneOk(v)) m = "Enter a 10-digit phone number, like 647 555 0123.";
      if (el.hasAttribute("data-email") && !emailOk(v)) m = "Check your email address, or leave it blank.";
      if (el.hasAttribute("data-postal")) {
        if (!fullPostalOk(v)) m = "Enter a full postal code, like M1B 2K3.";
        else if (!(zoneFor(v) || {}).area) m = "We clean in Scarborough and North York only. If you're close by, " + REACH + ".";
      }
      fieldError(el, m);
      return !m;
    }
    var checked = "[data-required], [data-phone], [data-email], [data-postal]";
    form.addEventListener("focusout", function (e) { if (e.target.matches(checked) && e.target.value.trim()) qCheck(e.target); });
    form.addEventListener("input", function (e) { if (e.target.classList.contains("invalid")) qCheck(e.target); });
    var err = $("[data-q-error]", form);
    var submitBtn = $('button[type="submit"]', form), submitLabel = submitBtn.innerHTML;
    // Checks every field in scope (the whole form, or one step); says what to fix and puts the cursor on the first.
    function qValid(scope) {
      var first = null;
      $$(checked, scope).forEach(function (el) { if (!qCheck(el) && !first) first = el; });
      if (first) { err.textContent = "Please fix the highlighted fields."; err.hidden = false; first.focus(); return false; }
      err.hidden = true;
      return true;
    }
    // Two steps (the host form): one shows at a time, under its progress. Answers stay in the form while you move between
    // the steps, and the browser's Back button returns to the first step instead of leaving the page. Nothing is stored.
    var steps = form.hasAttribute("data-steps") ? $$("[data-q-step]", form) : [], step = 1;
    function showStep(n, focus) {
      step = n;
      steps.forEach(function (fs, i) { fs.hidden = i + 1 !== n; });
      $$("[data-q-dot]", form).forEach(function (li) {
        var k = +li.getAttribute("data-q-dot");
        li.classList.toggle("is-done", k < n);
        if (k === n) li.setAttribute("aria-current", "step"); else li.removeAttribute("aria-current");
      });
      $("[data-q-next]", form).hidden = n !== 1;
      $("[data-q-back]", form).hidden = n === 1;
      submitBtn.hidden = n === 1;
      err.hidden = true;
      if (focus) $(".q-step-title", steps[n - 1]).focus();
    }
    if (steps.length) {
      showStep(1);
      $("[data-q-next]", form).addEventListener("click", function () {
        if (!qValid(steps[0])) return;
        try { history.pushState({ nrQuoteStep: 2 }, ""); } catch (e) { /* history off: the Back button still works */ }
        showStep(2, true);
      });
      $("[data-q-back]", form).addEventListener("click", function () {
        if (history.state && history.state.nrQuoteStep === 2) history.back();
        else showStep(1, true);
      });
      window.addEventListener("popstate", function () {
        if (form.hidden) return;
        var want = history.state && history.state.nrQuoteStep === 2 ? 2 : 1;
        if (want !== step) showStep(want, true);
      });
    }
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      // Enter on the first step moves on, like Next.
      if (steps.length && step === 1) { $("[data-q-next]", form).click(); return; }
      if (steps.length && !qValid(steps[0])) { showStep(1); qValid(steps[0]); return; }
      if (!qValid(form)) return;
      var data = { _subject: "New quote request: " + name, _template: "table", _captcha: "false", "Service": name };
      $$("input, select, textarea", form).forEach(function (el) {
        if (el.name === "_honey") data._honey = el.value;
        // A dropdown left on "Choose one" is sent as such, never as the first option.
        else if (el.name) data[el.name] = el.tagName === "SELECT" && !el.value ? "Not chosen" : el.value.trim() || "—";
      });
      if (data.Email && data.Email !== "—") {
        data._replyto = data.email = data.Email;
        data._autoresponse = autoReply((C.emails || {}).quote, { name: String(data.Name).split(/\s+/)[0], reply: form.getAttribute("data-reply-time"), phone: B.phoneDisplay });
      }
      delete data.Email;
      var btn = submitBtn;
      btn.disabled = true; btn.textContent = "Sending…";
      qIds = qIds || newIds("NR");
      send(data, "quote", qIds).then(function (res) {
        qIds = null;
        track("generate_lead", { form: "quote", service: name }, true);
        form.hidden = true;
        var done = $("[data-quote-done]");
        if (res && res.skipped) {
          $("[data-qd-title]").textContent = "Preview only.";
          $("[data-qd-text]").textContent = "On the live site, " + B.ownerFirstName + " receives this quote request by email.";
        } else {
          $("[data-qd-title]").textContent = "Thank you, " + String(data.Name).split(/\s+/)[0] + ".";
          $("[data-qd-text]").textContent = B.ownerFirstName + " will reply " + form.getAttribute("data-reply-time") + ". Questions in the meantime? " + (B.phone ? "Call or text " + B.phoneDisplay : "Email " + B.email) + ".";
        }
        done.hidden = false;
        done.focus();
      }).catch(function () {
        var body = Object.keys(data).filter(function (k) { return k[0] !== "_"; }).map(function (k) { return k + ": " + data[k]; }).join("\n");
        err.innerHTML = "We couldn't send that online. Please <a href=\"mailto:" + B.email + "?subject=" + encodeURIComponent("Quote request: " + name) +
          "&body=" + encodeURIComponent(body) + "\">email it to us</a>" + (B.phone ? " or call " + esc(B.phoneDisplay) : "") + ".";
        err.hidden = false;
      }).then(function () { btn.disabled = false; btn.innerHTML = submitLabel; });
    });
  }

  /* ---------- Waitlist (the 3D home page, while opening soon) ---------- */
  // Name, postal area and email, sent the same way as every other form. Nothing is kept in the browser, and analytics
  // only learns that someone joined and whether they're in the service area.
  function bindWaitlist() {
    var form = $("[data-waitlist-form]");
    if (!form) return;
    var n = $("#wn", form), pc = $("#wp", form), em = $("#we", form), btn = $('button[type="submit"]', form), label = btn.textContent;
    var err = $("[data-w-error]", form), done = $("[data-w-done]"), ids = null;
    function check(el) {
      var v = el.value.trim(), m = "";
      if (el === n && !v) m = "Add your first name.";
      if (el === pc && !zoneFor(v)) m = "Enter a postal code like M1B 2K3.";
      if (el === em && (!v || !emailOk(v))) m = "Enter an email like name@example.com.";
      fieldError(el, m);
      return !m;
    }
    form.addEventListener("input", function (e) { if (e.target.classList.contains("invalid")) check(e.target); });
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      if (btn.disabled) return;
      var bad = [n, pc, em].filter(function (el) { return !check(el); })[0];
      if (bad) { bad.focus(); return; }
      var z = zoneFor(pc.value), name = n.value.trim(), mail = em.value.trim();
      var data = { _subject: "Waitlist: " + name + ", " + z.fsa, _template: "table", _captcha: "false", _replyto: mail, _honey: $('[name="_honey"]', form).value,
        "Name": name, "Email address": mail, "Postal code": pc.value.trim().toUpperCase(), "Area": z.area || "Outside Scarborough and North York",
        "Agreed to": "One email when bookings open, asked for on the home page" };
      ids = ids || newIds("WAIT");
      err.hidden = true; btn.disabled = true; btn.textContent = "Sending…";
      send(data, "waitlist", ids).then(function (res) {
        ids = null;
        track("generate_lead", { form: "waitlist", area: z.area || "outside" }, true);
        done.innerHTML = "<b>" + (res && res.skipped ? "Preview only." : "You’re on the list, " + esc(name) + ".") + "</b>" +
          (z.area ? "I’ll email you when bookings open." : esc(z.fsa) + " is outside Scarborough and North York, where I clean for now. I’ll email you if that changes.");
        form.hidden = true; done.hidden = false; done.focus({ preventScroll: true });
      }).catch(function () {
        err.innerHTML = 'That didn’t send. Please <a href="mailto:' + B.email + "?subject=" + encodeURIComponent("Waitlist: " + z.fsa) +
          "&body=" + encodeURIComponent("Hi " + B.ownerFirstName + ", please email me when bookings open.\n\nName: " + name + "\nPostal code: " + pc.value.trim().toUpperCase()) + '">email me instead</a>.';
        err.hidden = false;
      }).then(function () { btn.disabled = false; btn.textContent = label; });
    });
  }

  /* ---------- Change or cancel a booking (help page) ---------- */
  // A request, not a change: the booking stays as it is until Mann confirms. Asks for the reference, the change and one
  // way to reply (the field for the chosen way only), and sends just those. Nothing is kept in the browser.
  function changeRef(v) {
    var s = String(v || "").toUpperCase().replace(/[\s.]/g, "");
    var m = s.match(/^(?:NR-?)?([A-Z0-9]{4,10})$/);
    return m ? "NR-" + m[1] : "";
  }
  function bindChange() {
    var form = $("[data-change-form]");
    if (!form) return;
    var err = $("[data-c-error]", form), ids = null;
    var phoneBox = $("[data-c-phone]", form), emailBox = $("[data-c-email]", form);
    var phone = $("#c-phone", form), email = $("#c-email", form), ref = $("#c-ref", form), change = $("#c-change", form);
    function val(name) { var r = $('input[name="' + name + '"]:checked', form); return r ? r.value : ""; }
    function syncReply() {
      var byEmail = val("Reply by") === "Email";
      phoneBox.hidden = byEmail; emailBox.hidden = !byEmail;
      fieldError(byEmail ? phone : email, "");
    }
    function syncWhat() {
      change.placeholder = val("Request") === "Cancel" ? "e.g. Please cancel my clean on Saturday" : val("Request") === "Change the day or time" ? "e.g. Move it to Saturday afternoon" : "e.g. Add inside the oven";
    }
    form.addEventListener("change", function (e) { if (e.target.name === "Reply by") syncReply(); if (e.target.name === "Request") syncWhat(); });
    syncReply(); syncWhat();
    function check(el) {
      var v = el.value.trim(), m = "";
      if (el === ref && !changeRef(v)) m = "Enter your booking reference, like NR-7K2P. It's in your confirmation.";
      if (el.id === "c-name" && v.length < 2) m = "Add your name.";
      if (el === change && v.length < 3 && val("Request") !== "Cancel") m = "Tell " + B.ownerFirstName + " the change you'd like.";
      if (el === phone && !phoneOk(v)) m = "Enter a 10-digit mobile number, like 647 555 0123.";
      if (el === email && (!v || !emailOk(v))) m = "Enter your email address, like name@example.com.";
      fieldError(el, m);
      return !m;
    }
    function fields() { return [ref, $("#c-name", form), change, val("Reply by") === "Email" ? email : phone]; }
    form.addEventListener("focusout", function (e) { if (fields().indexOf(e.target) > -1 && e.target.value.trim()) check(e.target); });
    form.addEventListener("input", function (e) { if (e.target.classList.contains("invalid")) check(e.target); });
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      var first = null;
      fields().forEach(function (el) { if (!check(el) && !first) first = el; });
      if (first) { err.textContent = "Please fix the highlighted fields."; err.hidden = false; first.focus(); return; }
      err.hidden = true;
      var by = val("Reply by"), what = val("Request"), name = $("#c-name", form).value.trim(), r = changeRef(ref.value);
      var data = { _subject: "Change request: " + r, _template: "table", _captcha: "false",
        "Booking reference": r, "Request": what, "Requested change": change.value.trim() || "Please cancel this booking.", "Name": name, "Reply by": by };
      if (by === "Email") { data.Email = email.value.trim(); data._replyto = data.email = data.Email; }
      else data.Phone = phone.value.trim();
      data._honey = $('input[name="_honey"]', form).value;
      var btn = $('button[type="submit"]', form), label = btn.textContent;
      btn.disabled = true; btn.textContent = "Sending…";
      ids = ids || newIds("NR");
      send(data, "change", ids).then(function (res) {
        ids = null;
        track("change_request", { request: what });
        form.hidden = true;
        var done = $("[data-change-done]");
        var how = by === "Email" ? "by email" : by === "Call" ? "with a call" : "by text";
        if (res && res.skipped) {
          $("[data-cd-title]").textContent = "Preview only.";
          $("[data-cd-text]").textContent = "On the live site, " + B.ownerFirstName + " receives this change request by email. Nothing was sent.";
        } else {
          $("[data-cd-title]").textContent = "Thank you, " + name.split(/\s+/)[0] + ".";
          $("[data-cd-text]").textContent = "Your booking stays as it is until " + B.ownerFirstName + " confirms the change with you. " +
            B.ownerFirstName + " will reply " + (form.getAttribute("data-reply-time") || B.replyPromise) + ", " + how + ".";
        }
        $("[data-cd-list]").innerHTML = [["Booking", r], ["You asked to", what.charAt(0).toLowerCase() + what.slice(1)], ["Reply", how]]
          .map(function (x) { return "<div><dt>" + esc(x[0]) + "</dt><dd>" + esc(x[1]) + "</dd></div>"; }).join("");
        done.hidden = false;
        done.focus();
      }).catch(function () {
        var body = Object.keys(data).filter(function (k) { return k[0] !== "_" && k !== "email"; }).map(function (k) { return k + ": " + data[k]; }).join("\n");
        err.innerHTML = "We couldn't send that online. Please <a href=\"mailto:" + B.email + "?subject=" + encodeURIComponent("Change my booking " + r) +
          "&body=" + encodeURIComponent(body) + "\">email it instead</a>" + (B.phone ? " or call " + esc(B.phoneDisplay) : "") + ".";
        err.hidden = false;
      }).then(function () { btn.disabled = false; btn.textContent = label; });
    });
  }

  /* ---------- Gift a clean ---------- */
  function bindGift() {
    var form = $("[data-gift-form]");
    if (!form) return;
    var them = $("[data-gift-them]"), gIds = null;
    form.addEventListener("change", function (e) {
      if (e.target.name === "send") them.hidden = e.target.value.indexOf("them") === -1;
    });
    function gCheck(el) {
      var v = el.value.trim(), m = "";
      if (el.hasAttribute("data-required") && v.length < 2) m = el.id === "g-to" ? "Add who the gift is for." : "Add your name.";
      if (el.hasAttribute("data-phone") && !phoneOk(v)) m = "Enter a 10-digit mobile number, like 647 555 0123.";
      if (el.hasAttribute("data-email-required") && !(v && emailOk(v))) m = "Add your email, so we can send your gift card.";
      if (el.id === "g-their-email" && !them.hidden && !(v && emailOk(v))) m = "Add their email, or send the gift card to yourself.";
      if (el.hasAttribute("data-postal-optional") && v) {
        if (!fullPostalOk(v)) m = "Enter a full postal code, like M2N 5W9, or leave it blank.";
        else if (!(zoneFor(v) || {}).area) m = "That postal code is outside Scarborough and North York, where the clean has to be.";
      }
      fieldError(el, m);
      return !m;
    }
    var checked = "[data-required], [data-phone], [data-email-required], [data-postal-optional], #g-their-email";
    form.addEventListener("focusout", function (e) { if (e.target.matches(checked) && e.target.value.trim()) gCheck(e.target); });
    form.addEventListener("input", function (e) { if (e.target.classList.contains("invalid")) gCheck(e.target); });
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      var err = $("[data-gift-error]"), first = null;
      $$(checked, form).forEach(function (el) { if (!gCheck(el) && !first) first = el; });
      if (first) { err.textContent = "Please fix the highlighted fields."; err.hidden = false; first.focus(); return; }
      err.hidden = true;
      gIds = gIds || newIds("GIFT");
      var r = gIds.ref;
      var amount = ($('input[name="amount"]:checked', form) || {}).value;
      var mine = $("#g-email").value.trim(), name = $("#g-name").value.trim();
      var data = { _subject: "New gift card request " + r + ": " + money(+amount), _template: "table", _captcha: "false", _replyto: mine, email: mine,
        _autoresponse: autoReply((C.emails || {}).gift, { name: name.split(/\s+/)[0], ref: r, reply: B.replyPromise, phone: B.phoneDisplay }),
        "Reference": r, "Amount": money(+amount), "Send": ($('input[name="send"]:checked', form) || {}).value };
      $$("input, textarea", form).forEach(function (el) {
        if (el.name === "_honey") data._honey = el.value;
        else if (el.name && el.type !== "radio" && el.id !== "g-email" && (el.id !== "g-their-email" || !them.hidden)) data[el.name] = el.value.trim() || "—";
      });
      var btn = $('button[type="submit"]', form);
      btn.disabled = true; btn.textContent = "Sending…";
      send(data, "gift", gIds).then(function (res) {
        gIds = null;
        if (res && res.reference) r = res.reference;
        track("generate_lead", { form: "gift", value: +amount, currency: C.currency }, true);
        form.hidden = true;
        var done = $("[data-gift-done]");
        $("[data-gd-ref]").textContent = r;
        if (res && res.skipped) {
          $("[data-gd-title]").textContent = "Preview only.";
          $("[data-gd-text]").textContent = "On the live site, " + B.ownerFirstName + " receives this gift request by email.";
        } else {
          $("[data-gd-title]").textContent = "Thank you, " + name.split(/\s+/)[0] + ".";
          $("[data-gd-text]").textContent = B.ownerFirstName + " will text you " + B.replyPromise + " to confirm and send an Interac e-Transfer request for " + money(+amount) + ". Your gift card is emailed to " + mine + " once it's paid.";
        }
        done.hidden = false;
        done.focus();
      }).catch(function () {
        err.innerHTML = "We couldn't send that online. Please <a href=\"mailto:" + B.email + "?subject=" + encodeURIComponent("Gift card request " + r) + "&body=" + encodeURIComponent("Gift amount: " + money(+amount) + "\nFor: " + $("#g-to").value) + "\">email us</a>" + (B.phone ? " or call " + esc(B.phoneDisplay) : "") + ".";
        err.hidden = false;
      }).then(function () { btn.disabled = false; btn.textContent = "Request gift card"; });
    });
  }

  /* ---------- Review page ---------- */
  function bindReview() {
    var form = $("[data-review-form]");
    if (!form) return;
    var rIds = null;
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      var err = $("[data-review-error]");
      var rating = ($('input[name="rating"]:checked', form) || {}).value;
      var nm = $("#rv-name").value.trim(), tx = $("#rv-text").value.trim(), ct = $("#rv-contact").value.trim();
      var msg = !rating ? "Choose a star rating." : nm.length < 2 ? "Add your name." : tx.length < 10 ? "Tell us a little more in your review." : !ct ? "Add the phone or email you booked with." : "";
      if (msg) { err.textContent = msg; err.hidden = false; return; }
      err.hidden = true;
      var btn = $('button[type="submit"]', form);
      btn.disabled = true;
      rIds = rIds || newIds("NR");
      send({ _subject: "New review: " + rating + " stars from " + nm, _template: "table", _captcha: "false", _honey: $('[name="_honey"]', form).value,
        "Rating": rating + " / 5", "Name": nm, "Neighbourhood": $("#rv-area").value.trim(), "Service": $("#rv-service").value, "Review": tx, "Booked with": ct
      }, "review", rIds).then(function (res) {
        rIds = null;
        form.hidden = true;
        if (res && res.skipped) $("[data-review-done-text]").textContent = "Preview only: reviews aren't sent from this preview.";
        var done = $("[data-review-done]");
        done.hidden = false;
        done.focus();
      }).catch(function () {
        err.innerHTML = "We couldn't send that online. Please <a href=\"mailto:" + B.email + "?subject=My%20review&body=" + encodeURIComponent(rating + " stars\n" + tx) + "\">email it to us</a>.";
        err.hidden = false;
      }).then(function () { btn.disabled = false; });
    });
  }

  /* ---------- Clear saved details (help page) ---------- */
  function bindClear() {
    $$("[data-clear-details]").forEach(function (b) {
      if (b.closest("#booking-form")) return;
      b.addEventListener("click", function () {
        clearDrafts();
        toast("Your details are cleared from this device.");
      });
    });
  }

  /* ---------- Chrome: menu, action bar, sharing, tracking clicks ---------- */
  function bindChrome() {
    var btn = $(".menu-btn"), menu = $("#menu");
    if (btn && menu) {
      // While the menu is open the page behind it is inert, so keyboard focus stays in the header and the menu.
      var setMenu = function (open, returnFocus) {
        // The menu starts where the header ends: lower while the offer bar is still on screen, so nothing hides under the header.
        if (open) menu.style.top = Math.max(0, Math.round($(".site-header").getBoundingClientRect().bottom)) + "px";
        menu.hidden = !open;
        btn.setAttribute("aria-expanded", String(open));
        btn.setAttribute("aria-label", open ? "Close menu" : "Open menu");
        $("use", btn).setAttribute("href", open ? "#i-close" : "#i-menu");
        document.body.classList.toggle("menu-open", open);
        $$("main, .site-footer, [data-action-bar], .announce, .skip").forEach(function (el) { el.toggleAttribute("inert", open); });
        if (!open && returnFocus) btn.focus();
      };
      btn.addEventListener("click", function () { setMenu(menu.hidden); if (!menu.hidden) setTimeout(prefetchMenu, 150); });
      // Leaving for another page, the menu stays up with the tapped link loading until the next page replaces it.
      // Closing it at once showed the page being left for a second or two, which looked as if the tap hadn't worked.
      // A section on this page is jumped to straight away rather than smooth-scrolled the length of the page.
      menu.addEventListener("click", function (e) {
        var a = e.target.closest("a");
        if (!a) return;
        var url = new URL(a.href, location.href);
        if (a.target || url.origin !== location.origin || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) { setMenu(false); return; }
        if (url.pathname === location.pathname && url.search === location.search) {
          var to = url.hash ? document.getElementById(decodeURIComponent(url.hash.slice(1))) : document.body;
          if (!to) { setMenu(false); return; }
          e.preventDefault();
          setMenu(false);
          if (url.hash) history.pushState(null, "", url.hash);
          var html = document.documentElement;
          html.style.scrollBehavior = "auto";
          if (url.hash) to.scrollIntoView({ block: "start" }); else window.scrollTo(0, 0);
          html.style.scrollBehavior = "";
          var head = url.hash && (to.querySelector("h2, h1") || to);
          if (head) { head.setAttribute("tabindex", "-1"); head.focus({ preventScroll: true }); }
          return;
        }
        $$("a.is-loading", menu).forEach(function (x) { x.classList.remove("is-loading"); x.removeAttribute("aria-busy"); });
        a.classList.add("is-loading");
        a.setAttribute("aria-busy", "true");
      });
      // Coming back with the browser's Back button can restore this page as it was left: close the menu then.
      window.addEventListener("pageshow", function (e) {
        if (!e.persisted) return;
        $$("a.is-loading", menu).forEach(function (x) { x.classList.remove("is-loading"); x.removeAttribute("aria-busy"); });
        if (!menu.hidden) setMenu(false);
      });
      // Once the menu is open, its pages are fetched quietly in the background (once per page), so a tap on one opens
      // it sooner. Skipped when the visitor has asked to save data or the connection is very slow.
      var prefetched = {};
      var prefetchMenu = function () {
        var c = navigator.connection || {};
        if (c.saveData || /2g/.test(c.effectiveType || "")) return;
        var urls = $$("a[href]", menu).map(function (a) { return new URL(a.href, location.href); })
          .filter(function (u) { return u.origin === location.origin && u.pathname !== location.pathname && !prefetched[u.pathname]; })
          .map(function (u) { prefetched[u.pathname] = true; return u.origin + u.pathname; });
        if (!urls.length) return;
        if (window.HTMLScriptElement && HTMLScriptElement.supports && HTMLScriptElement.supports("speculationrules")) {
          var rules = document.createElement("script");
          rules.type = "speculationrules";
          rules.textContent = JSON.stringify({ prefetch: [{ source: "list", urls: urls }] });
          document.head.appendChild(rules);
          return;
        }
        var probe = document.createElement("link");
        urls.forEach(function (u) {
          if (probe.relList && probe.relList.supports && probe.relList.supports("prefetch")) {
            var l = document.createElement("link");
            l.rel = "prefetch"; l.href = u; l.as = "document";
            document.head.appendChild(l);
          } else if (window.fetch) fetch(u, { credentials: "same-origin", priority: "low" }).catch(function () {});
        });
      };
      document.addEventListener("keydown", function (e) {
        if (e.key !== "Escape" || menu.hidden) return;
        setMenu(false, document.activeElement === btn || menu.contains(document.activeElement));
      });
      // The menu only exists below 960px: widening the window (a tablet turned sideways) closes it, so the page isn't left inert.
      var wide = window.matchMedia("(min-width: 60em)");
      var onWide = function () { if (wide.matches && !menu.hidden) setMenu(false); };
      if (wide.addEventListener) wide.addEventListener("change", onWide); else if (wide.addListener) wide.addListener(onWide);
    }

    document.addEventListener("click", function (e) {
      var t = e.target.closest("[data-track]");
      if (t) track(t.getAttribute("data-track"), { page: PAGE });
    });

    $$("[data-share]").forEach(function (b) {
      b.addEventListener("click", function () {
        var url = C.siteUrl + "/";
        var msg = "I use " + B.name + ". Book your first clean and we both get $" + C.offers.referral + " off: " + url;
        if (navigator.share) navigator.share({ title: B.name, text: msg, url: url }).catch(function () {});
        else if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(msg).then(function () { toast("Link copied. Paste it to a friend."); }, function () { toast(url); });
        else toast(url);
      });
    });
  }

  /* ---------- Preview only: links between pages ---------- */
  // Claude's preview window can't open the site's other pages as new documents, but it can fetch them,
  // so in the preview a link to another page loads that page into this one. The live site uses plain links.
  function bindPreviewNav() {
    if (!PREVIEW || window.__nrPreviewNav || !window.fetch || !window.DOMParser) return;
    window.__nrPreviewNav = true;
    var here = new URL(location.href);
    var pageOf = function (u) { return u.pathname.replace(/\/$/, "/index.html"); };
    var jump = function (hash) {
      var el = hash && document.getElementById(decodeURIComponent(hash.slice(1)));
      // "instant" so a new page opens at its top rather than gliding up from where the last one was read
      if (el) el.scrollIntoView({ behavior: "instant" }); else window.scrollTo({ top: 0, left: 0, behavior: "instant" });
    };
    function load(url, push) {
      return fetch(url.href.split("#")[0]).then(function (r) {
        if (!r.ok) throw new Error("HTTP " + r.status);
        return r.text();
      }).then(function (html) {
        var doc = new DOMParser().parseFromString(html, "text/html");
        var src = doc.querySelector("div.page[data-page]") || doc.body;
        var box = document.querySelector("div.page[data-page]") || document.body;
        // Moving to the new address first makes the page's relative links, images and scripts resolve from it.
        if (push) {
          try { history.pushState({ nrPreview: true }, "", url.href); }
          catch (err) {
            var base = document.querySelector("base") || document.head.appendChild(document.createElement("base"));
            base.href = url.href;
          }
        }
        here = url;
        document.title = doc.title;
        ["data-page", "data-root"].forEach(function (a) {
          box.setAttribute(a, src.getAttribute(a));
          document.body.setAttribute(a, src.getAttribute(a));
        });
        document.body.classList.remove("menu-open");
        box.innerHTML = src.innerHTML;
        var site = null;
        $$("script", box).forEach(function (s) {
          if (s.type === "application/ld+json") return;
          if (/js\/site\.js/.test(s.getAttribute("src") || "")) site = s.src;
          if (s.src || /NR_CONFIG/.test(s.textContent)) { s.remove(); return; }
          var run = document.createElement("script");
          run.textContent = s.textContent;
          s.replaceWith(run);
        });
        jump(url.hash);
        if (site) {
          var again = document.createElement("script");
          again.src = site;
          document.body.appendChild(again);
        }
      }).catch(function () { location.href = url.href; });
    }
    document.addEventListener("click", function (e) {
      if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      var a = e.target.closest && e.target.closest("a[href]");
      if (!a || a.target === "_blank" || a.hasAttribute("download")) return;
      var url = new URL(a.href);
      if (url.origin !== location.origin || !/(\.html|\/)$/.test(url.pathname)) return;
      e.preventDefault();
      if (pageOf(url) === pageOf(here) && url.search === here.search) { jump(url.hash); return; }
      load(url, true);
    }, true);
    window.addEventListener("popstate", function () { load(new URL(location.href), false); });
  }

  /* ---------- Pricing: one price table at a time on phones and tablets ---------- */
  // A tab per service above the tables (css/site.css hides the other tables while .is-tabbed is on).
  // Wider screens, and anyone without this script, see all four. A link to #prices-deep opens that table.
  // Pricing: one service's price table at a time, at every width, picked from tabs. Without the script, all four show.
  // A link to #compare opens the room-by-room comparison it lands on.
  function bindPriceTabs() {
    var cmp = $("[data-compare]");
    if (cmp) {
      var openCmp = function () { if (location.hash === "#compare") cmp.open = true; };
      openCmp();
      window.addEventListener("hashchange", openCmp);
      $$('a[href="#compare"]').forEach(function (a) { a.addEventListener("click", function () { cmp.open = true; }); });
    }
    var box = $(".price-cards");
    if (!box) return;
    var cards = $$(".price-card[data-tab-label]", box);
    if (cards.length < 2) return;
    var list = null, current = 0;
    cards.forEach(function (c, i) { if (location.hash === "#" + c.id) current = i; });
    function select(i, focus) {
      current = i;
      cards.forEach(function (c, j) { c.classList.toggle("is-active", j === i); });
      $$('[role="tab"]', list).forEach(function (t, j) {
        t.setAttribute("aria-selected", String(j === i));
        t.tabIndex = j === i ? 0 : -1;
        if (j === i && focus) t.focus();
      });
    }
    function on() {
      if (list) return;
      list = document.createElement("div");
      list.className = "price-tabs";
      list.setAttribute("role", "tablist");
      list.setAttribute("aria-label", "Prices for");
      cards.forEach(function (c, i) {
        var b = document.createElement("button");
        b.type = "button";
        b.id = "tab-" + c.id;
        b.setAttribute("role", "tab");
        b.setAttribute("aria-controls", c.id);
        b.textContent = c.getAttribute("data-tab-label");
        b.addEventListener("click", function () { select(i); });
        list.appendChild(b);
        c.setAttribute("role", "tabpanel");
        c.setAttribute("aria-labelledby", b.id);
      });
      list.addEventListener("keydown", function (e) {
        var n = cards.length, i = e.key === "ArrowRight" ? (current + 1) % n : e.key === "ArrowLeft" ? (current - 1 + n) % n : e.key === "Home" ? 0 : e.key === "End" ? n - 1 : -1;
        if (i < 0) return;
        e.preventDefault();
        select(i, true);
      });
      box.insertBefore(list, box.firstChild);
      box.classList.add("is-tabbed");
      select(current);
    }
    on();
    window.addEventListener("hashchange", function () {
      cards.forEach(function (c, i) { if (location.hash === "#" + c.id) { current = i; if (list) select(i); } });
    });
  }

  /* ---------- Chat: Chatwoot, loaded once the page has loaded and is idle ---------- */
  // Off in the preview and on the booking page (the build puts data-chat on every other page only when chat.baseUrl and chat.websiteToken are set).
  // Computers keep Chatwoot's own bubble. Where the bottom bar shows (phones) the bubble is hidden and the bar's Chat button opens the chat instead.
  /* ---------- Chat assistant (config.assistant.endpoint: the Worker in chatbot/) ---------- */
  // With assistant.endpoint set, the build marks every page except booking with the assistant's two files (data-assist and
  // data-assist-js). They load only after the page has loaded and the browser is idle, so the assistant costs a page nothing:
  // css/assistant.css first, so the button never shows unstyled, then js/assistant.js, the panel itself.
  function initAssistant() {
    var endpoint = String((C.assistant || {}).endpoint || "").trim();
    var css = host ? host.getAttribute("data-assist") : "", js = host ? host.getAttribute("data-assist-js") : "";
    if (!endpoint || !css || !js || PREVIEW || PAGE === "book") return;
    function start() {
      // What the panel uses from this script: the same escaping, storage and analytics helpers.
      window.NR_ASSIST = { endpoint: endpoint, esc: esc, store: store, track: track };
      var link = document.createElement("link");
      link.rel = "stylesheet";
      link.href = css;
      // If either file can't load, the assistant simply stays away.
      link.onload = function () {
        var s = document.createElement("script");
        s.src = js;
        document.head.appendChild(s);
      };
      document.head.appendChild(link);
    }
    function whenIdle() {
      if (window.requestIdleCallback) window.requestIdleCallback(start, { timeout: 2000 });
      else setTimeout(start, 1000);
    }
    if (document.readyState === "complete") whenIdle();
    else window.addEventListener("load", whenIdle);
  }

  /* ---------- Scroll rises (css/site.css, "Below the first screen") ---------- */
  // The rises are switched on only once the page has loaded: setting up a scroll timeline for every card costs a slow phone
  // about 30ms, and that's time the first screen should have. The cards are below the first screen then, so nobody sees
  // them arrive late.
  function initRise() {
    function on() { requestAnimationFrame(function () { document.documentElement.classList.add("rise-on"); }); }
    if (document.readyState === "complete") on();
    else window.addEventListener("load", on);
  }

  function initChat() {
    var cfg = C.chat || {};
    var base = String(cfg.baseUrl || "").trim().replace(/\/+$/, ""), token = String(cfg.websiteToken || "").trim();
    if (PREVIEW || !document.body.hasAttribute("data-chat") || !base || !token) return;
    var btn = $("[data-chat-open]");
    if (btn) btn.addEventListener("click", function () { if (window.$chatwoot) window.$chatwoot.toggle("open"); });
    function start() {
      var bar = $("[data-action-bar]");
      var barShown = !!bar && getComputedStyle(bar).display !== "none";
      window.chatwootSettings = { hideMessageBubble: barShown, position: "right", locale: "en" };
      var s = document.createElement("script");
      s.async = true;
      s.src = base + "/packs/js/sdk.js";
      s.onload = function () {
        if (!window.chatwootSDK) return;
        window.chatwootSDK.run({ websiteToken: token, baseUrl: base });
        if (barShown && btn) btn.hidden = false;
      };
      document.head.appendChild(s);
    }
    function whenIdle() {
      if (window.requestIdleCallback) window.requestIdleCallback(start, { timeout: 3000 });
      else setTimeout(start, 3000);
    }
    if (document.readyState === "complete") whenIdle();
    else window.addEventListener("load", whenIdle);
  }

  // A postal code in a booking link (/book/?pc=M2N5W9: a link Mann sends, or one an assistant builds) fills the booking form.
  // It's taken out of the address bar before analytics starts, so it never reaches Google Analytics or the browser history.
  var LINK_POSTAL = (function () {
    try {
      var u = new URL(location.href), v = u.searchParams.get("pc");
      if (v == null) return "";
      u.searchParams.delete("pc");
      history.replaceState(history.state, "", u.pathname + u.search + u.hash);
      v = normPostal(v);
      return /^[ABCEGHJ-NPRSTVXY]\d[A-Z](\d[A-Z]\d)?$/.test(v) ? v : "";
    } catch (e) { return ""; }
  })();
  initAnalytics();
  fillCommon();
  renderReviews();
  bindPostalChecks();
  bindPricer();
  bindPriceTabs();
  bindBooking();
  initChat();
  initAssistant();
  initRise();
  bindQuote();
  bindWaitlist();
  bindChange();
  bindReview();
  bindGift();
  bindClear();
  bindTheme();
  bindAnnounce();
  bindHeader();
  bindChrome();
  bindPreviewNav();
})();
