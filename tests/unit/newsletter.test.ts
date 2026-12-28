import { readFileSync } from "node:fs"
import { afterEach, beforeEach, describe, expect, it } from "vitest"
import { parseStorefronts } from "@/lib/config"
import { place } from "@/lib/page"
import { asPreview, merge } from "@/lib/published"
import { mayAsk } from "@/newsletter/limits"
import { emailIn, passFor } from "@/newsletter/pass"
import { confirmMail, newsletterOf } from "@/newsletter/service"

const [north, south] = JSON.parse(readFileSync("config/test.json", "utf8"))
const newsletter = { urlEnv: "NEWSLETTER_URL", keyEnv: "NEWSLETTER_KEY", list: 7, from: "news@north.test", dailyLimit: 3 }
const [a, b] = parseStorefronts([{ ...north, newsletter }, south]) as [any, any]
const DAY = 86_400_000

beforeEach(() => { Object.assign(process.env, { SESSION_SECRET: "test-only", MEDUSA_URL: "http://m", NORTH_KEY: "a", SOUTH_KEY: "b", NORTH_EDGE_KEY: "c", NEWSLETTER_URL: "http://l", NEWSLETTER_KEY: "d" }) })
afterEach(() => { delete process.env.SETTINGS_MAY_SELL })

it("shows only where the record names a list and the server has the key", () => {
  expect(newsletterOf(a)).toMatchObject({ list: 7 }); expect(newsletterOf(b)).toBeUndefined(); expect(newsletterOf(asPreview(a, "https://preview.test"))).toBeUndefined()
  delete process.env.NEWSLETTER_KEY
  expect(newsletterOf(a)).toBeUndefined()
})
describe("the link to confirm", () => {
  it("holds the address for three days, for one shop", () => {
    const pass = passFor(a, "ama@example.test", 0)
    expect(emailIn(a, pass, 3 * DAY - 1)).toBe("ama@example.test")
    expect(emailIn(a, pass, 3 * DAY)).toBeUndefined(); expect(emailIn(b, pass, 0)).toBeUndefined(); expect(emailIn(a, undefined)).toBeUndefined(); expect(emailIn(a, "x")).toBeUndefined()
  })
  it("never shows it", () => expect(Buffer.from(passFor(a, "ama@example.test"), "base64url").toString("latin1")).not.toContain("ama"))
})
it("counts again after a day", async () => {
  const ask = (email: string, now: number) => mayAsk(a, a.newsletter, email, null, now)
  expect([await ask("x@a.test", 1), await ask("X+b@a.test", 1), await ask("x@a.test", 1), await ask("y@a.test", 1), await ask("z@a.test", 1)]).toEqual(["send", "send", "quiet", "send", "full"])
  expect(await ask("x@a.test", DAY + 1)).toBe("send")
})
it("escapes a shop's name in the email, in both languages", () => {
  for (const lang of ["en", "fr"] as const) {
    const mail = confirmMail(place({ ...a, name: `A&B <i>` }, "gh", lang), "https://x.test/?a=1&b=2")
    expect(mail.html).not.toContain("<i>"); expect(mail.html).not.toContain("{shop}"); expect(mail.subject).toContain("A&B <i>")
  }
})
it("follows the dashboard only for a shop this server names, and only with a newsletter key", () => {
  const file = parseStorefronts([north, south]), said = (n: object) => merge(file, file, { storefronts: [{ ...north, newsletter: { ...newsletter, ...n } }], drafts: [] })
  expect(said({}).list.find((s) => s.id === "north")!.newsletter).toBeUndefined(); expect(said({}).refused.north).toContain("Newsletter:")
  process.env.SETTINGS_MAY_SELL = "north"
  expect(said({}).list.find((s) => s.id === "north")!.newsletter).toMatchObject({ list: 7 })
  for (const bad of [{ keyEnv: "SESSION_SECRET" }, { urlEnv: "SESSION_SECRET" }, { keyEnv: "NEWSLETTER_URL" }]) expect(said(bad).refused.north).toContain(Object.values(bad)[0])
})
