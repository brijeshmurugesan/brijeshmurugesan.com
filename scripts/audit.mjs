#!/usr/bin/env node
/**
 * Site audit: SEO, crawlability, headers, structured data, and (if Playwright is installed) a browser smoke test.
 *
 *   npm run build && npm start        # in one terminal
 *   npm run audit:site                # in another; pass a URL to audit a deployment: node scripts/audit.mjs https://brijeshmurugesan.com
 *   AUDIT_SKIP_PHONE=1 npm run audit:site   # skip the (slower) six-device phone matrix; run it alone with: npm run audit:phone
 */
import { runPhoneAudit } from "./audit-phone.mjs";

const BASE = (process.argv[2] || process.env.AUDIT_URL || "http://localhost:3000").replace(/\/$/, "");
let pass = 0;
const failures = [];
const warnings = [];

const ok = (name) => { pass++; console.log(`  ✓ ${name}`); };
const bad = (name, detail = "") => { failures.push(name); console.log(`  ✗ ${name}${detail ? ` (${detail})` : ""}`); };
const warn = (name, detail = "") => { warnings.push(name); console.log(`  ! ${name}${detail ? ` (${detail})` : ""}`); };
const check = (cond, name, detail) => (cond ? ok(name) : bad(name, detail));
const section = (t) => console.log(`\n${t}`);

const get = (path, init) => fetch(new URL(path, BASE), { redirect: "manual", ...init });
const attr = (tag, name) => tag.match(new RegExp(`${name}="([^"]*)"`))?.[1];
const metaOf = (html, key, val) => {
  const tag = (html.match(/<meta [^>]*>/g) || []).find((m) => m.includes(`${key}="${val}"`));
  return tag ? attr(tag, "content") : undefined;
};

const home = await get("/");
const html = await home.text();

section("Home page");
check(home.status === 200, "GET / returns 200", home.status);
check(/text\/html/.test(home.headers.get("content-type") || ""), "serves text/html");
check(/<html[^>]*lang="en"/.test(html), "html has lang=en");
const vp = html.match(/<meta name="viewport" content="([^"]*)"/)?.[1] || "";
check(/width=device-width/.test(vp) && /initial-scale=1/.test(vp), "responsive viewport meta", vp);
check(!/viewport-fit=cover/.test(vp), "no viewport-fit=cover: iPhone Safari's bottom toolbar must not be able to cover the bottom controls", vp);
check(!/user-scalable=no|maximum-scale=1(\.0)?\b/.test(vp), "pinch-zoom is not disabled for accessibility", vp);

section("Title & description");
const title = html.match(/<title>([^<]*)<\/title>/)?.[1] || "";
check(title.length >= 20 && title.length <= 65, "title length 20-65", `${title.length}: ${title}`);
const desc = metaOf(html, "name", "description") || "";
check(desc.length >= 70 && desc.length <= 170, "meta description length 70-170", String(desc.length));
const canonical = html.match(/<link rel="canonical" href="([^"]+)"/)?.[1];
check(/^https:\/\/brijeshmurugesan\.com\/?$/.test(canonical || ""), "canonical points at the production origin", canonical);
check(!/noindex/i.test(metaOf(html, "name", "robots") || ""), "page is not noindex");
check((metaOf(html, "name", "googlebot") || "").includes("max-image-preview:large"), "googlebot max-image-preview:large");

section("Crawlable content");
const h1s = html.match(/<h1[\s>]/g) || [];
check(h1s.length === 1, "exactly one <h1>", String(h1s.length));
const h2s = (html.match(/<h2[\s>]/g) || []).length;
check(h2s >= 5, "server-rendered <h2> sections for crawlers", String(h2s));
const text = html.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/g, " ").replace(/<[^>]+>/g, " ");
for (const phrase of ["Johns Hopkins", "SeaFlux", "NC State", "DECA", "Satellite Conjunction", "Concord"]) {
  check(text.includes(phrase) || text.includes(phrase.replace("NC State", "North Carolina State")), `text version mentions "${phrase}"`);
}
const imgs = html.match(/<img\b[^>]*>/g) || [];
check(imgs.every((i) => /\balt="/.test(i)), `every <img> has alt (${imgs.length} in initial HTML)`);

section("Open Graph & Twitter");
for (const [k, v] of [["property", "og:title"], ["property", "og:description"], ["property", "og:url"], ["property", "og:image"], ["property", "og:image:width"], ["name", "twitter:card"], ["name", "twitter:image"]]) {
  check(!!metaOf(html, k, v), `${v} present`);
}
check(metaOf(html, "name", "twitter:card") === "summary_large_image", "twitter:card is summary_large_image");
for (const prop of ["og:image", "twitter:image"]) {
  const u = metaOf(html, prop === "og:image" ? "property" : "name", prop);
  if (!u) continue;
  const r = await get(new URL(u, BASE).pathname);
  check(r.status === 200 && /image\//.test(r.headers.get("content-type") || ""), `${prop} resolves to an image`, `${r.status} ${r.headers.get("content-type")}`);
}

section("Structured data (JSON-LD)");
const ld = html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)?.[1];
let graph = [];
try { graph = JSON.parse(ld)["@graph"] ?? []; ok("JSON-LD parses"); } catch (e) { bad("JSON-LD parses", e.message); }
const types = graph.map((n) => n["@type"]);
for (const t of ["Person", "WebSite", "ProfilePage", "ScholarlyArticle"]) check(types.includes(t), `JSON-LD has ${t}`);
const person = graph.find((n) => n["@type"] === "Person");
check(person?.sameAs?.length >= 3, "Person.sameAs lists profiles");
check(!!person?.image && !!person?.jobTitle, "Person has image and jobTitle");

section("robots.txt, sitemap, manifest, icons");
const robots = await (await get("/robots.txt")).text();
check(/User-Agent: \*/i.test(robots) && /Allow: \//i.test(robots), "robots.txt allows all crawlers");
check(!/Disallow: \/\s*$/im.test(robots), "robots.txt does not block the site");
check(/Sitemap: https:\/\/brijeshmurugesan\.com\/sitemap\.xml/.test(robots), "robots.txt links the sitemap");
const sm = await (await get("/sitemap.xml")).text();
const locs = [...sm.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
check(locs.length >= 1, `sitemap lists URLs (${locs.length})`);
check(/<lastmod>/.test(sm), "sitemap has lastmod");
for (const loc of locs) {
  const r = await get(new URL(loc).pathname, { method: "HEAD" });
  check(r.status === 200, `sitemap URL resolves: ${new URL(loc).pathname}`, r.status);
}
const mf = await get("/manifest.webmanifest");
check(mf.status === 200, "web manifest resolves", mf.status);
try {
  const manifest = await (await get("/manifest.webmanifest")).json();
  const sizes = (manifest.icons || []).map((i) => i.sizes);
  check(sizes.includes("192x192") && sizes.includes("512x512"), "manifest has 192 and 512 px icons (installable on Android)", sizes.join(", "));
  check((manifest.icons || []).some((i) => i.purpose === "maskable"), "manifest has a maskable icon");
  for (const i of manifest.icons || []) {
    const r = await get(i.src, { method: "HEAD" });
    check(r.status === 200, `manifest icon resolves: ${i.src}`, r.status);
  }
  check(manifest.display === "standalone" && manifest.start_url === "/", "manifest opens as a standalone app at /");
} catch (e) { bad("manifest parses", e.message); }
for (const icon of ["/icon.svg", "/apple-icon.png"]) {
  const r = await get(icon);
  check(r.status === 200, `${icon} resolves`, r.status);
}
check(/<link rel="icon"/.test(html) && /<link rel="apple-touch-icon"/.test(html), "icon + apple-touch-icon linked");
{
  // the site icon is the original stick-figure head: a white face with a black outline, dot eyes and a smile (no colours, no hair)
  const svg = await (await get("/icon.svg")).text();
  check(/fill="#ffffff"/i.test(svg) && /#1d1b16/i.test(svg) && !/#f6c94a|#3a261b|#e5484d/i.test(svg), "site icon is the original white stick-figure head");
}

section("Links & assets referenced by the page");
const hrefs = new Set();
for (const m of html.matchAll(/(?:href|src)="(\/[^"#]*)"/g)) if (!m[1].startsWith("/_next/") && !m[1].startsWith("//")) hrefs.add(m[1]);
for (const p of hrefs) {
  const r = await get(p, { method: "HEAD" });
  if (r.status === 200) ok(`link ok: ${p}`); else bad(`link ok: ${p}`, r.status);
}
for (const p of ["/about-brijesh.jpg", "/resume-page.webp", "/Brijesh_Murugesan_Resume.pdf", "/deca/finance-operations-research-report.pdf", "/home/photo-01-thumb.jpg", "/deca/photo-01-thumb.jpg", "/logos/seaflux.png"]) {
  const r = await get(p, { method: "HEAD" });
  check(r.status === 200, `asset resolves: ${p}`, r.status);
}

section("Redirects & 404");
const ex = await get("/explore");
check([301, 302, 307, 308].includes(ex.status) && ex.headers.get("location")?.replace(BASE, "") === "/", "/explore redirects to /", `${ex.status} ${ex.headers.get("location")}`);
const nf = await get("/definitely-not-a-page");
const nfHtml = await nf.text();
check(nf.status === 404, "unknown URL returns a real 404 (no soft-404)", nf.status);
check(/noindex/.test(nfHtml), "404 page is noindex");

section("Security & performance headers");
const h = home.headers;
check(h.get("x-content-type-options") === "nosniff", "X-Content-Type-Options: nosniff");
check(!!h.get("x-frame-options"), "X-Frame-Options set");
check(!!h.get("referrer-policy"), "Referrer-Policy set");
check(/max-age=\d{7,}/.test(h.get("strict-transport-security") || ""), "HSTS set");
check(!!h.get("permissions-policy"), "Permissions-Policy set");
check(!h.get("x-powered-by"), "X-Powered-By hidden");
const enc = (await get("/", { headers: { "accept-encoding": "gzip" } })).headers.get("content-encoding");
check(!!enc, "response is compressed", String(enc));
const photo = await get("/home/photo-01.jpg", { method: "HEAD" });
check(/max-age=\d{6,}/.test(photo.headers.get("cache-control") || ""), "photos are cached long-term", photo.headers.get("cache-control"));
const kb = Buffer.byteLength(html) / 1024;
(kb < 400 ? ok : warn)(`HTML payload ${kb.toFixed(0)} KB`);
const largest = await Promise.all(["/deca/finance-operations-research-report.pdf", "/Brijesh_Murugesan_Resume.pdf"].map(async (p) => [p, +(await get(p, { method: "HEAD" })).headers.get("content-length")]));
for (const [p, n] of largest) if (n > 5 * 1024 * 1024) warn(`large file ${p}: ${(n / 1048576).toFixed(1)} MB (consider compressing)`);

// ---- optional browser pass -------------------------------------------------------------------
let chromium;
try { ({ chromium } = await import("playwright")); } catch { try { ({ chromium } = (await import("node:module")).createRequire(import.meta.url)("playwright")); } catch { /* not installed */ } }
section("Browser smoke test");
if (!chromium) {
  warn("Playwright not installed, skipping browser tests");
} else {
  const browser = await chromium.launch();
  for (const [name, viewport, opts] of [["desktop", { width: 1440, height: 900 }, {}], ["mobile", { width: 390, height: 844 }, { hasTouch: true, isMobile: true }]]) {
    const ctx = await browser.newContext({ viewport, ...opts });
    const page = await ctx.newPage();
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
    page.on("requestfailed", (r) => errors.push(`request failed: ${r.url()}`));
    page.on("response", (r) => { if (r.status() >= 400) errors.push(`${r.status()} ${r.url()}`); });
    await page.goto(BASE, { waitUntil: "networkidle" });
    const play = page.getByRole("button", { name: /play/i });
    await play.waitFor({ timeout: 30000 });
    check(true, `[${name}] loads and shows the Play button`);
    await play.click();
    await page.waitForTimeout(800);
    if (name === "desktop") {
      const zoom = () => page.evaluate(() => new DOMMatrixReadOnly(getComputedStyle(document.querySelector("div.fixed.inset-0 > div.origin-top-left")).transform).a);
      const z0 = await zoom();
      await page.mouse.move(700, 450);
      await page.mouse.wheel(0, -500);
      await page.waitForTimeout(800);
      const z1 = await zoom();
      check(z1 > z0 * 1.1, "[desktop] mouse wheel zooms the map in", `${z0.toFixed(2)} -> ${z1.toFixed(2)}`);
      await page.mouse.wheel(0, 1200);
      await page.waitForTimeout(900);
      const z2 = await zoom();
      check(z2 < z1 * 0.9, "[desktop] mouse wheel zooms the map out", `${z1.toFixed(2)} -> ${z2.toFixed(2)}`);
      await page.getByRole("button", { name: /zoom in/i }).click();
      await page.waitForTimeout(700);
      check((await zoom()) > z2 * 1.1, "[desktop] the + zoom button still works");
      await page.getByRole("button", { name: /^home$/i }).click().catch(() => {});
      await page.waitForTimeout(500);
    }
    const unnamed = await page.$$eval("button, [role=button]", (els) => els.filter((e) => !(e.getAttribute("aria-label") || e.textContent || e.getAttribute("title") || "").trim()).length);
    check(unnamed === 0, `[${name}] every button has an accessible name`, String(unnamed));
    const noAlt = await page.$$eval("img", (els) => els.filter((e) => !e.hasAttribute("alt")).length);
    check(noAlt === 0, `[${name}] every rendered image has alt`);
    // "About me" lives on the map (place 3), not in the bottom bar
    check((await page.getByRole("button", { name: "Map", exact: true }).locator("..").getByRole("button", { name: /about me/i }).count()) === 0, `[${name}] no About me button in the bottom bar`);
    if (name === "desktop") {
      await page.locator('nav[aria-label="Places"] button').nth(1).dblclick(); // teleport to place 2 (About me)
      await page.waitForTimeout(3600);
      await page.keyboard.press("e"); // E must work straight after clicking a chip (no manual blur)
      await page.waitForTimeout(2500);
      const dlg = page.getByRole("dialog", { name: /about me/i });
      check(await dlg.isVisible().catch(() => false), `[${name}] About me opens at place 2`);
      check((await dlg.locator("img").count()) >= 1, `[${name}] About panel shows the photo`);
      await page.keyboard.press("Escape");
      await page.waitForTimeout(400);
    }
    // keyboard movement shouldn't throw, and no key may draw a focus ring (a red bracket once appeared) around a chip that was just clicked
    if (name === "desktop") {
      const chip = page.locator('nav[aria-label="Places"] button').nth(2);
      let ringFor = [];
      for (const key of ["d", "Shift", "Escape", "x", "w", "ArrowUp"]) { // (Enter, Space and E open the place he stands at, by design)
        await chip.click();
        await page.keyboard.down(key);
        await page.waitForTimeout(200);
        const ring = await page.evaluate(() => { const el = document.activeElement; return !!(el && el !== document.body && el.matches(":focus-visible")); });
        await page.keyboard.up(key);
        if (ring) ringFor.push(key);
      }
      check(ringFor.length === 0, "[desktop] no key draws a focus ring around a chip that was just clicked", ringFor.join(", "));
      // the keyboard still works for people who use it: Tab focuses a chip and shows a visible (dark, inside) ring
      await chip.click();
      await page.keyboard.press("Tab");
      const tab = await page.evaluate(() => { const el = document.activeElement; const cs = el ? getComputedStyle(el) : null; return el && el !== document.body ? { ring: el.matches(":focus-visible") && cs.outlineStyle === "solid", color: cs.outlineColor } : null; });
      check(!!tab && tab.ring && tab.color === "rgb(29, 27, 22)", "[desktop] Tab still shows a plain dark focus ring for keyboard users", JSON.stringify(tab));
      await page.mouse.click(700, 500);
      await page.waitForTimeout(150);
    }
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
    check(!overflow, `[${name}] no horizontal overflow`);
    check(errors.length === 0, `[${name}] no console errors / failed requests`, errors.slice(0, 3).join(" | "));
    await ctx.close();
  }
  await browser.close();
  if (!process.env.AUDIT_SKIP_PHONE) await runPhoneAudit({ BASE, chromium, check, warn, section });
}

console.log(`\n${pass} passed, ${failures.length} failed, ${warnings.length} warnings`);
if (failures.length) { console.log("Failures:\n - " + failures.join("\n - ")); process.exit(1); }
