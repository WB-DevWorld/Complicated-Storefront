// Newsletter sign-up in the built app, with pretend list software. No email leaves the computer.
import { afterAll, beforeAll, beforeEach, expect, it } from "vitest"
import { site, startShop, visitor } from "./start"

let shop: Awaited<ReturnType<typeof startShop>>
const page = "/shop/gh/en/newsletter", at = site + page
const join = (email: string, more: Record<string, string> = {}, ip?: string, go = visitor()) => go(`${page}/join`, { email, ...more }, { ip })
const linkIn = (mail: { data: { html: string } }) => mail.data.html.match(/href="([^"]+)"/)![1]!.replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)))
const passOf = (link: string) => new URL(link).searchParams.get("pass")!

beforeAll(async () => { shop = await startShop() })
afterAll(() => shop?.stop())
beforeEach(() => { shop.mail.state.mails = []; shop.mail.state.people = []; shop.mail.state.down = false })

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
  expect(mail).toMatchObject({ from_email: '"North Tools" <news@north.test>', subscriber_mode: "external", subscriber_emails: ["ama@example.test"] })
  expect(link.startsWith(`${at}?pass=`)).toBe(true); expect(link).not.toContain("ama")
  const seen = await visitor()(link)
  expect(seen.body).toContain("ama@example.test"); expect(seen.body).toContain("noindex")
  // Mail programs open links on their own: that adds nobody.
  expect(shop.mail.state.people).toHaveLength(0)
  expect((await visitor()(`${page}/confirm`, { pass: passOf(link) })).to).toBe(`${at}?done=1`)
  expect(shop.mail.state.people).toMatchObject([{ email: "ama@example.test", lists: { 7: "confirmed" }, attribs: { north: { language: "en", country: "gh" } } }])
})

it("brings somebody back who had stopped, and none of the other brands' emails with it", async () => {
  const had = { id: 1, email: "back@example.test", status: "blocklisted", attribs: { other: {} }, lists: { 3: "unsubscribed", 7: "unsubscribed" } }
  ;(shop.mail.state.people as object[]).push(had, { ...had, id: 2, email: "xback@example.test" })
  await join("back@example.test")
  await visitor()(`${page}/confirm`, { pass: passOf(linkIn(shop.mail.state.mails[0] as any)) })
  expect(shop.mail.state.people).toMatchObject([{ status: "enabled", lists: { 3: "unsubscribed", 7: "confirmed" }, attribs: { other: {}, north: {} } }, { status: "blocklisted" }])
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
