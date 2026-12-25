/**
 * Sends one path of a website (example.com/shop) to the shop's own server and leaves the rest of
 * the website alone. It runs on Cloudflare, on the routes in wrangler.jsonc.
 *
 * Crawlers read robots.txt only at the top of a host name. So the website's own file gets the shop's
 * lines at its end, while the shop is open to everybody. The file itself is never changed.
 *
 * SHOP_PATH  the public path, such as /shop
 * SHOP_HOST  the host name of the shop's server
 * EDGE_KEY   secret, the same value as on the shop's server: it proves a request came through here
 *
 * TESTERS_ONLY  with any value, only a tester sees the shop. Everybody else gets what the website says
 *               at this path, as if the shop were not there. For practice orders at the real address.
 * TESTER_KEY    secret. Opening /shop?tester=<key> once makes this browser a tester's for two days
 */
const GONE = new Set([502, 503, 504, 520, 521, 522, 523, 524, 525, 526, 530])
// Long enough for the server's router to notice that a copy stopped, about two seconds.
const PAUSES_MS = [700, 1500]
const TESTER = "shop-tester"

export default {
  async fetch(request, env) {
    const url = new URL(request.url)
    const path = env.SHOP_PATH
    if (url.pathname === "/robots.txt") return robots(request, env)
    // The route ends in * so that addresses with a query match too. That also lets in /shopping.
    if (url.pathname !== path && !url.pathname.startsWith(`${path}/`)) return fetch(request)
    if (url.protocol === "http:") return Response.redirect(`https://${url.host}${url.pathname}${url.search}`, 301)
    if (env.TESTERS_ONLY) {
      const key = env.TESTER_KEY
      if (!key) return fetch(request)
      if (url.searchParams.get("tester") === key) {
        // To an address without the key, so it is in no history, referrer or log after this.
        return new Response(null, { status: 303, headers: { location: `https://${url.host}${path}`, "cache-control": "no-store", "referrer-policy": "no-referrer", "set-cookie": `${TESTER}=${encodeURIComponent(key)}; Path=${path}; Max-Age=172800; Secure; HttpOnly; SameSite=Lax` } })
      }
      const cookies = (request.headers.get("cookie") ?? "").split(/;\s*/)
      if (!cookies.includes(`${TESTER}=${encodeURIComponent(key)}`)) return fetch(request)
    }
    if (!env.EDGE_KEY) return away("the edge key is not set")

    const headers = new Headers(request.headers)
    // Set here and never taken from the visitor.
    headers.set("x-edge-key", env.EDGE_KEY)
    headers.set("x-client-ip", request.headers.get("cf-connecting-ip") ?? "")
    const reading = request.method === "GET" || request.method === "HEAD"
    const picture = reading && url.pathname.startsWith(`${path}/media/`)
    const to = `https://${env.SHOP_HOST}${url.pathname}${url.search}`
    const ask = () => fetch(to, {
      method: request.method, headers, body: reading ? undefined : request.body, redirect: "manual",
      // Resized pictures may be kept, for as long as the shop says. Nothing else is: a page can hold a basket.
      ...(picture ? { cf: { cacheEverything: true } } : { cache: "no-store" }),
    })

    let why = ""
    // A form is sent once only, so nothing can be ordered twice.
    for (const pause of reading ? [...PAUSES_MS, 0] : [0]) {
      try {
        const answer = await ask()
        why = await down(answer)
        if (!why) return answer
      } catch (error) {
        why = error instanceof Error ? error.message : "no answer"
      }
      if (pause) await new Promise((done) => setTimeout(done, pause))
    }
    return away(why)
  },
}

/** The website's robots.txt with the shop's at its end. Whatever goes wrong with ours, theirs goes out as it is. */
async function robots(request, env) {
  const theirs = await fetch(request)
  if (env.TESTERS_ONLY || !env.EDGE_KEY || request.method !== "GET" || theirs.status !== 200 || !/^text\/plain/.test(theirs.headers.get("content-type") ?? "")) return theirs
  let ours = ""
  try {
    const answer = await fetch(`https://${env.SHOP_HOST}${env.SHOP_PATH}/robots.txt`, { headers: { "x-edge-key": env.EDGE_KEY }, redirect: "manual", signal: AbortSignal.timeout(3000) })
    if (answer.status === 200 && /^text\/plain/.test(answer.headers.get("content-type") ?? "")) ours = (await answer.text()).trim()
  } catch { /* the shop is away */ }
  if (!ours) return theirs
  const text = await theirs.text(), headers = new Headers(theirs.headers)
  for (const name of ["content-length", "content-encoding", "etag"]) headers.delete(name)
  return new Response(text.includes(ours) ? text : `${text.trimEnd()}\n\n# The shop at ${env.SHOP_PATH}\n${ours}\n`, { status: 200, headers })
}

/** Why this answer means that the shop itself did not answer, or "". */
async function down(answer) {
  // A shop that is closed for now says so itself.
  if (answer.headers.get("x-shop-closed")) return ""
  if (GONE.has(answer.status)) return `status ${answer.status}`
  // The server's own router says this while no copy of the shop is ready. Search engines must not
  // read it as "this page is gone".
  if (answer.status === 404 && answer.headers.get("content-length") === "19" && (await answer.clone().text()) === "404 page not found\n") return "no copy of the shop is ready"
  return ""
}

function away(why) {
  console.error(JSON.stringify({ event: "shop_away", why }))
  const page = `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Back in a moment</title>
<body style="font:18px/1.5 system-ui,sans-serif;max-width:32rem;margin:15vh auto;padding:0 1rem"><h1>Back in a moment</h1><p>The shop is not answering right now. Please try again in a minute. Your basket is kept.</p><p lang="fr">La boutique ne répond pas pour le moment. Veuillez réessayer dans une minute. Votre panier est conservé.</p></body></html>`
  return new Response(page, { status: 503, headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store", "retry-after": "60", "x-content-type-options": "nosniff" } })
}
