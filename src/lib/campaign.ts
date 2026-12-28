import type { NextRequest, NextResponse } from "next/server"
import { cookies } from "next/headers"
import { CAMPAIGN_WORD } from "@/settings/campaigns"
import type { Storefront } from "./config"
import { referralMarks } from "./referral"
import { seal, unseal } from "./session"

/**
 * Which campaign brought this customer. The browser keeps what the last campaign link said of itself and when it
 * was opened, and the order carries both in Medusa. What a campaign cost, and what it earned, is worked out elsewhere.
 */
const DAY = 86_400
type Shop = Pick<Storefront, "id" | "campaigns" | "publicOrigin" | "publicPath">
const nameOf = (shop: Pick<Shop, "id">) => `sf_${shop.id}_from`
const scopeOf = (shop: Pick<Shop, "id">) => `${shop.id}|from`

/** Adverts that name themselves only by the number of a click. The number belongs to one person, so it is never kept. */
const CLICKS: [string, string][] = [["gclid", "google"], ["gbraid", "google"], ["wbraid", "google"], ["msclkid", "bing"], ["ttclid", "tiktok"]]
const wordOf = (raw: string | null) => {
  const word = (raw ?? "").trim().toLowerCase().replace(/\s+/g, "_")
  return CAMPAIGN_WORD.test(word) ? word : ""
}
/** Source, medium and campaign of an address, or null when it names no source. A word that doesn't fit is left out. */
export function campaignIn(asked: URLSearchParams): [source: string, medium: string, campaign: string] | null {
  const click = CLICKS.find(([name]) => asked.get(name)), source = wordOf(asked.get("utm_source")) || click?.[1]
  return source ? [source, wordOf(asked.get("utm_medium")) || (click ? "cpc" : ""), wordOf(asked.get("utm_campaign"))] : null
}

/** For the proxy: a page opened from a campaign link. The newest takes the place of an earlier one. */
export function noteCampaign(shop: Shop, request: NextRequest, answer: NextResponse, now = Date.now()) {
  if (!shop.campaigns || request.method !== "GET") return
  const words = campaignIn(request.nextUrl.searchParams)
  if (!words) return
  answer.cookies.set(nameOf(shop), seal(scopeOf(shop), [...words, Math.floor(now / 1000)].join("!")), {
    httpOnly: true, sameSite: "lax", secure: shop.publicOrigin.startsWith("https:"), path: shop.publicPath || "/", maxAge: shop.campaigns.days * DAY,
  })
}

/** The campaign and its time, or null when it is too old, changed by hand, or the shop follows no campaigns. */
export function readCampaign(shop: Shop, kept: string | undefined, now = Date.now()): Record<string, string> | null {
  const [source = "", medium, campaign, at] = unseal(scopeOf(shop), kept)?.split("!") ?? []
  if (!shop.campaigns || !source || now / 1000 - Number(at) > shop.campaigns.days * DAY) return null
  // Empty words are written too: Medusa adds to what a basket is marked with, and an earlier campaign's name would stay beside this source.
  return { campaign_source: source, campaign_medium: medium!, campaign_name: campaign!, campaign_at: new Date(Number(at) * 1000).toISOString() }
}

/** What the basket is marked with, and its order after it: the referral link and the campaign. Nothing for almost everybody. */
export async function marksOf(shop: Storefront): Promise<Record<string, string>> {
  const campaign = shop.campaigns && readCampaign(shop, (await cookies()).get(nameOf(shop))?.value)
  return { ...(await referralMarks(shop)), ...campaign }
}
