// One account in several shops, on a REAL AccessLobby: goes from shop to shop in one browser, as a customer would.
//
//   ASSET_ORIGIN=http://shop.localhost:3120 pnpm build
//   node tests/live/shared.mjs config/cetech-staging.json           the built app here, with a pretend Medusa
//   node tests/live/shared.mjs config/cetech-staging.json hosted    the shops at their own addresses
//   node tests/live/shared.mjs config/cetech-staging.json door      here too, each shop on a web domain of its own, through the platform's door
//
// "door" borrows the first shop's registration: the door stands where that shop's sign-in is, and AccessLobby sees only that.
// There the shop that keeps to itself belongs to another company, so the door asks each person first.
//
// It takes the shops of that file that have sign-in: the first, one more that takes a shared sign-in, and
// one that keeps to itself. The accounts come from TEST_EMAIL, TEST_PASSWORD, TEST_EMAIL_2 and TEST_PASSWORD_2, as in
// sign-in.mjs. At a hosted shop the two people become customers there, and stop using their account in the second shop.
import { mkdtempSync, readFileSync, rmSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { chromium } from "playwright-core"
import { shopsHere } from "./here.mjs"

const [, , settings, where] = process.argv, hosted = where === "hosted", split = where === "door"
const { TEST_EMAIL, TEST_PASSWORD, TEST_EMAIL_2, TEST_PASSWORD_2, CHROME, HTTPS_PROXY } = process.env
const shops = JSON.parse(readFileSync(settings, "utf8")).filter((s) => s.signIn), [home] = shops
const other = shops.find((s) => s !== home && s.access?.sharedSignIn), alone = shops.find((s) => s.access && !s.access.sharedSignIn)
if (!other || !alone || !TEST_EMAIL || !TEST_EMAIL_2) throw new Error("It needs three shops with sign-in, one of them keeping to itself, and two test accounts")
if (hosted && !/staging/.test(home.publicOrigin)) throw new Error("Only on a staging address")
const lobby = new URL(home.signIn.issuer).origin, door = split ? { ...home.signIn, address: `${home.publicOrigin}${home.publicPath}/account` } : undefined
if (split) [home, other, alone].forEach((s, i) => Object.assign(s, { publicOrigin: `https://shop-${i + 1}.example${i + 1}.test`, signIn: { door: true, ...(s === alone ? { business: "Example Works Ltd" } : {}) } }))
if (split) door.own = ["example1.test", "example2.test"]
const dir = mkdtempSync(join(tmpdir(), "live-shared-")), running = []
const at = (shop, tail = "") => `${shop.publicOrigin}${shop.publicPath}/gh/en/account${tail}`
let bad = 0
const check = (what, ok) => { console.log(`${ok ? "pass" : "FAIL"}  ${what}`); if (!ok) bad++; return ok }

async function run() {
  const args = hosted ? [] : await shopsHere({ door, shops: [home, other, alone].map(({ id, name, publicOrigin, publicPath, signIn, access }) => ({ id, name, publicOrigin, publicPath, signIn, access })), running, dir })
  const host = new URL(home.publicOrigin).hostname
  const browser = await chromium.launch({ ...(CHROME ? { executablePath: CHROME } : { channel: "chrome" }), ...(HTTPS_PROXY ? { proxy: { server: HTTPS_PROXY, bypass: hosted ? "127.0.0.1" : [host, other, alone, door && { publicOrigin: door.address }].flatMap((s) => s?.publicOrigin ? new URL(s.publicOrigin).hostname : s ?? []).concat("127.0.0.1").join() } } : {}), args: ["--no-sandbox", ...args] })
  running.push(() => browser.close())
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } }), page = await context.newPage()
  page.setDefaultTimeout(20_000)
  const main = async () => (await page.locator("main").innerText()).toLowerCase()
  const shows = async (text) => (await main()).includes(text.toLowerCase())
  const button = (name) => page.locator("main").getByRole("button", { name }).first()
  /** Presses "Sign in" in a shop. True when AccessLobby then asks for something, false when the person is back at once. */
  const press = async (shop) => {
    await page.goto(at(shop)); await page.getByText("Sign in with AccessLobby").click()
    await page.waitForURL((u) => u.origin === lobby ? u.pathname.includes("/realms/") : u.href.startsWith(at(shop)) && !u.pathname.endsWith("/sign-in"))
    await page.waitForLoadState()
    return new URL(page.url()).origin === lobby
  }
  const password = async (shop, value) => {
    await page.fill("input[name=password]", value); await page.locator("[type=submit]").first().click()
    const atDoor = (u) => split && u.href.startsWith(door.address)
    await page.waitForURL((u) => u.href.startsWith(at(shop)) || (shop === alone && atDoor(u))); await page.waitForLoadState()
    if (!split || shop !== alone) return
    check("the door asks first, and names the company and the person", atDoor(new URL(page.url())) && await shows("Example Works Ltd") && await shows("Yes, sign in"))
    if (process.env.PICTURE) await page.screenshot({ path: process.env.PICTURE })
    await button("Yes, sign in").click(); await page.waitForURL((u) => u.href.startsWith(at(shop))); await page.waitForLoadState()
  }
  const enter = async (shop, email, value) => {
    await page.fill("input[name=username]", email)
    if (!await page.locator("input[name=password]").isVisible()) await page.locator("[type=submit]").first().click()
    await password(shop, value)
  }
  const JOIN = "Use my account here", LEAVE = "Stop using my account in this shop"

  check(`${home.publicPath}: the first person is asked for a password`, await press(home))
  await enter(home, TEST_EMAIL, TEST_PASSWORD)
  check("and is signed in", await shows(TEST_EMAIL) && await shows("Sign out of this shop"))

  // The shop that takes a shared sign-in.
  check(`${other.publicPath}: comes in with no password`, !(await press(other)))
  check("the shop asks first whether they want to use their account there, and says who they are", await button(JOIN).count() === 1 && await shows(TEST_EMAIL))
  await page.goto(at(other, "/orders"))
  check("before that yes it shows no orders", await button(JOIN).count() === 1 && await page.locator("main article").count() === 0)
  await page.goto(at(other)); await button(JOIN).click(); await page.waitForLoadState()
  await page.goto(at(other))
  check("after it they are a customer there", await shows(LEAVE) && await button(JOIN).count() === 0)
  await page.goto(at(other, "/orders"))
  const [there, listed] = [await main(), await page.locator("main article").count()]
  check(`and their orders page opens (${listed} listed)`, listed > 0 || there.includes("no orders yet"))
  if (listed) for (const text of await page.locator("main article").allInnerTexts()) console.log(`      ${text.replace(/\s+/g, " ").slice(0, 80)}`)

  // The shop that keeps to itself.
  check(`${alone.publicPath}: asks for the password although AccessLobby knows them`, await press(alone) && await page.locator("input[name=password]").isVisible())
  await page.goto(at(alone))
  check("without it nobody is signed in there", page.url().includes("/account/sign-in"))
  check("the shop says what to press when somebody else's name is shown", await shows("Not you?"))

  // Another person takes the same browser, in the shop that keeps to itself.
  await press(alone)
  const not = page.getByText("Not you?").first()
  if (check("AccessLobby offers \"Not you?\"", await not.count() > 0)) {
    await not.click(); await page.waitForLoadState()
    await enter(alone, TEST_EMAIL_2, TEST_PASSWORD_2)
    check("the second person is signed in there, as themselves", await shows(TEST_EMAIL_2) && !(await shows(TEST_EMAIL)) && await shows(LEAVE))
    await page.goto(at(alone, "/orders"))
    check("and sees nothing of the first person", !(await shows(TEST_EMAIL)))
    // Each shop asks AccessLobby again after 30 seconds.
    await page.waitForTimeout(35_000)
    await page.goto(at(home)); const first = await shows(TEST_EMAIL), ended = page.url().includes("/account/sign-in")
    check(`${home.publicPath}: never shows the second person (${first ? "still the first person" : ended ? "the first person is signed out" : "neither"})`, !(await shows(TEST_EMAIL_2)) && (first || ended))
    await page.goto(at(alone)); check(`${alone.publicPath}: still the second person`, await shows(TEST_EMAIL_2))
  }

  // Back to one person: they take back their yes, and are asked again.
  await context.clearCookies()
  await press(other); await enter(other, TEST_EMAIL, TEST_PASSWORD)
  check(`${other.publicPath}: signs in there with the same account and password`, await shows(TEST_EMAIL) && await shows(LEAVE))
  await page.locator("main summary", { hasText: LEAVE }).click(); await button("Stop using it here").click(); await page.waitForURL("**left=1")
  await page.goto(at(other, "/orders"))
  check("can stop using it in that shop, and is asked again there", await button(JOIN).count() === 1)
  check(`${home.publicPath}: comes in with no password, and is a customer as before`, !(await press(home)) && await shows("Sign out of this shop"))

  // Signing out everywhere reaches the other shops.
  await page.getByText("Sign out of AccessLobby").click(); await page.waitForLoadState()
  if (new URL(page.url()).origin === lobby) await page.locator("[type=submit]").first().click()
  await page.waitForURL((u) => u.hostname === host && u.href !== at(home))
  // The other shop knows this browser, so it sends the person to AccessLobby itself.
  await page.waitForTimeout(35_000); await page.goto(at(other))
  check(`${other.publicPath}: signing out everywhere in ${home.publicPath} ends the sign-in here too, and the password is asked again`, new URL(page.url()).origin === lobby && await page.locator("input[name=password], input[name=username]").count() > 0)
}

const safe = (text) => [TEST_EMAIL, TEST_EMAIL_2].reduce((all, email) => all.replaceAll(email, "(a test account)"), text)
try { await run() } catch (error) { check(`finished without a surprise: ${safe(error.message.split("\n").slice(0, 3).join(" "))}`, false) }
for (const stop of running.reverse()) await stop()
rmSync(dir, { recursive: true })
process.exit(bad ? 1 : 0)
