// Signs in on a REAL AccessLobby with the built app, before the shop has a server or an address
// that works. The app and the browser run on this computer. Only the browser is told that the
// shop's address is here, so AccessLobby sees the exact addresses that were registered.
//
//   ASSET_ORIGIN=http://shop.localhost:3120 pnpm build
//   node tests/live/sign-in.mjs settings.json
//
// The test account comes from TEST_EMAIL and TEST_PASSWORD, and a second person from TEST_EMAIL_2
// and TEST_PASSWORD_2. Both accounts need a confirmed email and no two-step sign-in.
//
// settings.json: { "publicOrigin": "https://…", "publicPath": "/…", "signIn": { …the shop record's signIn } }
// Without TEST_EMAIL it stops at AccessLobby's sign-in page, which shows whether the shop is registered.
// Never put a test account in a file here.
//
// Orders come from a pretend Medusa, unless settings.json also has the shop's "id" and
// "medusa": { "url": "https://…", "publishableKey": "pk_…" }, and CUSTOMER_KEY_FILE names the file
// with that shop's private key. Then the person's orders are read from that Medusa.
//
// With "hosted": true in settings.json nothing runs here but the browser: it visits the shop at its own
// address, once sign-in is switched on there. That shop's own Medusa and keys are used.
//
// ORDER=yes also saves and removes an address there and places one pickup order, marked as a test,
// with manual Mobile Money: no money moves, and Medusa cancels it by itself after about 15 minutes.
// Only on an address with "staging" in it, or on this computer.
import { execFileSync, spawn } from "node:child_process"
import { createHash, generateKeyPairSync, X509Certificate } from "node:crypto"
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs"
import https from "node:https"
import http from "node:http"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { chromium } from "playwright-core"
import { customers } from "../web/customers.mjs"
import { medusa } from "../web/medusa.mjs"

const APP = 3120, FRONT = 4020, BACK = 4921, CUSTOMERS = 4922
const { id = "east", publicOrigin, publicPath, signIn, medusa: real, hosted } = JSON.parse(readFileSync(process.argv[2], "utf8"))
const { TEST_EMAIL, TEST_PASSWORD, TEST_EMAIL_2, TEST_PASSWORD_2, CUSTOMER_KEY_FILE, ORDER, CHROME, HTTPS_PROXY } = process.env
const host = new URL(publicOrigin).hostname, account = `${publicOrigin}${publicPath}/gh/en/account`
const dir = mkdtempSync(join(tmpdir(), "live-sign-in-")), file = (name) => join(dir, name)
if (ORDER && !/^(localhost|127\.0\.0\.1)$|staging/.test(new URL((hosted ? publicOrigin : real?.url) ?? "http://none").hostname)) throw new Error("ORDER=yes needs a test Medusa or a hosted test shop in the settings")
const running = []
let bad = 0
const check = (what, ok) => { console.log(`${ok ? "pass" : "FAIL"}  ${what}`); if (!ok) bad++; return ok }

/** The built app, a pretend Medusa and the website in front, all on this computer. Gives the browser what it needs to find them. */
async function shopHere() {
  // A certificate for this run. The browser trusts this one key only, and checks AccessLobby's as usual.
  execFileSync("openssl", ["req", "-x509", "-newkey", "ec", "-pkeyopt", "ec_paramgen_curve:P-256", "-nodes", "-days", "1", "-subj", `/CN=${host}`, "-addext", `subjectAltName=DNS:${host}`, "-keyout", file("key.pem"), "-out", file("cert.pem")], { stdio: "ignore" })
  const cert = readFileSync(file("cert.pem"))
  const spki = createHash("sha256").update(new X509Certificate(cert).publicKey.export({ type: "spki", format: "der" })).digest("base64")

  const shop = JSON.parse(readFileSync("config/test-accounts.json", "utf8"))[0]
  writeFileSync(file("shops.json"), JSON.stringify([{ ...shop, id, publicOrigin, publicPath, hosts: [`shop.localhost:${APP}`], signIn, ...(real ? { payments: [{ provider: "pp_momo_momo", label: { en: "Test", fr: "Test" } }] } : {}) }]))
  const key = generateKeyPairSync("ec", { namedCurve: "P-256" })
  const back = medusa(BACK, "http://pay.localhost:9922"), buyers = customers(CUSTOMERS, BACK, key.publicKey)
  running.push(() => back.server.close(), () => buyers.server.close())

  const front = https.createServer({ key: readFileSync(file("key.pem")), cert }, (req, res) => {
    const out = http.request({ port: APP, host: "127.0.0.1", method: req.method, path: req.url, headers: { ...req.headers, host: `shop.localhost:${APP}`, "x-edge-key": "test-only-edge-key" } }, (r) => { res.writeHead(r.statusCode, r.headers); r.pipe(res) })
    out.on("error", () => { res.writeHead(502); res.end() })
    req.pipe(out)
  }).listen(FRONT)
  running.push(() => front.close())

  cpSync(".next/static", ".next/standalone/.next/static", { recursive: true })
  const app = spawn("node", [".next/standalone/server.js"], { stdio: ["ignore", "ignore", "inherit"], env: { ...process.env, NODE_ENV: "production", ...(HTTPS_PROXY ? { NODE_USE_ENV_PROXY: "1" } : {}), PORT: String(APP), HOSTNAME: "0.0.0.0", STOREFRONTS_FILE: file("shops.json"),
    MEDUSA_URL: real?.url ?? `http://127.0.0.1:${CUSTOMERS}`, EAST_KEY: real?.publishableKey ?? "pk_east", EAST_EDGE_KEY: "test-only-edge-key", SESSION_SECRET: "test-only", EAST_CUSTOMER_KEY: real ? readFileSync(CUSTOMER_KEY_FILE, "utf8") : key.privateKey.export({ type: "pkcs8", format: "pem" }).toString() } })
  running.push(() => app.kill())
  for (let i = 0; ; i++) { try { if ((await fetch(`http://127.0.0.1:${APP}/healthz`)).ok) break } catch { /* not up yet */ } if (i > 100) throw new Error("The app did not start"); await new Promise((r) => setTimeout(r, 200)) }

  return [`--host-resolver-rules=MAP ${host}:443 127.0.0.1:${FRONT}`, `--ignore-certificate-errors-spki-list=${spki}`]
}

async function run() {
  const args = hosted ? [] : await shopHere()
  const browser = await chromium.launch({ ...(CHROME ? { executablePath: CHROME } : { channel: "chrome" }), ...(HTTPS_PROXY ? { proxy: { server: HTTPS_PROXY, bypass: hosted ? "127.0.0.1" : `${host},127.0.0.1` } } : {}), args: ["--no-sandbox", ...args] })
  running.push(() => browser.close())
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } }), page = await context.newPage()
  page.setDefaultTimeout(15_000)
  const mine = async () => (await context.cookies(account)).filter((c) => c.name.includes("_signin"))

  const status = (await page.goto(account)).status()
  if (status === 404) return check("sign-in is switched on in this shop", false)
  if (!check("the account asks a visitor to sign in", page.url().includes("/account/sign-in"))) return
  await page.getByText("Sign in with AccessLobby").click()
  await page.waitForURL((u) => u.origin === new URL(signIn.issuer).origin)
  const known = await page.locator("input[name=username]").count() > 0
  check("AccessLobby knows this shop and shows its sign-in page", known)
  if (!known) return console.log(`      AccessLobby says: ${(await page.locator("body").innerText()).replace(/\s+/g, " ").slice(0, 200)}`)
  if (!TEST_EMAIL || !TEST_PASSWORD) return console.log("      Stopped here: no test account was given.")

  const signedIn = () => page.getByText("Sign out of this shop").count().then((n) => n > 0)
  const enter = async (email, password) => {
    await page.fill("input[name=username]", email)
    // Some set-ups ask for the password on a second page.
    if (!await page.locator("input[name=password]").isVisible()) await page.locator("[type=submit]").first().click()
    await page.fill("input[name=password]", password)
    await page.locator("[type=submit]").first().click()
    // Anything else that AccessLobby asks for stops here, and says what it is.
    await page.waitForURL((u) => u.hostname === host).catch(async () => { throw new Error(`AccessLobby stopped the sign-in with: ${(await page.locator("body").innerText()).replaceAll(email, "(the test account)").replace(/\s+/g, " ").slice(0, 200)}`) })
    await page.waitForLoadState()
  }
  /** Opens the account, and presses "Sign in" when the shop asks for it. */
  const open = async () => {
    await page.goto(account)
    if (page.url().includes("/account/sign-in")) await page.getByText("Sign in with AccessLobby").click()
  }
  await enter(TEST_EMAIL, TEST_PASSWORD)
  if (!check("the person comes back, signed in, to the page they asked for", page.url() === account && await signedIn())) return console.log(`      at ${new URL(page.url()).pathname}: ${(await page.locator("main").innerText()).replace(/\s+/g, " ").slice(0, 200)}`)
  const cookies = await mine()
  check("the session cookie is closed to scripts, https only, and kept to the shop's path", cookies.length > 0 && cookies.every((c) => c.httpOnly && c.secure && c.path === publicPath))
  check("nothing about the sign-in is left in the address or the browser's storage", !page.url().includes("code=") && await page.evaluate(() => localStorage.length + sessionStorage.length) === 0)

  // A hosted shop without a customer key has sign-in, and no order pages yet.
  const history = (await page.goto(`${account}/orders`)).status() !== 404 || !hosted
  const orders = (await page.locator("main").innerText()).replace(/\s+/g, " "), listed = await page.locator("main article").count()
  if (history) check(`the person's orders are read from ${real || hosted ? "the real" : "the pretend"} Medusa (${listed} found)`, listed > 0 || orders.includes("No orders yet"))
  else console.log("note  order history is not switched on in this shop")
  if ((real || hosted) && listed) console.log(`      The newest: ${(await page.locator("main article").first().innerText()).replace(/\s+/g, " ")}`)

  const placed = ORDER ? await order(page) : null

  // AccessLobby is asked again after 30 seconds, so a real second answer is needed here.
  await page.waitForTimeout(35_000)
  await page.goto(account)
  check("the session still holds after AccessLobby was asked again", await signedIn())

  await context.clearCookies({ name: /_signin/ })
  await open()
  await page.waitForURL(account)
  check("signing in again needs no password while AccessLobby remembers the person", await signedIn())
  const first = await page.locator("main").innerText()
  check("the account shows this person's email", first.toLowerCase().includes(TEST_EMAIL.toLowerCase()))

  const pretend = !real && !hosted
  if (pretend) {
    await page.goto(`${publicOrigin}${publicPath}/gh/en/products/paint`)
    await page.getByText("Add to basket").first().click()
    await inBasket(page)
    await page.goto(`${publicOrigin}${publicPath}/gh/en/basket`)
    check("the first person has something in the basket", !(await page.locator("main").innerText()).includes("Your basket is empty"))
  }

  if (!TEST_EMAIL_2 || !TEST_PASSWORD_2) check("a second person was tested (no second test account was given)", false)
  else {
    // As when a session has run out and somebody else takes the phone: the basket's cookie is still here.
    await context.clearCookies({ name: /_signin/ })
    await context.clearCookies({ domain: new URL(signIn.issuer).hostname })
    await open()
    await page.waitForURL((u) => u.origin === new URL(signIn.issuer).origin)
    await enter(TEST_EMAIL_2, TEST_PASSWORD_2)
    const second = await page.locator("main").innerText()
    check("a second person on the same browser sees their own account only", await signedIn() && second.toLowerCase().includes(TEST_EMAIL_2.toLowerCase()) && !second.toLowerCase().includes(TEST_EMAIL.toLowerCase()))
    await page.goto(`${publicOrigin}${publicPath}/gh/en/basket`)
    if (pretend) check("and does not get the first person's basket", (await page.locator("main").innerText()).includes("Your basket is empty"))
    await page.goto(`${account}/orders`)
    if (history) check("and their orders page opens", /No orders yet/.test(await page.locator("main").innerText()) || await page.locator("main article").count() > 0)
    if (placed) check("and can't open the first person's order", (await page.goto(placed)).status() === 404)
    await page.goto(account)
  }

  await page.getByText("Sign out of AccessLobby").click()
  await page.waitForLoadState()
  // AccessLobby asks the person to confirm on its own page.
  if (new URL(page.url()).hostname !== host) await page.locator("[type=submit]").first().click()
  await page.waitForURL((u) => u.hostname === host && u.pathname !== new URL(account).pathname)
  check("signing out everywhere comes back to the shop and ends its session", (await mine()).length === 0)
  await open()
  await page.waitForURL((u) => u.origin === new URL(signIn.issuer).origin)
  check("and AccessLobby asks for the password again", await page.locator("input[name=username]").count() > 0)
}

/** The product is in the basket: its page opened, or the panel at the side shows it. */
const inBasket = (page) => page.waitForFunction(() => location.pathname.endsWith("/basket") || document.querySelector("dialog.tray li"))

const typed = "shop-test@example.test"
const test = { first_name: "TEST", last_name: "Do not deliver", phone: "+233 20 000 0000", address_1: "TEST order, please ignore", city: "Accra", province: "Greater Accra" }
/** An address and an order on the test Medusa. Gives the order's own page. */
async function order(page) {
  const shop = `${publicOrigin}${publicPath}/gh/en`, main = () => page.locator("main").innerText()
  const fill = async (values) => { for (const [name, value] of Object.entries(values)) await page.fill(`main [name=${name}]`, value) }
  const press = async (name) => { await page.locator("main").getByRole("button", { name }).first().click(); await page.waitForLoadState() }

  await page.goto(`${account}/addresses`)
  await page.locator("main summary").click()
  await fill(test)
  await press("Save address")
  await page.goto(`${account}/addresses`)
  check("an address is saved to the account", (await main()).includes(test.address_1))
  await press("Remove")
  await page.goto(`${account}/addresses`)
  check("and removed again", !(await main()).includes(test.address_1))

  await page.goto(`${shop}/products`)
  const products = await page.locator("main a[href*='/products/']").evaluateAll((links) => [...new Set(links.map((a) => a.href))].slice(0, 20))
  let found = false
  for (const product of products) {
    await page.goto(product)
    if ((found = await page.locator("main").getByRole("button", { name: "Add to basket" }).count() > 0)) break
  }
  if (!check(`a product can be bought (${products.length} looked at)`, found)) return null
  await press("Add to basket")
  await inBasket(page)
  await page.goto(`${shop}/checkout`)
  await fill({ email: typed, ...test })
  await press("Continue")
  await page.waitForURL(/\/checkout\/delivery/)
  await page.locator("label.radio", { hasText: /pick ?up/i }).first().click()
  await press("Continue")
  await page.waitForURL(/\/checkout\/pay/)
  // Only manual Mobile Money. The first choice can be Paystack, which must never get a made-up email.
  const manual = page.locator("form[action$='/checkout/start'] input[name=provider][value=pp_momo_momo]")
  if (!check("the shop offers manual Mobile Money", await manual.count() > 0)) return null
  await manual.check()
  await page.locator("form[action$='/checkout/start'] button").click()
  await page.waitForURL(/\/order$|\/waiting$|error=/)
  if (!check("the order is placed, for the email typed at checkout", page.url().endsWith("/order") && (await main()).includes(typed))) { console.log(`      at ${page.url()}: ${(await main()).slice(0, 200)}`); return null }
  const number = await page.locator("main p strong").first().innerText()
  await page.goto(`${account}/orders`)
  check(`order ${number} is in the account's list`, (await main()).includes(number))
  await page.locator("main article a").first().click()
  await page.waitForURL(/\/orders\/order_/)
  check("and its own page opens", (await main()).includes(number))
  return page.url()
}

try { await run() } catch (error) { check(`finished without a surprise: ${error.message.split("\n")[0]}`, false) }
for (const stop of running.reverse()) await stop()
rmSync(dir, { recursive: true })
process.exit(bad ? 1 : 0)
