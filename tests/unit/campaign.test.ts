import { describe, expect, it } from "vitest"
import { campaignIn, readCampaign } from "@/lib/campaign"
import { seal } from "@/lib/session"

process.env.SESSION_SECRET = "test-only"
const DAY = 86_400_000, now = Date.parse("2027-01-31T12:00:00Z")
const shop = { id: "north", campaigns: { days: 30 }, publicOrigin: "https://north.test", publicPath: "" }
const kept = (id: string, words: string, at: number) => seal(`${id}|from`, `${words}!${at / 1000}`)
const said = (query: string) => campaignIn(new URLSearchParams(query))

describe("which campaign brought a customer", () => {
  it("reads a link's words the same way however they were typed", () => {
    expect(said("utm_source=Facebook&utm_medium=Paid&utm_campaign=Paint+Week")).toEqual(["facebook", "paid", "paint_week"])
    expect(said("utm_source=flyer")).toEqual(["flyer", "", ""])
    expect(said("utm_campaign=paint_week")).toBeNull()
  })
  it("leaves out what may be a person, or would break the mark", () => {
    for (const word of ["ama@example.test", "233200000000", "call-0200000000", "a!b", "a~b", "<b>", "x".repeat(41), "-x"]) {
      expect(said(`utm_source=sms&utm_campaign=${encodeURIComponent(word)}`), word).toEqual(["sms", "", ""])
      expect(said(`utm_source=${encodeURIComponent(word)}`), word).toBeNull()
    }
  })
  it("knows an advert by its click number and never keeps the number", () => {
    expect(said("gclid=Cj0KCQ")).toEqual(["google", "cpc", ""])
    expect(said("gclid=Cj0KCQ&utm_source=google&utm_medium=cpc&utm_campaign=drills")).toEqual(["google", "cpc", "drills"])
    expect(said("gclid=")).toBeNull()
  })
  it("counts for as many days as the shop says, also when it says fewer than before", () => {
    const at = now - 20 * DAY, mark = kept("north", "facebook!paid!paint_week", at)
    expect(readCampaign(shop, mark, now)).toEqual({ campaign_source: "facebook", campaign_medium: "paid", campaign_name: "paint_week", campaign_at: "2027-01-11T12:00:00.000Z" })
    expect(readCampaign({ ...shop, campaigns: { days: 14 } }, mark, now)).toBeNull()
    expect(readCampaign({ ...shop, campaigns: undefined }, mark, now)).toBeNull()
  })
  it("never counts in another shop, or when it was changed", () => {
    expect(readCampaign(shop, kept("south", "facebook!!", now), now)).toBeNull()
    expect(readCampaign(shop, kept("north", "facebook!!", now).replace("facebook", "tiktok"), now)).toBeNull()
    expect(readCampaign(shop, undefined, now)).toBeNull()
  })
})
