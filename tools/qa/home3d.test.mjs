// The 3D home page (homePage: "3d" in js/config.js), opening soon and open for bookings. The other checks read the classic
// home page (OPEN_PATCH in lib.mjs). The house needs WebGL, so these open their own browser with software WebGL switched on.
import fs from "node:fs";
import path from "node:path";
import { chromium, test, assert, newPage, loadConfig, buildWith } from "./lib.mjs";

const C = loadConfig(), D3 = 'window.NR_CONFIG.homePage = "3d";', SOON = D3 + "window.NR_CONFIG.launch.open = false;";
const gl = () => chromium.launch({ args: ["--use-angle=swiftshader", "--enable-webgl", "--ignore-gpu-blocklist", "--enable-unsafe-swiftshader"] });
const read = (dir, f = "index.html") => fs.readFileSync(path.join(dir, f), "utf8");
// Steps the page's own clock without drawing, so a check doesn't wait for a software renderer.
const run = (p, seconds) => p.evaluate((s) => { const n = window.__nr; for (let i = 0; i < s * 20; i++) { n.T += 0.05; n.H.skip = true; n.frame(0.05); } n.H.skip = false; }, seconds);
const still = (p) => p.addInitScript(() => { window.requestAnimationFrame = () => 1; });
const money = (n) => "$" + Math.round(n).toLocaleString("en-CA");

export default async function () {
  test("home 3d: draws the house, fits every width, and throws nothing", async () => {
    const b = await buildWith(SOON), br = await gl();
    try {
      for (const [width, height, isMobile] of [[320, 640, true], [390, 844, true], [768, 1024, false], [1440, 900, false]]) {
        const p = await newPage(br, { width, height, isMobile });
        await still(p);
        const bad = [];
        p.on("response", (r) => { if (r.status() >= 400) bad.push(r.url()); });
        await p.goto(b.url + "/");
        await run(p, 12);
        const r = await p.evaluate(() => ({ wide: document.documentElement.scrollWidth - innerWidth, flat: document.documentElement.classList.contains("flat"), count: window.__nr.H.count, h1: document.querySelectorAll("h1").length }));
        assert(r.wide <= 0, `${width}px: the page scrolls sideways by ${r.wide}px`);
        assert(!r.flat && r.count !== 0, `${width}px: the house should be drawn`);
        assert(r.h1 === 1, `${width}px: one h1`);
        const bar = () => p.getAttribute("meta[name=theme-color]", "content");
        assert(await bar() === "#b5e2f2", `${width}px: the browser bar starts sky blue, got ${await bar()}`);
        await p.evaluate(() => scrollTo({ top: document.querySelector(".after").offsetTop, behavior: "instant" }));
        await run(p, 1);
        assert(await bar() === "#071b3a", `${width}px: and ends night navy, got ${await bar()}`);
        assert(!p.errors.length && !bad.length, `${width}px: ${p.errors.concat(bad).join("; ")}`);
        await p.context().close();
      }
    } finally { await br.close(); await b.close(); }
  });

  test("home 3d: every link from any page into the home page lands, and its own links exist", async () => {
    const b = await buildWith(SOON);
    try {
      const home = read(b.dir), ids = new Set([...home.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1])), missing = new Set();
      const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).forEach((e) => {
        const f = path.join(d, e.name);
        if (e.isDirectory()) return walk(f);
        if (e.name !== "index.html") return;
        const here = "/" + path.relative(b.dir, d);
        for (const m of read(d).matchAll(/<a\b[^>]*href="([^"]+)"/g)) {
          if (/^(https?:|mailto:|tel:|sms:)/.test(m[1])) continue;
          const u = new URL(m[1], "http://x" + (here.endsWith("/") ? here : here + "/"));
          if (u.pathname === "/" && u.hash && !ids.has(u.hash.slice(1))) missing.add(`${here} -> ${u.hash}`);
          if (here === "/" && !fs.existsSync(path.join(b.dir, u.pathname, u.pathname.endsWith("/") ? "index.html" : ""))) missing.add("home -> " + m[1]);
        }
      });
      walk(b.dir);
      assert(!missing.size, "links that go nowhere: " + [...missing].join(", "));
      for (const s of [...Object.values(C.services), ...Object.values(C.quoteServices)]) assert(home.includes(`href="services/${s.slug}/"`), "the home page links to " + s.name);
    } finally { await b.close(); }
  });

  test("home 3d: search engines get the same title, business data and questions, all of them on the page", async () => {
    const a = await buildWith(SOON), c = await buildWith("window.NR_CONFIG.launch.open = false;");
    try {
      const now = read(a.dir), was = read(c.dir), pick = (h, re) => (h.match(re) || [])[0];
      for (const re of [/<title>.*?<\/title>/, /<meta name="description"[^>]*>/, /<link rel="canonical"[^>]*>/, /<meta property="og:image"[^>]*>/]) assert(pick(now, re) && pick(now, re) === pick(was, re), "differs: " + re);
      const ld = (h) => [...h.matchAll(/<script type="application\/ld\+json">(.*?)<\/script>/g)].map((m) => m[1]);
      assert(JSON.stringify(ld(now)) === JSON.stringify(ld(was)), "the structured data should be the same");
      const faqs = C.faqs.filter((f) => f.on.includes("home"));
      assert((now.match(/<details>/g) || []).length === faqs.length, "every home question is on the page");
      assert(/House cleaning in Scarborough &amp; North York/.test(pick(now, /<h1>[\s\S]*?<\/h1>/)), "the h1 says what and where");
    } finally { await a.close(); await c.close(); }
  });

  test("home 3d: prices and times are js/config.js's, for every service, home and size", async () => {
    const b = await buildWith(SOON), br = await gl();
    try {
      const p = await newPage(br, { width: 1280, height: 900 });
      await still(p);
      await p.goto(b.url + "/");
      const pet = C.addons.find((a) => a.id === "pets"), pct = C.offers.founding.active ? C.offers.founding.percent : 0;
      const got = await p.evaluate(() => {
        const n = window.__nr, out = [], box = document.querySelector("#pets"), t = (s) => document.querySelector(s).textContent;
        for (const s of ["regular", "deep", "move", "detail"]) for (const h of ["condo", "town", "house"]) for (const bd of [1, 3, 8]) for (const ba of [1, 2, 6]) for (const pets of [false, true]) {
          Object.assign(n.q, { s, t: h, bd, ba }); box.checked = pets; n.upd();
          out.push([s, h, bd, ba, pets, t("#reg").match(/\$(\d+)/)[1], t("#hb")]);
        }
        return out;
      });
      for (const [s, h, bd, ba, pets, reg, hb] of got) {
        const v = C.services[s], f = C.homeTypes[h].factor, beds = s === "detail" ? 1 : bd;
        const want = Math.round((v.base + (beds - 1) * v.perBed + (ba - 1) * v.perBath) * f / 5) * 5 + (pets ? pet.price : 0);
        const hrs = Math.max(1.5, Math.round((v.hours * f + (beds - 1) * 0.5 + (ba - 1) * (s === "detail" ? 0.75 : 0.5) + (pets ? pet.hours : 0)) / 0.5) * 0.5);
        assert(+reg === want, `${s} ${h} ${bd}/${ba}: $${reg}, expected $${want}`);
        assert(hb === (hrs % 1 ? Math.floor(hrs) + "½" : hrs) + " hours", `${s} ${h} ${bd}/${ba}: ${hb}, expected ${hrs} hours`);
      }
      // Through the controls, the first-visit price.
      await p.evaluate(() => { Object.assign(window.__nr.q, { s: "regular", t: "condo", bd: 1, ba: 1 }); document.querySelector("#pets").checked = false; window.__nr.upd(); document.querySelector("#price").scrollIntoView(); });
      await p.click('[data-k="bd"][data-d="1"]');
      await run(p, 3);
      const r = C.services.regular, two = r.base + r.perBed;
      assert(await p.textContent("#amt") === money(two * (100 - pct) / 100), "two bedrooms: " + await p.textContent("#amt"));
      assert(!p.errors.length, p.errors.join("; "));
    } finally { await br.close(); await b.close(); }
  });

  test("home 3d: the waitlist checks, sends once, and never says sent when it wasn't", async ({ browser }) => {
    const b = await buildWith(SOON);
    try {
      const p = await newPage(browser, { width: 390, height: 844, isMobile: true });
      await still(p);
      await p.goto(b.url + "/");
      const fill = async (n, z, e) => { await p.fill("#wn", n); await p.fill("#wp", z); await p.fill("#we", e); await p.click(".wf button[type=submit]"); };
      await fill("", "12345", "asha");
      const errs = await p.$$eval(".field-error:not([hidden])", (x) => x.map((e) => e.textContent));
      assert(errs.length === 3 && p.posts.length === 0, "each field says what to fix, and nothing is sent: " + errs.join(" | "));
      p.deliveryMode = "falsy";
      await fill("Asha", "m1b 2k3", "asha@example.com");
      await p.waitForSelector("[data-w-error]:not([hidden])");
      assert((await p.getAttribute("[data-w-error] a", "href")).startsWith("mailto:" + C.business.email) && !(await p.isVisible("[data-w-done]")), "a failure offers email and doesn't say you're on the list");
      p.deliveryMode = "ok";
      await p.click(".wf button[type=submit]");
      await p.waitForSelector("[data-w-done]:not([hidden])");
      assert((await p.textContent("[data-w-done]")).includes("You’re on the list, Asha."), await p.textContent("[data-w-done]"));
      const d = p.posts[p.posts.length - 1];
      assert(p.posts.length === 2 && d.Name === "Asha" && d["Email address"] === "asha@example.com" && d["Postal code"] === "M1B 2K3" && d.Area === "Scarborough", JSON.stringify(d));
      const seen = await p.evaluate(() => JSON.stringify((window.dataLayer || []).map((a) => Array.from(a))));
      assert(seen.includes("waitlist") && !/asha|M1B/i.test(seen), "analytics learns that someone joined, never who");
      const q = await newPage(browser, { width: 1280, height: 900 });
      await still(q);
      await q.goto(b.url + "/");
      await q.fill("#wn", "Lee"); await q.fill("#wp", "M5V 2T6"); await q.fill("#we", "lee@example.com"); await q.click(".wf button[type=submit]");
      await q.waitForSelector("[data-w-done]:not([hidden])");
      assert((await q.textContent("[data-w-done]")).includes("M5V is outside"), "outside the area, it says so");
      assert(/You join the waitlist/.test(read(b.dir, "privacy/index.html")), "the privacy policy covers the waitlist");
    } finally { await b.close(); }
  });

  test("home 3d: without WebGL, and with reduced motion, everything still reads and works", async ({ browser }) => {
    const b = await buildWith(SOON), br = await gl();
    try {
      const p = await newPage(browser, { width: 390, height: 844, isMobile: true });
      await p.addInitScript(() => { HTMLCanvasElement.prototype.getContext = () => null; });
      await p.goto(b.url + "/");
      assert(await p.evaluate(() => document.documentElement.classList.contains("flat")) && !(await p.isVisible("#gs")), "a still picture, and no game");
      await p.evaluate(() => document.querySelector("#price").scrollIntoView());
      await p.click('[data-k="ba"][data-d="1"]');
      const s = C.services.regular, pct = C.offers.founding.active ? C.offers.founding.percent : 0;
      assert(await p.textContent("#amt") === money((s.base + s.perBath) * (100 - pct) / 100), "the price still works: " + await p.textContent("#amt"));
      assert(!p.errors.length, p.errors.join("; "));
      const q = await newPage(br, { width: 1280, height: 800, reducedMotion: "reduce" });
      await q.goto(b.url + "/");
      await q.waitForTimeout(600);
      assert(!(await q.isVisible("#hold")) && !(await q.isVisible("#gs")), "nothing moves, so nothing to pause");
      assert(!q.errors.length, q.errors.join("; "));
    } finally { await br.close(); await b.close(); }
  });

  // Each frame is made to look 400 ms long, as on a computer with no graphics card.
  test("home 3d: a device too slow for the animation rests on a still picture, and can play it again", async () => {
    const b = await buildWith(SOON), br = await gl();
    try {
      const p = await newPage(br, { width: 390, height: 844, isMobile: true });
      await p.addInitScript(() => { let t = 0; window.requestAnimationFrame = (f) => setTimeout(() => f(t += 400), 4); });
      await p.goto(b.url + "/");
      await p.waitForSelector('#hold[aria-pressed="true"]');
      assert(await p.getAttribute("#hold", "aria-label") === "Play motion", "the button offers to play it");
      const before = await p.evaluate(() => window.__nr.T);
      await p.waitForTimeout(400);
      assert(await p.evaluate(() => window.__nr.T) === before, "and nothing moves on its own");
      await p.click("#hold");
      await p.waitForFunction((t) => window.__nr.T > t, before);
      assert(await p.getAttribute("#hold", "aria-pressed") === "false", "playing again is the visitor's choice, and it sticks");
      assert(!p.errors.length, p.errors.join("; "));
    } finally { await br.close(); await b.close(); }
  });

  test("home 3d: the cleaning game starts, finishes and stops", async () => {
    const b = await buildWith(SOON), br = await gl();
    try {
      const p = await newPage(br, { width: 1280, height: 800 });
      await still(p);
      await p.goto(b.url + "/");
      await run(p, 6);
      await p.click("#gs");
      await run(p, 1);
      assert(await p.isVisible("#hud"), "the score shows");
      await p.evaluate(() => { for (let y = -1; y <= 1; y += 0.07) for (let x = -1; x <= 1; x += 0.05) window.__nr.H.wipe(x, y, x <= -1); });
      await run(p, 2);
      assert(/^Spotless in \d+ seconds?$/.test(await p.textContent("#gh")), "a full wipe finishes it: " + await p.textContent("#gp"));
      await p.click("#ga"); await run(p, 1); await p.click("#gx"); await run(p, 1);
      assert(await p.isVisible("#gs") && !(await p.isVisible("#hud")), "it can be played again and stopped");
      assert(!p.errors.length, p.errors.join("; "));
    } finally { await br.close(); await b.close(); }
  });

  test("home 3d: once open, the waitlist is gone and the price leads into booking", async () => {
    const b = await buildWith(D3), br = await gl();
    try {
      const h = read(b.dir);
      assert(!/data-waitlist-form|Join the waitlist|Opening soon|data-soon/.test(h), "no trace of opening soon");
      assert(!/You join the waitlist/.test(read(b.dir, "privacy/index.html")), "nor in the privacy policy");
      const p = await newPage(br, { width: 1280, height: 900 });
      await still(p);
      await p.goto(b.url + "/");
      assert((await p.textContent(".bar .btn")).includes("Request a clean"), "the header books");
      await p.evaluate(() => { Object.assign(window.__nr.q, { s: "deep", t: "town", bd: 2, ba: 2 }); document.querySelector("#pets").checked = true; window.__nr.upd(); });
      assert((await p.getAttribute("#bk", "href")) === "book/?s=deep&h=town&bd=2&ba=2&x=pets", await p.getAttribute("#bk", "href"));
      const reg = +(await p.textContent("#reg")).match(/\$(\d+)/)[1], first = money(reg * (100 - (C.offers.founding.active ? C.offers.founding.percent : 0)) / 100);
      await p.goto(b.url + "/" + await p.getAttribute("#bk", "href"));
      assert((await p.textContent("main")).includes(first), "the booking form shows the same first-visit price, " + first);
      assert(!p.errors.length, p.errors.join("; "));
    } finally { await br.close(); await b.close(); }
  });
}
