import { createHash } from "node:crypto"
import type { Storefront } from "@/lib/config"
import { COPY } from "@/measure/visitor"
import { offlineHtml } from "./offline"

/**
 * The offline worker, one for each shop. What it may do:
 *
 * - Pages come from the network, always. Without a connection it shows a copy that was kept, marked
 *   as a copy, or the offline page.
 * - It keeps only the home, category, collection, brand and product pages of a country, and the pages its
 *   staff wrote, such as returns and articles. It fetches the copy
 *   itself, without cookies, so no copy can hold anybody's name, basket or prices.
 * - It never touches a form, basket, checkout, payment, order or account, or an address outside the
 *   shop's path. Caches belong to the whole host, so it only opens and deletes the shop's own.
 *
 * It is text because the browser runs it on its own, outside the app's bundle.
 */
export function workerSource(shop: Storefront, assetOrigin: string) {
  if (!shop.media.offline) return removal(shop)
  // The offline page is fetched when the worker changes, so the worker changes with that page.
  const page = createHash("sha256").update(shop.languages.map((l) => offlineHtml(shop, l)).join()).digest("hex").slice(0, 12)
  return `// ${page}\nconst S = ${JSON.stringify({ base: shop.publicPath, prefix: prefixOf(shop), assets: assetOrigin, languages: shop.languages, language: shop.defaultLanguage }).replace(/</g, "\\u003c")};\n${SOURCE}`
}
const prefixOf = (shop: Storefront) => `sf:${shop.id}:`

const removal = (shop: Storefront) => `self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => event.waitUntil((async () => {
  for (const name of await caches.keys()) if (name.startsWith(${JSON.stringify(prefixOf(shop))})) await caches.delete(name);
  await self.registration.unregister();
})()));
`

const SOURCE = String.raw`
const SHELL = S.prefix + "shell-1", FILES = S.prefix + "files-1", PAGES = S.prefix + "pages-1", PICTURES = S.prefix + "pictures-1";
const MOST = { [FILES]: 120, [PAGES]: 40, [PICTURES]: 80 };
// A copy is renewed when somebody opens the page again after this long, so no copy shows a price much older than the one they last saw.
const FRESH = 600000;
// A kept picture is asked for again after a day, so one that was taken down goes from this device too.
const DAY = 86400000;
const offlineUrl = (lang) => S.base + "/offline?lang=" + lang;

self.addEventListener("install", (event) => event.waitUntil((async () => {
  const shell = await caches.open(SHELL);
  await Promise.all(S.languages.map(async (lang) => {
    const answer = await fetch(offlineUrl(lang), { credentials: "omit", cache: "reload" });
    if (!answer.ok || answer.redirected) throw new Error("no offline page");
    await shell.put(offlineUrl(lang), answer);
  }));
  // Safe to take over at once: pages always come from the network, and files have a new name in each version.
  await self.skipWaiting();
})()));

self.addEventListener("activate", (event) => event.waitUntil((async () => {
  const keep = [SHELL, FILES, PAGES, PICTURES];
  for (const name of await caches.keys()) if (name.startsWith(S.prefix) && !keep.includes(name)) await caches.delete(name);
  await self.clients.claim();
})()));

// The name a page is kept under, or null when it may not be kept.
function keptName(url) {
  if (url.origin !== self.location.origin || !url.pathname.startsWith(S.base + "/")) return null;
  const rest = url.pathname.slice(S.base.length).replace(/\/+$/, "");
  if (!/^\/[a-z]{2}\/[a-z]{2}(\/(products|categories|collections|brands|articles)(\/[^/]+)*|\/pages\/[^/]+)?$/.test(rest) || /\/products\/[^/]+\/review$/.test(rest)) return null;
  const other = [...url.searchParams.keys()].filter((k) => k !== "page" && k !== "v");
  if (other.length) return null;
  const page = url.searchParams.get("page");
  return S.base + rest + (page && page !== "1" ? "?page=" + encodeURIComponent(page) : "");
}

async function trim(name) {
  const cache = await caches.open(name), keys = await cache.keys();
  await Promise.all(keys.slice(0, Math.max(0, keys.length - MOST[name])).map((k) => cache.delete(k)));
}

async function fromCacheFirst(event, name, options) {
  const cache = await caches.open(name);
  const had = await cache.match(event.request.url);
  if (had) return had;
  const answer = await fetch(event.request.url, options);
  if (answer.ok && !answer.redirected && answer.type !== "opaque") event.waitUntil(cache.put(event.request.url, answer.clone()).then(() => trim(name)).catch(() => {}));
  return answer;
}

const escape = (text) => text.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

async function keptPage(name) {
  const had = name && await (await caches.open(PAGES)).match(name);
  if (!had) return null;
  // The mark makes the page say it is a copy and takes its order buttons away, with styles alone.
  const html = (await had.text()).replace(/<html(?=[\s>])/, '<html data-kept="' + had.headers.get("x-kept-at") + '"');
  return new Response(html, { headers: had.headers });
}

async function offlinePage(url) {
  const lang = url.pathname.slice(S.base.length).split("/")[2];
  const shell = await caches.open(SHELL);
  const page = await shell.match(offlineUrl(S.languages.includes(lang) ? lang : S.language));
  if (!page) return Response.error();
  const pages = await caches.open(PAGES);
  const rows = [];
  for (const key of (await pages.keys()).reverse().slice(0, 20)) {
    const title = decodeURIComponent((await pages.match(key))?.headers.get("x-kept-title") ?? "");
    if (title) rows.push('<li><a href="' + escape(new URL(key.url).pathname + new URL(key.url).search) + '">' + escape(title) + "</a></li>");
  }
  const html = (await page.text()).replace("<!--kept-->", () => rows.join("")).replace('data-kept-count="0"', 'data-kept-count="' + rows.length + '"');
  return new Response(html, { status: 503, headers: page.headers });
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  const here = url.origin === self.location.origin;
  if (request.mode === "navigate") {
    if (!here || !url.pathname.startsWith(S.base + "/")) return;
    // Coming back from signing in or paying carries a one-time code: the browser handles it alone.
    if (/^\/(account|payment)(\/|$)/.test(url.pathname.slice(S.base.length))) return;
    event.respondWith(fetch(request).catch(async () => (await keptPage(keptName(url))) ?? offlinePage(url)));
  } else if (S.assets && url.origin === S.assets ? url.pathname.startsWith("/_next/static/") : !S.assets && here && url.pathname.startsWith("/_next/static/")) {
    event.respondWith(fromCacheFirst(event, FILES, { mode: "cors", credentials: "omit" }));
  } else if (here && url.pathname.startsWith(S.base + "/media/")) {
    // As the browser asked: a picture we could not resize may be sent on to its own site.
    event.respondWith((async () => {
      const had = await (await caches.open(PICTURES)).match(request.url);
      if (had && !(Date.now() - Date.parse(had.headers.get("date")) < DAY)) event.waitUntil(renewPicture(request.url).catch(() => {}));
      return had ?? pictureFromNetwork(event);
    })());
  }
});

async function pictureFromNetwork(event) {
  const answer = await fetch(event.request);
  if (answer.ok && !answer.redirected && answer.type === "basic") {
    // Copied now: once the browser has begun to read the answer, it can't be copied.
    const copy = answer.clone();
    event.waitUntil(caches.open(PICTURES).then((c) => c.put(event.request.url, copy)).then(() => trim(PICTURES)).catch(() => {}));
  }
  return answer;
}

// The kept one is shown meanwhile, and stays when the shop can't be reached.
async function renewPicture(address) {
  const answer = await fetch(address, { redirect: "manual" });
  const cache = await caches.open(PICTURES);
  if (answer.status === 404 || answer.status === 410) await cache.delete(address);
  else if (answer.ok) await cache.put(address, answer);
}

// The page asks for its own copy once it has finished loading, so keeping never slows a visit.
self.addEventListener("message", (event) => {
  if (event.data?.type !== "keep" || typeof event.data.url !== "string") return;
  event.waitUntil(keep(event.data.url).catch(() => {}));
});
async function keep(address) {
  const name = keptName(new URL(address, self.location.origin));
  if (!name) return;
  const cache = await caches.open(PAGES);
  const had = await cache.match(name);
  if (had && Date.now() - Date.parse(had.headers.get("x-kept-at")) < FRESH) return;
  const answer = await fetch(name, { credentials: "omit", cache: "no-store", headers: { "${COPY}": "1" } });
  if (answer.status === 404 || answer.status === 410) { await cache.delete(name); return; }
  if (!answer.ok || answer.redirected || !(answer.headers.get("content-type") ?? "").startsWith("text/html")) return;
  const html = await answer.text();
  const entities = { "&amp;": "&", "&lt;": "<", "&gt;": ">", "&quot;": '"', "&#x27;": "'", "&#39;": "'" };
  const title = (html.match(/<title>([^<]*)/)?.[1] ?? "").replace(/&(amp|lt|gt|quot|#x27|#39);/g, (e) => entities[e]).slice(0, 120);
  const headers = new Headers(answer.headers);
  for (const h of ["content-encoding", "content-length", "transfer-encoding"]) headers.delete(h);
  headers.set("x-kept-at", new Date().toISOString());
  headers.set("x-kept-title", encodeURIComponent(title));
  // Put last, so that the oldest copy is the first to go.
  await cache.delete(name);
  await cache.put(name, new Response(html, { headers }));
  await trim(PAGES);
}
`
