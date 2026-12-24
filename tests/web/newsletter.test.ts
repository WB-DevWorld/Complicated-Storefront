// Newsletter sign-up in the built app, with a pretend mail service. No email leaves the computer.
import { spawn } from "node:child_process"
import { afterAll, beforeAll, beforeEach, expect, it } from "vitest"
import { MAIL, site, startShop, visitor } from "./start"

let shop: Awaited<ReturnType<typeof startShop>>
const page = "/shop/gh/en/newsletter", at = site + page
const join = (email: string, more: Record<string, string> = {}, ip?: string, go = visitor()) => go(`${page}/join`, { email, ...more }, { ip })
const linkIn = (mail: { htmlContent: string }) => mail.htmlContent.match(/href="([^"]+)"/)![1]!.replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)))
const passOf = (link: string) => new URL(link).searchParams.get("pass")!

beforeAll(async () => { shop = await startShop() })
afterAll(() => shop?.stop())
beforeEach(() => { shop.mail.state.mails = []; shop.mail.state.contacts.clear(); shop.mail.state.down = false })

it("offers it on every page of a shop that has a mail service, and nowhere in one that has none", async () => {
  for (const path of ["", "/products/paint"]) expect((await visitor()(`/shop/gh/en${path}`)).body).toContain(`action="/shop/gh/en/newsletter/join"`)
  const south = { port: 3100, host: "south.localhost:3100" }, go = visitor()
  expect((await go("/tg/fr", undefined, south)).body).not.toContain("/newsletter")
  expect((await go("/tg/fr/newsletter", undefined, south)).status).toBe(404)
  expect((await go("/tg/fr/newsletter/join", { email: "a@example.test" }, { ...south, origin: "http://south.localhost:3100" })).status).toBe(404)
})

it("adds somebody only after the button in the email's page was pressed", async () => {
  expect((await join("ama@example.test")).to).toBe(`${at}?sent=1`)
  const [mail] = shop.mail.state.mails as any[], link = linkIn(mail)
  expect(mail).toMatchObject({ sender: { name: "North Tools", email: "news@north.test" }, to: [{ email: "ama@example.test" }] })
  expect(link.startsWith(`${at}?pass=`)).toBe(true); expect(link).not.toContain("ama")
  const seen = await visitor()(link)
  expect(seen.body).toContain("ama@example.test"); expect(seen.body).toContain("noindex")
  // Mail programs open links on their own: that adds nobody.
  expect(shop.mail.state.contacts.size).toBe(0)
  expect((await visitor()(`${page}/confirm`, { pass: passOf(link) })).to).toBe(`${at}?done=1`)
  expect(shop.mail.state.contacts.get("ama@example.test")).toMatchObject({ listIds: [7], attributes: { SHOP_LANGUAGE: "en", SHOP_COUNTRY: "GH" } })
})

it("brings somebody back who had stopped, and none of the other brands' emails with it", async () => {
  shop.mail.state.contacts.set("back@example.test", { emailBlacklisted: true, listIds: [3, 7, 9] })
  await join("back@example.test")
  await visitor()(`${page}/confirm`, { pass: passOf(linkIn(shop.mail.state.mails[0] as any)) })
  expect(shop.mail.state.contacts.get("back@example.test")).toMatchObject({ emailBlacklisted: false, listIds: [7] })
})

it("refuses a link that was changed, and keeps the button after a failure", async () => {
  await join("kofi@example.test")
  const pass = passOf(linkIn(shop.mail.state.mails[0] as any))
  expect((await visitor()(`${page}/confirm`, { pass: `${pass.slice(0, -2)}AA` })).to).toBe(`${at}?error=old`)
  expect((await visitor()(`${page}?pass=nonsense`)).body).toContain("This link has expired")
  shop.mail.state.down = true
  const again = (await visitor()(`${page}/confirm`, { pass })).to!
  expect(again).toBe(`${at}?error=failed&pass=${pass}`)
  expect((await visitor()(again)).body).toContain("Yes, sign me up")
  expect((await join("esi@example.test")).to).toBe(`${at}?error=failed`)
})

it("sends one address two emails a day at most, and answers the same", async () => {
  const answers = []
  for (const email of ["yaw@example.test", "Yaw@example.test", "yaw+1@example.test", "yaw@example.test"]) answers.push((await join(email)).to)
  expect(new Set(answers)).toEqual(new Set([`${at}?sent=1`]))
  expect(shop.mail.state.mails).toHaveLength(2)
})

it("sends nothing for a robot, a wrong address or another website's form", async () => {
  expect((await join("robot@example.test", { nickname: "x" })).to).toBe(`${at}?sent=1`)
  expect((await join("not an address")).to).toBe(`${at}?error=email`)
  expect((await visitor()(`${page}/join`, { email: "a@example.test" }, { origin: "http://evil.test" })).status).toBe(403)
  expect(shop.mail.state.mails).toHaveLength(0)
})

it("stops one visitor after ten, and the whole shop at its daily limit", async () => {
  let last
  for (let i = 0; i < 11; i++) last = (await join(`many${i}@example.test`, {}, "192.0.2.9")).to
  expect(last).toBe(`${at}?error=wait`); expect(shop.mail.state.mails).toHaveLength(10)
  for (let i = 0; i < 20; i++) last = (await join(`more${i}@example.test`)).to
  expect(last).toBe(`${at}?error=failed`); expect(shop.mail.state.mails.length).toBeLessThan(20)
})

it("prepares the mail service once, however often the set-up runs", async () => {
  const run = async (from = "news@north.test") => {
    const child = spawn("node", ["scripts/newsletter-setup.ts", "North", from, "NORTH_NEWSLETTER_KEY"], { env: { ...process.env, BREVO_KEY: "test-only-mail-key", BREVO_URL: `http://127.0.0.1:${MAIL}` } })
    let out = ""; child.stdout.on("data", (x) => (out += x))
    return { code: await new Promise((done) => child.on("close", done)), out }
  }
  const first = await run(), { folders, lists, attributes } = shop.mail.state as any
  expect(JSON.parse(first.out).newsletter).toEqual({ service: "brevo", list: 7, keyEnv: "NORTH_NEWSLETTER_KEY", from: "news@north.test" })
  expect(await run()).toEqual(first)
  expect([folders.length, lists.length, attributes.length]).toEqual([1, 1, 3])
  expect((await run("other@north.test")).code).not.toBe(0)
})
