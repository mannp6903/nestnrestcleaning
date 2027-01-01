// The 3D home page's markup (homePage: "3d" in js/config.js). Styles: css/home3d.css. Script: js/home3d.js.
// The story scrolls through one day: the house opens, Mann cleans it room by room, the price, the hours it gives back,
// an Airbnb turnover, and night, where the waitlist is (or the way into booking, once launch.open is true).
// Every price, promise, question and link comes from js/config.js through the helpers tools/build.mjs passes in.
export default function home3d(L, h) {
  const { C, B, SOON, SOON_BADGE, SOON_NOTE, ACT, SENT_VIA, PHONE, ADDR, YEAR, TAX_TEXT, GUARANTEE_LINE, HOST_PATH, CONDO_PATH, CAL,
    allServices, plans, faqs, social, esc, money, afterDiscount, hours } = h;
  const me = esc(B.ownerFirstName), reg = C.services.regular, f = C.offers.founding, on = !!(f && f.active), pet = C.addons.find((a) => a.id === "pets");
  const hrs = (n) => (n % 1 ? Math.floor(n) + "½" : n) + " hours";
  const book = (cls = "btn", text = ACT.book) => `<a class="${cls}" href="${L("book/")}" data-track="book_click">${esc(text)}</a>`;
  // The regular clean's tasks, from the room-by-room checklist, so the story never shows something that isn't included.
  const ticks = (room, first) => {
    const t = C.checklist.find((r) => r.room === room).tasks.filter((x) => x[reg.checklistColumn] === "yes").map((x) => x[0]);
    return `<ul class="tick">${t.sort((a, b) => (b === first) - (a === first)).map((x) => `<li>${esc(x)}</li>`).join("")}</ul>`;
  };
  const seg = (name, label, options) => `<fieldset class="seg" aria-label="${label}">${options.map(([v, t], i) => `<label><input type="radio" name="${name}" value="${v}"${i ? "" : " checked"}>${esc(t)}</label>`).join("")}</fieldset>`;
  const step = (k, label, text) => `<div class="step" role="group" aria-label="${label}s"><button type="button" data-k="${k}" data-d="-1" aria-label="One less ${label.toLowerCase()}">−</button><b id="${k}" aria-live="polite">${text}</b><button type="button" data-k="${k}" data-d="1" aria-label="One more ${label.toLowerCase()}">+</button></div>`;
  const first = money(on ? afterDiscount(reg.base, f.percent) : reg.base);

  const header = `<header class="bar"><a class="logo" href="#top" aria-label="${esc(B.name)}, top of page"><img class="n" src="${L("assets/logo.svg")}" alt="" width="772" height="210"><img class="w" src="${L("assets/logo-white.svg")}" alt="" width="772" height="210"></a>
  <nav aria-label="Main"><a href="#kitchen">What’s cleaned</a><a href="#price">Prices</a><a href="#hosts">Airbnb hosts</a><a href="#faq">Questions</a></nav>${SOON ? '<a class="btn" href="#waitlist" data-track="waitlist_click">Join the waitlist</a>' : book("btn header-book")}</header>`;

  const night = SOON ? `<h2>You rest.</h2><p>Be first to know when bookings open.${on ? ` The first ${f.spots} households get ${f.percent}% off their first visit.` : ""}</p>
    <form class="wf" data-waitlist-form onsubmit="return false" novalidate><div class="r"><label>First name<input id="wn" name="Name" autocomplete="given-name" required></label><label>Postal code<input id="wp" name="Postal code" autocomplete="postal-code" autocapitalize="characters" maxlength="7" placeholder="M1B 2K3" required></label></div><label>Email<input id="we" name="Email" type="email" inputmode="email" autocomplete="email" required></label><input type="text" name="_honey" class="hp" tabindex="-1" autocomplete="off" aria-hidden="true"><button type="submit" class="btn">Join the waitlist</button>
      <p class="msg no" data-w-error role="alert" hidden></p>
      <p class="note">I’ll only email you about opening, and you can ask me to stop any time. ${SENT_VIA} <a href="${L("privacy/")}">Privacy Policy</a></p></form>
    <p class="wdone" data-w-done tabindex="-1" hidden></p>
    <noscript><p class="nojs">To join, email <a href="mailto:${B.email}">${esc(B.email)}</a>.</p></noscript>`
    : `<h2>You rest.</h2><p>${esc(ACT.minutes)} ${me} replies ${esc(B.replyPromise)}.</p><div class="wf">${book()}</div>`;

  const story = `<div class="story" id="story">
  <div class="stage" id="stage"><canvas id="home" role="img" aria-label="A 3D model of a house in Toronto. Its roof lifts off and ${me} cleans it room by room as you scroll. Drag to turn it."></canvas><button type="button" class="hold" id="hold" aria-pressed="false" aria-label="Pause motion" title="Pause motion"></button>
    <div class="game off" id="game"><button type="button" class="btn" id="gs" data-track="game_start">Clean it yourself</button>
      <div class="hud" id="hud" hidden><b id="gp">0%</b><span class="gb"><i id="gi"></i></span><span id="gt">0 s</span><button type="button" id="gx">Stop</button></div>
      <div class="res" id="gr" role="status" hidden><b id="gh"></b><p>A real one-bedroom takes me about ${hrs(hours("regular", 1, 1))}. Want me to do yours?</p><div><a class="btn" href="#price">See your price</a><button type="button" class="btn q" id="ga">Play again</button></div></div></div></div>
  <div class="day">
  <section class="ch hero"><div>
    ${SOON ? `<span class="soon" data-soon>${esc(SOON_BADGE)}</span>` : ""}
    <h1>We clean. <small>House cleaning in ${esc(B.areaLabel)}</small></h1>
    <p>Done by ${me}, the owner. From ${money(reg.base)}.</p>
    <div class="go"><a class="btn" href="#price">See your price</a>${SOON ? '<a class="btn q" href="#waitlist" data-track="waitlist_click">Join the waitlist</a>' : book("btn q")}</div>
  </div></section>
  <section class="ch" id="kitchen"><div><h2>Kitchen</h2><p>In every regular clean.</p>${ticks("Kitchen")}</div></section>
  <section class="ch" id="bathroom"><div><h2>Bathroom</h2><p>In every regular clean.</p>${ticks("Bathrooms")}</div></section>
  <section class="ch" id="bedroom"><div><h2>Bedrooms and living</h2><p>In every regular clean.</p>${ticks("Bedrooms & living", "Beds made")}</div></section>
  <section class="ch" id="price"><div><h2>Build your home, see your price</h2>
    <form class="pr" id="pf" onsubmit="return false">
      ${seg("s", "Type of clean", Object.entries(C.services).map(([k, s]) => [k, s.shortName || "Kitchen & bath"]))}
      ${seg("t", "Type of home", Object.entries(C.homeTypes).map(([k, t]) => [k, t.short]))}
      <div class="st2">${step("bd", "Bedroom", "1 bed")}${step("ba", "Bathroom", "1 bath")}</div>
      <label class="pet"><input type="checkbox" id="pets">${esc(pet.priceBox)}, +${money(pet.price)}</label>
      <div class="amt"><b id="amt">${first}</b><span>${on ? "first visit<br>" : ""}<span id="reg">${on ? "then " + money(reg.base) : "one-time clean"}</span></span></div>
      <p class="fine">${on ? `${f.percent}% off your first visit, for the first ${f.spots} households. ` : ""}${esc(TAX_TEXT)}. No deposit: you pay after your clean.</p>
      ${SOON ? "" : `<a class="btn" id="bk" data-to="${L("book/")}" href="${L("book/")}" data-track="book_click">${esc(ACT.go)}</a>`}
    </form></div></section>
  <section class="ch" id="hours"><div><h2><span id="hb">${hrs(hours("regular", 1, 1))}</span> back</h2><p id="hy">That’s about how long your clean takes. Every two weeks, it adds up to ${hours("regular", 1, 1) * 26} hours a year.</p><div class="acts" id="acts"><button type="button" data-a="movie">Movie night</button><button type="button" data-a="nap">Nap</button><button type="button" data-a="brunch">Brunch</button><button type="button" data-a="play">Play</button></div></div></section>
  <section class="ch" id="hosts"><div><p class="clk" aria-hidden="true"><span id="ck">11:00</span><small id="ap">am</small></p><h2>Airbnb guests out at 11. Ready for 4.</h2>
    <ol class="tl"><li><b>11:00</b>Guests check out</li><li><b>11:15</b>I let myself in</li><li><b>11:30</b>The full reset</li><li><b>4:00</b>Next guests arrive</li></ol>
    <a class="btn" href="${L(HOST_PATH)}" data-track="host_click">See the host page</a></div></section>
  <section class="ch" id="waitlist"><div>${night}</div></section>
  </div>
</div>`;

  // Service rows: the instant-price ones with their starting price, the rest by quote.
  const rows = allServices.map((s) => `<li><a href="${L("services/" + s.slug + "/")}">${esc(s.name)} <span>${s.quote ? "By quote" : "From " + money(s.base)}</span></a></li>`).join("");
  const after = `<div class="after">
  <div class="wrap me"><picture><source type="image/webp" srcset="${L("assets/founder-mann-patel-600.webp")} 600w, ${L("assets/founder-mann-patel.webp")} 848w" sizes="(min-width: 761px) 38vw, 92vw"><img src="${L("assets/founder-mann-patel-600.jpg")}" alt="${esc(B.owner)}, founder of ${esc(B.name)}" width="600" height="750" loading="lazy" decoding="async"></picture><div><h2>I clean every home myself</h2><p>I’m ${esc(B.owner)}. I started Nest &amp; Rest to give families their time back and a fresh, healthy home, with the best care and value in every visit.</p>
    <div class="pm"><div><b>Pay after the clean</b><span>Interac e-Transfer, card or cash. No deposit.</span></div><div><b>Free re-clean</b><span>${esc(GUARANTEE_LINE)}</span></div><div><b>Free changes</b><span>Change or cancel up to ${C.policies.cancelNoticeHours} hours before, at no charge.</span></div></div>
    <p><a class="tl2" href="${L("vision/")}">Read ${me}’s vision</a></p></div></div>

  <div class="wrap" id="how"><h2>${SOON ? "How booking will work" : "How booking works"}</h2>
    <ol class="st3"><li><b>See your price</b><p>From your home’s size and the extras you choose. No contact details needed.</p></li>${CAL
      ? `<li><b>Pick a time</b><p>Choose a real opening on ${me}’s calendar, any day of the week.</p></li><li><b>You’re confirmed</b><p>By email, straight away. You pay after the clean.</p></li>`
      : `<li><b>Request your day</b><p>Pick a preferred day and arrival window, any day of the week, or say you’re flexible.</p></li><li><b>${me} confirms</b><p>${me} replies ${esc(B.replyPromise)} to agree your time and final price. You pay after the clean.</p></li>`}</ol></div>

  <div class="wrap" id="services"><h2>Cleaning services</h2><ul class="sv">${rows}</ul>
    <div class="more" id="plans"><p>${plans.length ? `Regular plans: ${plans.map((k) => `${esc(C.frequencies[k].label.toLowerCase())} ${C.frequencies[k].discount}% off`).join(", ")}.` : ""}</p><a class="tl2" href="${L("pricing/")}">See every price and extra</a> <a class="tl2" href="${L(CONDO_PATH)}">Condo cleaning prices</a></div></div>

  <div class="wrap"><div class="qa" id="faq"><h2>Questions</h2>
    ${faqs.map((q) => `<details><summary>${esc(q.q)}</summary><p>${esc(q.a)}</p></details>`).join("\n    ")}</div></div>

  <div class="wrap ct" id="contact"><div><h2>${SOON ? esc(SOON_BADGE) : "Ready when you are"}</h2><p class="lede">${SOON ? esc(SOON_NOTE) : `${esc(ACT.minutes)} Or ask ${me} anything first.`}</p>${SOON ? '<a class="btn" href="#waitlist" data-track="waitlist_click">Join the waitlist</a>' : book()}</div>
    <dl><div><dt>Email</dt><dd><a href="mailto:${B.email}" data-mailto data-track="email_click">${esc(B.email)}</a></dd></div>${PHONE ? `<div><dt>Phone</dt><dd><a data-tel href="tel:${B.phone}" data-track="call_click">${esc(B.phoneDisplay)}</a></dd></div>` : ""}
      <div><dt>Hours</dt><dd>${esc(B.hours)}</dd></div><div id="areas"><dt>Areas</dt><dd>${C.areas.map((a) => `<a href="${L("areas/" + a.slug + "/")}">${esc(a.name)}</a>`).join(" and ")}, Toronto</dd></div>${ADDR ? `<div><dt>Mail</dt><dd>${esc(ADDR)}</dd></div>` : ""}</dl></div>

  <footer><div><img src="${L("assets/logo-white.svg")}" alt="${esc(B.name)}" width="170" height="46" loading="lazy"><p style="margin-top:14px">${esc(B.tagline)}</p>${social}</div>
    <div class="cols"><ul><li><a href="${L("pricing/")}">Pricing</a></li><li><a href="${L("gift/")}">Gift a clean</a></li><li><a href="${L("realtors/")}">For realtors</a></li></ul><ul><li><a href="${L("guides/")}">Guides</a></li><li><a href="${L("help/")}">Help with a booking</a></li><li><a href="${L("vision/#join")}">Work with us</a></li></ul><ul><li><a href="${L("policies/")}">Service policies</a></li><li><a href="${L("privacy/")}">Privacy policy</a></li><li><a href="${L("review/")}">Leave a review</a></li></ul></div>
    <div class="legal"><p>© ${YEAR} ${esc(B.name)}, ${esc(B.base)}, Ontario. The 3D home is an illustration, not a client’s home.</p><a href="https://mannpatel.me/">Website by Mann Patel</a></div></footer>
</div>`;

  return `<a class="skip" href="#price">Skip to prices</a>
${header}
<main id="top">
${story}
${after}
</main>`;
}
