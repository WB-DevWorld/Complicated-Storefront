// Staff sign in to the built dashboard with a REAL AccessLobby, before the dashboard has a server or
// a public address. The app and the browser run on this computer. Only the browser is told that the
// dashboard's address is here, so AccessLobby sees the exact address that was registered.
//
//   pnpm build && node tests/live/sign-in.mjs settings.json       (in dashboard/)
//
// settings.json: { "origin": "https://…", "issuer": "https://…", "api": "https://…", "clientId": "…" }
// TEST_EMAIL and TEST_PASSWORD are the first platform owner, TEST_EMAIL_2 and TEST_PASSWORD_2 a new
// member of staff. When AccessLobby admits only approved people, approve both there first. Both need
// a confirmed email and no two-step sign-in. Never put a test account in a file here.
// TEST_DATABASE_URL names a Postgres server where this makes a database and drops it again.
// Without TEST_EMAIL it stops at AccessLobby's sign-in page, which shows whether the dashboard is registered.
//
// "rehearse" in place of the file runs all of it on a pretend AccessLobby.
import { execFileSync, spawn } from "node:child_process"
import { createHash, randomBytes, X509Certificate } from "node:crypto"
import { cpSync, mkdtempSync, readFileSync, rmSync } from "node:fs"
import http from "node:http"
import https from "node:https"
import { tmpdir } from "node:os"
import { join, resolve } from "node:path"
import { chromium } from "playwright-core"

const APP = 3490, FRONT = 4490, LOBBY = 4491
const rehearse = process.argv[2] === "rehearse"
const { CHROME, HTTPS_PROXY, TEST_DATABASE_URL: server = "postgres://postgres@127.0.0.1:5432/postgres" } = process.env
const dir = mkdtempSync(join(tmpdir(), "live-staff-")), file = (name) => join(dir, name)
const running = []
let bad = 0
const check = (what, ok) => { console.log(`${ok ? "pass" : "FAIL"}  ${what}`); if (!ok) bad++; return ok }

async function pretend() {
  const { accessLobby } = await import("../../../tests/web/accesslobby.mjs")
  const lobby = await accessLobby(LOBBY, "dashboard-test")
  running.push(() => lobby.server.close())
  const people = { "one@example.test": lobby.person("Efua One"), "two@example.test": lobby.person("Yaw Two") }
  Object.assign(lobby.state, { people })
  return { settings: { origin: "https://staging-shops.example.test", issuer: `http://127.0.0.1:${LOBBY}/realms/one`, api: `http://127.0.0.1:${LOBBY}`, clientId: "dashboard-test" }, TEST_EMAIL: "one@example.test", TEST_PASSWORD: "x", TEST_EMAIL_2: "two@example.test", TEST_PASSWORD_2: "x" }
}

async function run() {
  const from = rehearse ? await pretend() : { settings: JSON.parse(readFileSync(process.argv[2], "utf8")), ...process.env }
  const { settings: { origin, issuer, api, clientId }, TEST_EMAIL, TEST_PASSWORD, TEST_EMAIL_2, TEST_PASSWORD_2 } = from
  const host = new URL(origin).hostname, lobbyOrigin = new URL(issuer).origin

  // A certificate for this run. The browser trusts this one key only, and checks AccessLobby's as usual.
  execFileSync("openssl", ["req", "-x509", "-newkey", "ec", "-pkeyopt", "ec_paramgen_curve:P-256", "-nodes", "-days", "1", "-subj", `/CN=${host}`, "-addext", `subjectAltName=DNS:${host}`, "-keyout", file("key.pem"), "-out", file("cert.pem")], { stdio: "ignore" })
  const cert = readFileSync(file("cert.pem")), spki = createHash("sha256").update(new X509Certificate(cert).publicKey.export({ type: "spki", format: "der" })).digest("base64")
  const front = https.createServer({ key: readFileSync(file("key.pem")), cert }, (req, res) => {
    const out = http.request({ port: APP, host: "127.0.0.1", method: req.method, path: req.url, headers: { ...req.headers, "x-forwarded-proto": "https" } }, (r) => { res.writeHead(r.statusCode, r.headers); r.pipe(res) })
    out.on("error", () => { res.writeHead(502); res.end() })
    req.pipe(out)
  }).listen(FRONT)
  running.push(() => front.close())

  const database = `dashboard_live_${process.pid}`, sql = (line) => execFileSync("psql", [server, "-qc", line], { stdio: ["ignore", "ignore", "inherit"] })
  sql(`create database ${database}`)
  running.push(() => sql(`drop database ${database}`))
  const url = new URL(server); url.pathname = `/${database}`
  cpSync(".next/static", ".next/standalone/dashboard/.next/static", { recursive: true })
  const secret = randomBytes(32).toString("hex")
  let app
  const halt = () => new Promise((done) => { if (!app) return done(); app.once("exit", done); app.kill(); app = undefined })
  running.push(halt)
  async function start(owner) {
    app = spawn("node", [".next/standalone/dashboard/server.js"], { stdio: ["ignore", "ignore", "inherit"], env: { ...process.env, NODE_ENV: "production", ...(HTTPS_PROXY && !rehearse ? { NODE_USE_ENV_PROXY: "1" } : {}), PORT: String(APP), HOSTNAME: "0.0.0.0", DATABASE_URL: url.href, IMPORT_FILE: resolve("../config/test.json"),
      DASHBOARD_ORIGIN: origin, DASHBOARD_SECRET: secret, ACCESSLOBBY_ISSUER: issuer, ACCESSLOBBY_API: api, ACCESSLOBBY_CLIENT_ID: clientId, OWNER_PERSON_ID: owner } })
    for (let i = 0; ; i++) { try { if ((await fetch(`http://127.0.0.1:${APP}/healthz`)).ok) return } catch { /* not up yet */ } if (i > 150) throw new Error("The dashboard did not start"); await new Promise((r) => setTimeout(r, 200)) }
  }
  await start("")

  const browser = await chromium.launch({ ...(CHROME ? { executablePath: CHROME } : { channel: "chrome" }), ...(HTTPS_PROXY && !rehearse ? { proxy: { server: HTTPS_PROXY, bypass: `${host},127.0.0.1` } } : {}),
    args: ["--no-sandbox", ...(rehearse ? ["--no-proxy-server"] : []), `--host-resolver-rules=MAP ${host}:443 127.0.0.1:${FRONT}`, `--ignore-certificate-errors-spki-list=${spki}`] })
  running.push(() => browser.close())
  /** Two people on two computers. */
  const person = async () => { const page = await (await browser.newContext()).newPage(); page.setDefaultTimeout(20_000); return page }
  const body = (page) => page.locator("body").innerText()
  const press = (page) => page.getByRole("link", { name: "Sign in with AccessLobby" }).click()
  async function enter(page, email, password) {
    await page.fill("input[name=username]", email)
    // Some set-ups ask for the password on a second page.
    if (!await page.locator("input[name=password]").isVisible()) await page.locator("[type=submit]").first().click()
    await page.fill("input[name=password]", password)
    await page.locator("[type=submit]").first().click()
    // Anything else that AccessLobby asks for stops here, and says what it is.
    await page.waitForURL((u) => u.hostname === host).catch(async () => { throw new Error(`AccessLobby stopped the sign-in with: ${(await body(page)).replaceAll(email, "(the test account)").replace(/\s+/g, " ").slice(0, 200)}`) })
    await page.waitForLoadState()
  }
  /** The number a person without access is shown. Not printed: it belongs to a real account. */
  async function number(page) {
    await page.getByText("You have no access yet").or(page.getByText("You do not have access yet")).first().waitFor()
    const code = page.locator("[role=alert] code")
    if (!await code.count()) throw new Error("AccessLobby has not approved this person for the dashboard: approve the test accounts there first")
    return (await code.innerText()).trim()
  }

  const one = await person()
  await one.goto(`${origin}/admin`)
  await one.getByRole("link", { name: "Sign in with AccessLobby" }).waitFor()
  check("a visitor sees only the sign-in page", one.url().includes("/admin/login") && !(await body(one)).includes("North Tools"))
  await press(one)
  await one.waitForURL((u) => u.origin === lobbyOrigin)
  const known = await one.locator("input[name=username]").count() > 0
  check("AccessLobby knows this dashboard and shows its sign-in page", known)
  if (!known) return console.log(`      AccessLobby says: ${(await body(one)).replace(/\s+/g, " ").slice(0, 200)}`)
  if (!TEST_EMAIL || !TEST_PASSWORD) return console.log("      Stopped here: no test account was given.")

  await enter(one, TEST_EMAIL, TEST_PASSWORD)
  const first = await number(one)
  check("signing in alone gives no access, and shows the person's number", /^[0-9a-f-]{36}$/.test(first) && !(await body(one)).includes("North Tools"))
  await halt(); await start(first)
  await one.goto(`${origin}/admin`)
  await one.getByRole("heading", { name: "Your shops" }).waitFor()
  check("the person named on the server is the platform owner, and sees every shop", /North Tools[\s\S]*South Garden/.test(await body(one)))
  const cookies = (await one.context().cookies(origin)).filter((c) => c.name.includes("al-session"))
  check("the session cookie is closed to scripts, https only, and kept to this host", cookies.length > 0 && cookies.every((c) => c.httpOnly && c.secure && c.name.startsWith("__Host-")))

  /** As the page's own buttons do. */
  const call = (page, method, path, data) => page.evaluate(async ([m, p, d]) => { const r = await fetch(`/api${p}`, { method: m, ...(d ? { body: JSON.stringify(d), headers: { "content-type": "application/json" } } : {}) }); return { status: r.status, body: await r.json().catch(() => null) } }, [method, path, data])
  const shops = (await call(one, "GET", "/shops?draft=true&depth=0")).body.docs, north = shops.find((s) => s.key === "north").id, south = shops.find((s) => s.key === "south").id

  const two = TEST_EMAIL_2 && TEST_PASSWORD_2 ? await person() : null
  if (!two) check("a second person was tested (no second test account was given)", false)
  else {
    await two.goto(`${origin}/admin`)
    await press(two)
    await two.waitForURL((u) => u.origin === lobbyOrigin)
    await enter(two, TEST_EMAIL_2, TEST_PASSWORD_2)
    const second = await number(two)
    check("a second person is somebody else, and has no access either", second !== first && (await call(two, "GET", "/shops")).status === 403)
    const added = await call(one, "POST", "/staff", { name: "Second person", person: second, shops: [{ shop: north, role: "editor" }] })
    await two.goto(`${origin}/admin`)
    await two.getByRole("heading", { name: "Your shops" }).waitFor()
    const seen = await body(two)
    check("once added to one shop, they see that shop and no other", added.status === 201 && seen.includes("North Tools") && !seen.includes("South Garden"))
    check("they save a draft there, and can't publish it or touch the other shop", (await call(two, "PATCH", `/shops/${north}?draft=true`, { look: { tagline: "Test" }, _status: "draft" })).status === 200
      && (await call(two, "PATCH", `/shops/${north}`, { _status: "published" })).status === 403 && (await call(two, "PATCH", `/shops/${south}?draft=true`, { name: "Test", _status: "draft" })).status >= 403)
    await call(one, "DELETE", `/staff/${added.body.doc.id}`)
    check("taken off the list, they are out at once", (await call(two, "GET", "/shops")).status === 403)
  }

  // AccessLobby is asked again after 30 seconds, so a real second answer is needed here.
  await one.waitForTimeout(rehearse ? 2_000 : 35_000)
  check("the session still holds after AccessLobby was asked again", (await call(one, "GET", "/shops")).status === 200)

  await one.goto(`${origin}/admin`)
  // The menu opens by itself on a wide screen, a moment after the page. Clicking its button then closes it, so look again.
  const leave = async (name) => {
    const button = one.getByRole("button", { name, exact: true })
    for (let tries = 0; tries < 5; tries++) {
      try { return await button.click({ timeout: 2_000 }) } catch (error) { if (tries === 4) throw error }
      await one.locator(".nav-toggler").first().click()
    }
  }
  await leave("Sign out")
  await one.waitForURL(/\/admin\/login/)
  check("signing out ends it", (await call(one, "GET", "/shops")).status === 403)
  await press(one)
  await one.getByRole("heading", { name: "Your shops" }).waitFor()
  check("signing in again needs no password while AccessLobby remembers the person", true)
  await leave("Sign out of AccessLobby too")
  await one.waitForLoadState()
  // AccessLobby asks the person to confirm on its own page.
  if (new URL(one.url()).hostname !== host) await one.locator("[type=submit]").first().click()
  await one.waitForURL(/\/admin\/login/)
  await press(one)
  await one.waitForURL((u) => u.origin === lobbyOrigin)
  check("signing out of AccessLobby too comes back here, and the password is asked for again", await one.locator("input[name=username]").count() > 0)
}

try { await run() } catch (error) { check(`finished without a surprise: ${error.message.split("\n")[0]}`, false) }
for (const stop of running.reverse()) try { await stop() } catch (error) { console.error(error.message) }
rmSync(dir, { recursive: true })
process.exit(bad ? 1 : 0)
