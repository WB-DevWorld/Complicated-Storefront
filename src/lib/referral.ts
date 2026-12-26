import type { NextRequest, NextResponse } from "next/server"
import { cookies } from "next/headers"
import { REFERRAL_CODE } from "@/settings/referrals"
import type { Storefront } from "./config"
import { seal, unseal } from "./session"

/**
 * Who sent this customer. The browser keeps the code of the last referral link that was opened and when, and
 * the order carries both in Medusa. The shop doesn't know which codes exist: the dashboard matches them.
 */
const DAY = 86_400
type Shop = Pick<Storefront, "id" | "referrals" | "publicOrigin" | "publicPath">
const nameOf = (shop: Pick<Shop, "id">) => `sf_${shop.id}_ref`
const scopeOf = (shop: Pick<Shop, "id">) => `${shop.id}|ref`

/** For the proxy: a page opened with a code in its address. The newest link takes the place of an earlier one. */
export function noteReferral(shop: Shop, request: NextRequest, answer: NextResponse, now = Date.now()) {
  const code = request.nextUrl.searchParams.get("ref") ?? ""
  if (!shop.referrals || request.method !== "GET" || !REFERRAL_CODE.test(code)) return
  answer.cookies.set(nameOf(shop), seal(scopeOf(shop), `${code}.${Math.floor(now / 1000)}`), {
    httpOnly: true, sameSite: "lax", secure: shop.publicOrigin.startsWith("https:"), path: shop.publicPath || "/", maxAge: shop.referrals.days * DAY,
  })
}

/** The code and its time, or null when it is too old, changed by hand, or the shop follows no links. */
export function readReferral(shop: Shop, kept: string | undefined, now = Date.now()) {
  const [code = "", at = ""] = unseal(scopeOf(shop), kept)?.split(".") ?? [], age = now / 1000 - Number(at)
  return shop.referrals && REFERRAL_CODE.test(code) && age <= shop.referrals.days * DAY ? { referral_code: code, referral_at: new Date(Number(at) * 1000).toISOString() } : null
}
/** What the basket is marked with, and its order after it. Nothing for almost everybody. */
export const referralMarks = async (shop: Shop): Promise<Record<string, string>> => (shop.referrals && readReferral(shop, (await cookies()).get(nameOf(shop))?.value)) || {}
