// What search engines and search visitors depend on: titles that fit, descriptions that keep their promises, no dead ends
// while it's opening soon, honest dates in the sitemap, and links between pages that belong together.
import fs from "node:fs";
import path from "node:path";
import { test, assert, loadConfig, built, buildWith, buildError, runBuild } from "./lib.mjs";

const LIVE = 'window.NR_CONFIG.homePage = "3d"; window.NR_CONFIG.launch.open = false;'; // opening soon, with the waitlist on the 3D home page
const C = loadConfig(), SITE = C.siteUrl.replace(/\/$/, "");
const dec = (s) => s.replace(/&amp;/g, "&").replace(/&#39;/g, "'").replace(/&quot;/g, '"');
const sitemap = (dir) => Object.fromEntries([...fs.readFileSync(path.join(dir, "sitemap.xml"), "utf8").matchAll(/<loc>([^<]+)<\/loc><lastmod>([^<]+)<\/lastmod>/g)].map((m) => [m[1].replace(SITE, ""), m[2]]));
const read = (dir, pg) => fs.readFileSync(path.join(dir, pg, "index.html"), "utf8");
const title = (h) => dec(h.match(/<title>([\s\S]*?)<\/title>/)[1]);
const desc = (h) => dec(h.match(/<meta name="description" content="([^"]*)"/)[1]);
const h1 = (h) => dec(h.match(/<h1[^>]*>([\s\S]*?)<\/h1>/)[1].replace(/<[^>]+>/g, "")).replace(/\s+/g, " ").trim();
const ld = (h) => [...h.matchAll(/<script type="application\/ld\+json">(.*?)<\/script>/gs)].map((m) => JSON.parse(m[1]));
const main = (h) => h.match(/<main[\s\S]*<\/main>/)[0];

export default async function () {
  test("seo: every title fits in Google's results and no two pages share a title or a description", async () => {
    const b = await buildWith(LIVE);
    try {
      for (const dir of [b.dir, built()]) {
        const seen = {};
        for (const pg of Object.keys(sitemap(dir))) {
          const h = read(dir, pg), t = title(h), d = desc(h);
          assert(t.length >= 20 && t.length <= 60, `${pg}: the title is ${t.length} characters: "${t}"`);
          assert(d.length >= 70 && d.length <= 160, `${pg}: the description is ${d.length} characters: "${d}"`);
          assert(!seen[t] && !seen[d], `${pg}: the same title or description as ${seen[t] || seen[d]}`);
          seen[t] = seen[d] = pg;
          assert(/<meta name="robots" content="max-image-preview:large">/.test(h), `${pg}: search engines may show a large picture`);
        }
      }
    } finally { await b.close(); }
    assert(/its title is \d+ characters/.test(buildError('window.NR_CONFIG.areas[0].name = "A district with a very long name that nobody could fit";')), "the build stops at a title that's too long");
  });

  test("seo: the service and its place are in every service page's heading and title", async () => {
    for (const s of [...Object.values(C.services), ...Object.values(C.quoteServices)]) {
      const h = read(built(), `services/${s.slug}/`);
      assert(/in Scarborough & North York$/.test(h1(h)), `${s.slug}: the h1 says where: "${h1(h)}"`);
      assert(/ in Scarborough & North York/.test(title(h)), `${s.slug}: so does the title: "${title(h)}"`);
    }
  });

  test("seo: while it's opening soon, no page promises a booking or leaves a visitor at a dead end", async () => {
    const b = await buildWith(LIVE);
    try {
      const map = sitemap(b.dir);
      assert(!("/book/" in map) && /<meta name="robots" content="noindex">/.test(read(b.dir, "book/")), "the page that only says so stays out of Google");
      for (const pg of [...Object.keys(map), "/book/"]) {
        const h = read(b.dir, pg);
        assert(!/two minutes/i.test(desc(h)), `${pg}: the description promises a booking: "${desc(h)}"`);
        // The header and the phone bar lead to /book/, which explains; nothing in the page itself does.
        assert(!/href="[^"]*book\/[?"]/.test(main(h)), `${pg}: a link in the page leads to "Not taking bookings yet"`);
        if (!/^\/(guides\/|policies\/|privacy\/)?$/.test(pg)) assert(/href="[^"]*#waitlist"/.test(main(h)), `${pg}: no way to the waitlist`);
      }
    } finally { await b.close(); }
    assert("/book/" in sitemap(built()) && !/noindex/.test(read(built(), "book/")), "once open, the booking page is back in the sitemap");
  });

  test("seo: a page's date in the sitemap moves only when the page does", async () => {
    const b = await buildWith(LIVE);
    try {
      const file = path.join(b.dir, "sitemap.xml"), old = "2026-11-11";
      const age = () => fs.writeFileSync(file, fs.readFileSync(file, "utf8").replace(/<lastmod>[^<]+</g, `<lastmod>${old}<`));
      age();
      runBuild(b.dir, LIVE);
      const guide = (pg) => /^\/guides\/.+/.test(pg); // the guides carry their own dates
      let moved = Object.entries(sitemap(b.dir)).filter(([pg, d]) => !guide(pg) && d !== old).map(([pg]) => pg);
      assert(!moved.length, "nothing changed, yet these moved: " + moved.join(", "));
      runBuild(b.dir, LIVE + 'window.NR_CONFIG.neighbourhoods[0].homes += " One more true sentence.";');
      moved = Object.entries(sitemap(b.dir)).filter(([pg, d]) => !guide(pg) && d !== old).map(([pg]) => pg);
      const hood = C.neighbourhoods[0];
      assert(moved.length === 1 && moved[0] === `/areas/${hood.district}/${hood.slug}/`, "only the changed page moves: " + moved.join(", "));
    } finally { await b.close(); }
  });

  test("seo: every guide is linked from other pages' own words, and links on to a service", async () => {
    const pages = Object.keys(sitemap(built())), inbound = {};
    for (const pg of pages) for (const m of main(read(built(), pg)).matchAll(/href="[./]*(guides\/[a-z0-9-]+\/)"/g)) (inbound["/" + m[1]] ||= new Set()).add(pg);
    for (const g of pages.filter((p) => /^\/guides\/.+/.test(p))) {
      const from = [...(inbound[g] || [])].filter((p) => p !== g);
      assert(from.length >= 4, `${g}: linked from ${from.length} pages: ${from.join(", ")}`);
      assert(/href="[./]*(services|pricing)\//.test(main(read(built(), g)).match(/class="article-body"[\s\S]*<\/article>/)[0]), `${g}: no link to a service or a price`);
    }
  });

  test("seo: the condo page has the condo prices, and says nothing the price list doesn't", async () => {
    const h = read(built(), "services/condo-cleaning/"), m = main(h);
    const price = (k, bd, ba) => { const s = C.services[k]; return Math.round((s.base + (bd - 1) * s.perBed + (ba - 1) * s.perBath) / 5) * 5; };
    for (const k of ["regular", "deep", "move"]) for (const [bd, ba] of [[1, 1], [2, 1], [2, 2], [3, 2]])
      assert(m.includes(`data-price="${k}:${bd}:${ba}:condo">$${price(k, bd, ba)}<`), `${k}, ${bd} bed ${ba} bath: should be $${price(k, bd, ba)}`);
    const node = ld(h).find((n) => n["@type"] === "Service");
    assert(node.url === SITE + "/services/condo-cleaning/" && node.offers.price === C.services.regular.base, "its structured data gives the same price");
    assert(ld(h).some((n) => n["@type"] === "FAQPage"), "and its questions");
  });

  test("seo: the founder is one person, in the business's data and in every guide", async () => {
    for (const pg of Object.keys(sitemap(built()))) {
      const nodes = ld(read(built(), pg)), owner = nodes[0].founder;
      assert(owner["@id"] === SITE + "/#owner" && owner.url === SITE + "/vision/", `${pg}: ${JSON.stringify(owner)}`);
      const a = nodes.find((n) => n["@type"] === "Article");
      if (a) assert(JSON.stringify(a.author) === JSON.stringify(owner), `${pg}: the author should be the founder`);
    }
  });

  test("seo: a wrong address says so and offers somewhere to go", async () => {
    const h = fs.readFileSync(built("404.html"), "utf8");
    assert(h1(h) === "Page not found." && /noindex/.test(h), "it doesn't claim the page moved: " + h1(h));
    const links = [...h.matchAll(/<a[^>]*href="\/([^"]*)"/g)].map((x) => x[1]);
    assert(links.length >= 8 && links.every((l) => fs.existsSync(built(l, "index.html"))), "and every link on it works: " + links.join(", "));
  });
}
