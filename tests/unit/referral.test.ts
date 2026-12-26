import { describe, expect, it } from "vitest"
import { readReferral } from "@/lib/referral"
import { seal } from "@/lib/session"

process.env.SESSION_SECRET = "test-only"
const DAY = 86_400_000, now = Date.parse("2027-01-31T12:00:00Z")
const shop = { id: "north", referrals: { days: 30 }, publicOrigin: "https://north.test", publicPath: "" }
const kept = (id: string, code: string, at: number) => seal(`${id}|ref`, `${code}.${at / 1000}`)

describe("who sent a customer", () => {
  it("counts for as many days as the shop says, also when it says fewer than before", () => {
    const at = now - 20 * DAY
    expect(readReferral(shop, kept("north", "KOFI2345", at), now)).toEqual({ referral_code: "KOFI2345", referral_at: "2027-01-11T12:00:00.000Z" })
    expect(readReferral({ ...shop, referrals: { days: 14 } }, kept("north", "KOFI2345", at), now)).toBeNull()
    expect(readReferral({ ...shop, referrals: undefined }, kept("north", "KOFI2345", at), now)).toBeNull()
  })
  it("never counts in another shop, or when it was changed", () => {
    expect(readReferral(shop, kept("south", "KOFI2345", now), now)).toBeNull()
    expect(readReferral(shop, kept("north", "KOFI2345", now).replace("KOFI", "AMAA"), now)).toBeNull()
    expect(readReferral(shop, undefined, now)).toBeNull()
  })
})
