import { readdirSync, readFileSync } from "node:fs"
import { describe, expect, it } from "vitest"
import { MOMO, parseStorefronts } from "@/lib/config"
import { waysToPay } from "@/lib/abroad"
import { offersMomo, pictureKind, stateOf, transactionId } from "@/lib/momo"
import { merge } from "@/lib/published"

const [north] = JSON.parse(readFileSync("config/test.json", "utf8")), way = { provider: MOMO, label: { en: "By hand", fr: "À la main" } }
const waiting = { status: "awaiting_payment", seconds_left: 60 } as const

describe("Mobile Money sent by hand", () => {
  // The account belongs to another company than the seller. The owner decides about that first.
  it("is off in every shop", () => {
    for (const name of readdirSync("config").filter((f) => f.endsWith(".json"))) expect(readFileSync(`config/${name}`, "utf8"), name).not.toContain(MOMO)
  })
  it("can't be switched on from the dashboard, only left on", () => {
    Object.assign(process.env, { MEDUSA_URL: "http://m", NORTH_KEY: "a", NORTH_EDGE_KEY: "c", SETTINGS_MAY_SELL: "*" })
    const file = parseStorefronts([north]), on = parseStorefronts([{ ...north, payments: [...north.payments, way] }]), asked = { storefronts: [{ ...north, payments: [way] }], drafts: [] }
    const refused = merge(file, file, asked)
    expect(refused.list[0]!.payments).toEqual([]); expect(refused.refused.north).toContain("only the server's own file")
    expect(offersMomo(merge(on, on, asked).list[0]!)).toBe(true)
    delete process.env.SETTINGS_MAY_SELL
  })
  it("is offered for cedis only", () => {
    const shop = parseStorefronts([{ ...north, payments: [...north.payments, way] }])[0]!
    expect(waysToPay(shop, "GHS", "gh").at(-1)?.provider).toBe(MOMO); expect(waysToPay(shop, "usd", "us")).toEqual(shop.payments.slice(0, -1))
  })
  it("is paid only when Medusa says so, and asks for no money after its time", () => {
    expect(stateOf(waiting, "authorized")).toBe("pay"); expect(stateOf({ ...waiting, seconds_left: 0 }, "authorized")).toBe("over")
    expect(stateOf({ status: "submitted", seconds_left: 0 }, "authorized")).toBe("checking"); expect(stateOf({ status: "confirmed", seconds_left: 0 }, "authorized")).toBe("paid")
    expect(stateOf({ status: "rejected", seconds_left: 0 }, "canceled")).toBe("rejected"); expect(stateOf({ status: "expired", seconds_left: 0 }, "canceled")).toBe("over")
    // Staff used Medusa's ordinary buttons.
    expect(stateOf(waiting, "captured")).toBe("paid"); expect(stateOf(waiting, "canceled")).toBe("over"); expect(stateOf({ status: "submitted", seconds_left: 0 }, "canceled")).toBe("over")
    for (const odd of [undefined, "authorized", "not_paid", "awaiting"]) expect(stateOf(waiting, odd)).not.toBe("paid")
  })
  it("knows a transaction ID and a picture as Medusa does", () => {
    expect(transactionId(" 1234 5678 ")).toBe("12345678")
    for (const bad of ["12345", "a".repeat(41), "123456/7", null, undefined]) expect(transactionId(bad)).toBeNull()
    expect(pictureKind(Buffer.from("iVBORw0KGgo=", "base64"))).toBe("image/png"); expect(pictureKind(Buffer.from([0xff, 0xd8, 0xff, 0xe0]))).toBe("image/jpeg"); expect(pictureKind(Buffer.from("RIFF1234WEBPVP8 "))).toBe("image/webp")
    for (const bad of ["<svg/>", "GIF89a", "", "RIFF1234WAVE"]) expect(pictureKind(Buffer.from(bad))).toBeNull()
  })
})
