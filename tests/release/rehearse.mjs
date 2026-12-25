// A whole release on this computer, with the real image, the real compose file, the same router
// (Traefik) as Dokploy, the real /intl Worker in Cloudflare's own runtime, a pretend Medusa and a
// pretend website.
//   node tests/release/rehearse.mjs <image built with production's ASSET_ORIGIN>
// It needs Docker and `pnpm install --ignore-workspace` in edge/.
import assert from "node:assert/strict"
import { execFileSync } from "node:child_process"
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs"
import { createRequire } from "node:module"
import https from "node:https"
import { tmpdir } from "node:os"
import { check } from "../../deploy/check-live.mjs"
import { opened } from "../../deploy/opening.mjs"
import { back as goBack, byAge, payments, publish } from "../../deploy/release.mjs"
import { render } from "../../deploy/render.mjs"
import { watched } from "../../deploy/watched.mjs"
import { medusa } from "../web/medusa.mjs"

const { convertV4MiniflareOptions, Miniflare, Response: WorkerResponse } = createRequire(new URL("../../edge/package.json", import.meta.url))("miniflare")
const built = process.argv[2]
const root = new URL("../..", import.meta.url).pathname, dir = mkdtempSync(`${tmpdir()}/release-`)
const [shop] = JSON.parse(readFileSync(`${root}config/cetech.json`, "utf8")), hosting = shop.hosts[0], base = shop.publicOrigin + shop.publicPath
const KEY = "test-only-edge-key", PORT = 8443, BACK = 4900
const docker = (...a) => execFileSync("docker", a, { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim()
const quiet = (...a) => { try { return docker(...a) } catch { return "" } }
const compose = (...a) => docker("compose", "-p", "shop-rehearsal", "--env-file", `${dir}/.env`, "-f", `${dir}/compose.yml`, ...a)
const step = (words) => console.log(`\n== ${words}`)

/** The road from Cloudflare to the server: the shop's host goes to Traefik, everything else is the website. */
const seen = []
async function outside(request) {
  const url = new URL(request.url)
  seen.push({ host: url.host, path: url.pathname, headers: Object.fromEntries(request.headers), cache: request.headers.get("cache-control") })
  if (url.host !== hosting) return new WorkerResponse(`the website: ${url.pathname}${url.search}`)
  const body = request.body ? Buffer.from(await request.arrayBuffer()) : undefined
  return new Promise((done, fail) => {
    const headers = Object.fromEntries([...request.headers].filter(([k]) => !["host", "transfer-encoding", "content-length"].includes(k)))
    if (body) headers["content-length"] = body.length
    const out = https.request({ host: "127.0.0.1", port: PORT, servername: hosting, rejectUnauthorized: false, method: request.method, path: url.pathname + url.search, headers: { ...headers, host: hosting, "accept-encoding": "identity" }, timeout: 20_000 }, (r) => {
      const parts = []; r.on("data", (x) => parts.push(x)); r.on("end", () => {
        const back = new Headers(); for (const [k, v] of Object.entries(r.headers)) if (!["connection", "transfer-encoding", "keep-alive"].includes(k)) for (const x of [v].flat()) back.append(k, x)
        done(new WorkerResponse([204, 304].includes(r.statusCode) || request.method === "HEAD" ? null : Buffer.concat(parts), { status: r.statusCode, headers: back }))
      }); r.on("error", fail)
    })
    out.on("error", fail); out.on("timeout", () => out.destroy(new Error("timeout"))); out.end(body)
  })
}

const back = medusa(BACK, "https://pay.invalid")
const made = quiet("network", "inspect", "dokploy-network") ? false : Boolean(docker("network", "create", "dokploy-network"))
const gateway = docker("network", "inspect", "dokploy-network", "-f", "{{(index .IPAM.Config 0).Gateway}}")
// A bundle would do the same; the Worker is one file with no imports.
const edge = new Miniflare(convertV4MiniflareOptions({ modules: true, scriptPath: `${root}edge/worker.mjs`, compatibilityDate: "2026-12-01", bindings: { SHOP_PATH: shop.publicPath, SHOP_HOST: hosting, EDGE_KEY: KEY }, outboundService: outside }))
/** A visitor: the website's address goes through the Worker, the hosting address straight to the server. */
const get = async (url, init = {}) => {
  const { signal: _, ...rest } = init
  return new URL(url).host === hosting ? outside(new Request(url, { ...rest, redirect: "manual" })) : edge.dispatchFetch(url, { redirect: "manual", ...rest })
}
const image = {}, sha = { one: "1".repeat(40), two: "2".repeat(40), broken: "3".repeat(40) }
const release = (name, dockerfile) => { execFileSync("docker", ["build", "-q", "-t", `shop-rehearsal:${name}`, "-"], { input: `FROM ${built}\n${dockerfile}\n`, stdio: ["pipe", "ignore", "inherit"] }); return `shop-rehearsal:${name}` }
// The live record keeps the shop closed, so nobody can fill a basket. Here it is opened with the same
// steps as on the day itself. Sign-in stays out: it needs AccessLobby.
const [tried] = JSON.parse(readFileSync(`${root}config/cetech-staging.json`, "utf8"))
const open = `RUN echo ${Buffer.from(JSON.stringify([opened(shop, tried, "front", "payment")])).toString("base64")} | base64 -d > config/cetech.json`
let copies = {}
const write = () => writeFileSync(`${dir}/compose.yml`, render("production", copies))
const put = (name) => { copies = publish(copies, sha[name], image[name]); write() }

try {
  quiet("rm", "-f", "shop-rehearsal-router")
  docker("run", "-d", "--name", "shop-rehearsal-router", "--network", "dokploy-network", "-p", `127.0.0.1:${PORT}:443`, "-v", "/var/run/docker.sock:/var/run/docker.sock:ro", "traefik:v3.6",
    "--providers.docker=true", "--providers.docker.exposedbydefault=false", "--providers.docker.network=dokploy-network", "--entrypoints.websecure.address=:443",
    // No certificate can be made here, so Traefik uses its own. The caller above does not check it.
    "--certificatesresolvers.letsencrypt.acme.tlschallenge=true", "--certificatesresolvers.letsencrypt.acme.storage=/acme.json", "--certificatesresolvers.letsencrypt.acme.caserver=https://127.0.0.1:1/none")
  for (const name of ["one", "two"]) image[name] = release(name, `ENV RELEASE=${sha[name]}\n${open}`)
  image.broken = release("broken", 'CMD ["node", "-e", "setTimeout(() => {}, 1e9)"]')

  step("A missing setting stops the release and names itself")
  put("one")
  writeFileSync(`${dir}/.env`, `MEDUSA_URL=http://${gateway}:${BACK}\nSESSION_SECRET=test-only\nCETECH_EDGE_KEY=${KEY}\n`)
  assert.throws(() => compose("up", "-d"), /Set CETECH_MEDUSA_KEY in the Environment tab/)
  writeFileSync(`${dir}/.env`, `MEDUSA_URL=http://${gateway}:${BACK}\nSESSION_SECRET=test-only\nCETECH_EDGE_KEY=${KEY}\nCETECH_MEDUSA_KEY=pk_test\n`)

  step("First release, read from outside")
  let began = Date.now(); compose("up", "-d", "--remove-orphans"); console.log(`up in ${Math.round((Date.now() - began) / 1000)} s`)
  assert.deepEqual(await check(shop, { get, commit: sha.one, wait: 60 }), [])
  assert.deepEqual(await check(shop, { get, commit: sha.one, wait: 5, key: KEY, log: () => {} }), [], "asked directly, with the key")

  const contact = await get(`${base}/gh/en/pages/contact`); assert.equal(contact.status, 200); assert.match(await contact.text(), /Ashaley Botwe/)

  step("Only the shop's path reaches the shop")
  for (const path of ["/", "/gh/", "/gh/buy/paint?x=1", "/international", "/intl-old/x"]) {
    const from = seen.length, r = await get(`${shop.publicOrigin}${path}`, { headers: { cookie: "website=1" } })
    assert.equal(await r.text(), `the website: ${path}`); assert.equal(seen.length, from + 1); assert.equal(seen.at(-1).headers["x-edge-key"], undefined)
  }
  await get(`${base}/gh/en?a=1`, { headers: { "x-edge-key": "forged", "x-client-ip": "192.0.2.9", "cf-connecting-ip": "192.0.2.1" } })
  assert.equal(seen.at(-1).headers["x-edge-key"], KEY); assert.equal(seen.at(-1).headers["x-client-ip"], "192.0.2.1")
  const plain = await get(`http://cetechbpa.com/intl/gh/en?a=1`); assert.equal(plain.status, 301); assert.equal(plain.headers.get("location"), `${base}/gh/en?a=1`)
  const robots = await (await get(`${shop.publicOrigin}/robots.txt`)).text(); assert.match(robots, /^the website: \/robots.txt\n/); assert.match(robots, /Disallow: \/intl\/\*\?sort=/)
  // Without the key, nobody can pretend to be the website.
  const direct = await outside(new Request(`https://${hosting}/intl/gh/en`, { headers: { "x-edge-key": "forged" } })); assert.equal(direct.status, 308)

  step("A basket works through the whole road")
  const form = { method: "POST", headers: { origin: shop.publicOrigin, "content-type": "application/x-www-form-urlencoded" }, body: "variant=variant_1&handle=paint&quantity=2" }
  const added = await get(`${base}/gh/en/basket/add`, form); assert.equal(added.status, 303, await added.text())
  const cookie = added.headers.getSetCookie().map((c) => c.split(";")[0]).join("; "); assert.match(added.headers.getSetCookie()[0], /Path=\/intl/)
  assert.match(await (await get(`${base}/gh/en/basket`, { headers: { cookie } })).text(), /Paint/)
  assert.equal((await get(`${base}/gh/en/basket/add`, { ...form, headers: { ...form.headers, origin: "https://elsewhere.invalid" } })).status, 403)

  step("A new release while customers read")
  put("two"); let busy = true, asked = 0; const wrong = []
  const customers = Array.from({ length: 6 }, async () => { while (busy) { const r = await get(`${base}/gh/en/basket`, { headers: { cookie } }); const t = await r.text(); asked++; if (r.status !== 200 || !t.includes("Paint")) wrong.push(r.status); await new Promise((d) => setTimeout(d, 40)) } })
  const child = await import("node:child_process"), up = (args) => new Promise((done) => child.execFile("docker", ["compose", "-p", "shop-rehearsal", "--env-file", `${dir}/.env`, "-f", `${dir}/compose.yml`, ...args], (error, _, err) => done(error ? err || error.message : "")))
  began = Date.now(); assert.equal(await up(["up", "-d", "--remove-orphans"]), ""); console.log(`replaced in ${Math.round((Date.now() - began) / 1000)} s`)
  assert.deepEqual(await check(shop, { get, commit: sha.two, wait: 60 }), [])
  console.log(`${asked} pages read meanwhile, ${wrong.length} failed ${wrong.slice(0, 5)}`); assert.equal(wrong.length, 0)

  step("A release that does not start")
  put("broken"); assert.equal(await up(["up", "-d", "--remove-orphans"]), "")
  assert.ok((await check(shop, { get, commit: sha.broken, wait: 8, log: () => {} })).length, "the live check must notice")
  assert.deepEqual(await check(shop, { get, commit: sha.two, wait: 5, log: () => {} }), [], "the release before still serves")

  step("Going back")
  copies = goBack(copies); write(); assert.equal(await up(["up", "-d", "--remove-orphans"]), "")
  assert.deepEqual(await check(shop, { get, commit: sha.two, wait: 60, log: () => {} }), [])
  assert.deepEqual(Object.values(copies).map((c) => c.image), [image.two, image.two])
  // Both copies now run the same release, so an answer does not say which one serves. The next
  // release replaces the older one: wait until the router has moved to the newer. (In real life the
  // images of the next release take minutes to build.)
  const newer = `shop-rehearsal-storefront-production-${byAge(copies)[0][0]}-1`
  for (let i = 0; i < 60 && docker("inspect", newer, "-f", "{{.State.Health.Status}}") !== "healthy"; i++) await new Promise((d) => setTimeout(d, 500))
  await new Promise((d) => setTimeout(d, 4000))
  put("one"); assert.equal(await up(["up", "-d", "--remove-orphans"]), "")
  assert.deepEqual(await check(shop, { get, commit: sha.one, wait: 60, log: () => {} }), [])
  busy = false; await Promise.all(customers)
  console.log(`${asked} pages read since the first release, ${wrong.length} failed`); assert.equal(wrong.length, 0)

  step("Only testers see the shop at the real address")
  const forTesters = (bindings) => new Miniflare(convertV4MiniflareOptions({ modules: true, scriptPath: `${root}edge/worker.mjs`, compatibilityDate: "2026-12-01", bindings: { SHOP_PATH: shop.publicPath, SHOP_HOST: hosting, EDGE_KEY: KEY, TESTERS_ONLY: "yes", ...bindings }, outboundService: outside }))
  const hidden = forTesters({ TESTER_KEY: "a test=only; key" }), forgotten = forTesters({})
  try {
    for (const [worker, address, more] of [[hidden, base], [hidden, `${base}/gh/en?tester=wrong`], [hidden, `${base}/gh/en`, { cookie: "shop-tester=wrong" }], [forgotten, `${base}/gh/en?tester=`], [forgotten, `${base}/gh/en`, { cookie: "shop-tester=undefined" }]])
      assert.match(await (await worker.dispatchFetch(address, { redirect: "manual", headers: more ?? {} })).text(), /^the website: /)
    const letIn = await hidden.dispatchFetch(`${base}?tester=${encodeURIComponent("a test=only; key")}`, { redirect: "manual" })
    assert.equal(letIn.status, 303); assert.equal(letIn.headers.get("location"), base); assert.match(letIn.headers.get("set-cookie"), /Path=\/intl; .*Secure; HttpOnly; SameSite=Lax/)
    const tester = (url, init = {}) => { const { signal: _, ...rest } = init; return new URL(url).host === hosting ? outside(new Request(url, { ...rest, redirect: "manual" })) : hidden.dispatchFetch(url, { redirect: "manual", ...rest }) }
    assert.deepEqual(await check(shop, { get: tester, tester: "a test=only; key", commit: sha.one, wait: 30, log: () => {} }), [])
    // Back from the payment page, a tester reaches the shop and nobody else does.
    const cookie = letIn.headers.get("set-cookie").split(";")[0], back = await tester(`${base}/payment/return?reference=x`, { headers: { cookie } })
    assert.equal(back.headers.get("location"), `${base}/payment/checking`)
    assert.equal(await (await hidden.dispatchFetch(`${shop.publicOrigin}/robots.txt`)).text(), "the website: /robots.txt")
  } finally { await hidden.dispose(); await forgotten.dispose() }

  step("The newest copy dies, and the one before it takes over by itself")
  docker("kill", `shop-rehearsal-storefront-production-${byAge(copies)[0][0]}-1`)
  assert.deepEqual(await check(shop, { get, commit: sha.two, wait: 30, log: () => {} }), [])

  step("Closing payment, and opening it again")
  for (const closed of [true, false]) {
    copies = payments(copies, closed); write(); began = Date.now()
    assert.equal(await up(["up", "-d", "--remove-orphans"]), "")
    // Both copies start again, so for a moment there may be no shop. Both must answer the same afterwards.
    let row = 0
    while (row < 6) {
      const r = await get(`https://${hosting}/healthz`).catch(() => null), says = r?.status === 200 ? (await r.json()).payments : "away"
      row = says === (closed ? "closed" : undefined) ? row + 1 : 0
      assert.ok(Date.now() - began < 60_000, `payment is ${says} after a minute`); await new Promise((d) => setTimeout(d, 300))
    }
    console.log(`${closed ? "closed" : "open again"} in ${Math.round((Date.now() - began) / 1000)} s`)
    const page = await (await get(`${base}/gh/en/basket`, { headers: { cookie } })).text()
    assert.match(page, /Paint/); assert.equal(/can’t pay here for a short while/.test(page), closed)
  }

  step("The whole shop is down, and the alarm says so")
  const [SHOP_NAME, HOME, HEALTH] = watched("production"), said = []
  const watch = new Miniflare(convertV4MiniflareOptions({ modules: true, scriptPath: `${root}edge/watch.mjs`, compatibilityDate: "2026-12-01", durableObjects: { WATCH: { className: "Watch", useSQLite: true } }, bindings: { SHOP_NAME, HOME, HEALTH, ALARM_TOPIC: "test-only", ALARM_TOKEN: "test-only" },
    outboundService: async (r) => {
      if (new URL(r.url).host === "ntfy.sh") { said.push(await r.json()); return new WorkerResponse("{}") }
      const a = await get(r.url, { headers: Object.fromEntries(r.headers) }); return new WorkerResponse(await a.text(), { status: a.status })
    } }))
  try {
    const clock = await watch.getWorker()
    await clock.scheduled({ cron: "* * * * *" }); assert.deepEqual(said.map((m) => m.title), [`${SHOP_NAME}: the alarm is on`])
    compose("stop"); await new Promise((d) => setTimeout(d, 3000))
    await clock.scheduled({ cron: "* * * * *" }); await clock.scheduled({ cron: "* * * * *" })
    assert.equal(said.length, 2); assert.match(said[1].message, /server: .*\nThe shop's front page: status 503\nThe product list: status 503/)
  } finally { await watch.dispose() }
  const away = await get(`${base}/gh/en`); assert.equal(away.status, 503); assert.match(await away.text(), /Back in a moment/)
  for (const path of ["/gh/", "/robots.txt"]) assert.equal(await (await get(`${shop.publicOrigin}${path}`)).text(), `the website: ${path}`)
  console.log("\nThe rehearsal passed.")
} catch (error) {
  console.error(error); console.error(quiet("compose", "-p", "shop-rehearsal", "logs", "--tail", "40")); console.error(quiet("logs", "--tail", "20", "shop-rehearsal-router"))
  process.exitCode = 1
} finally {
  quiet("compose", "-p", "shop-rehearsal", "down", "-t", "1"); quiet("rm", "-f", "shop-rehearsal-router"); if (made) quiet("network", "rm", "dokploy-network")
  await edge.dispose(); back.server.closeAllConnections(); back.server.close()
}
