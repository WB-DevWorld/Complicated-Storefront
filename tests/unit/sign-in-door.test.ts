import { readFileSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { afterEach, beforeEach, expect, it, vi } from "vitest"
import { bind, halves, openPass, read, unbind, write } from "@/auth/door"
import { fromFile, parseStorefronts, type Storefront } from "@/lib/config"
import { door, doorStep, signInOf } from "@/lib/door"
import { merge } from "@/lib/published"

const [north, south] = JSON.parse(readFileSync("config/test.json", "utf8"))
const settings = { address: "https://sign-in.example.test", issuer: "https://id.example.test/realms/one", api: "https://api.example.test", website: "https://www.example.test", clientId: "the-door" }
const at = (more: object = {}) => vi.stubEnv("SIGN_IN_DOOR", JSON.stringify({ ...settings, ...more }))
beforeEach(() => { vi.stubEnv("SESSION_SECRET", "test-only"); vi.stubEnv("NORTH_KEY", "pk"); vi.stubEnv("SOUTH_KEY", "pk"); vi.stubEnv("MEDUSA_URL", "http://127.0.0.1:9"); vi.stubEnv("NORTH_EDGE_KEY", "x") })
afterEach(() => vi.unstubAllEnvs())

it("a server without a door refuses a shop that asks for one, and never sends people nowhere", () => {
  const file = join(tmpdir(), `door-${process.pid}.json`); writeFileSync(file, JSON.stringify([{ ...north, signIn: { door: true } }])); vi.stubEnv("STOREFRONTS_FILE", file)
  expect(() => fromFile()).toThrow("SIGN_IN_DOOR")
  at(); expect(signInOf(fromFile()[0]!)).toMatchObject({ clientId: "the-door" })
  // From the dashboard: the shop keeps what it had, and staff read why.
  vi.stubEnv("SIGN_IN_DOOR", ""); vi.stubEnv("SETTINGS_MAY_SELL", "*")
  const ours = parseStorefronts([north, south]), asked = { storefronts: [{ ...north, signIn: { door: true } }], drafts: [] }
  const without = merge(ours, ours, asked); expect(without.refused[north.id]).toContain("SIGN_IN_DOOR"); expect(without.list.find((s) => s.id === north.id)?.signIn).toEqual(ours[0]!.signIn)
  at(); expect(merge(ours, ours, asked).list.find((s) => s.id === north.id)?.signIn).toEqual({ door: true })
})

it("takes only a whole and safe setting", () => {
  for (const address of ["http://", "https://a.test/", "https://a.test/x/", "https://a.test/?x=1", "https://a.test/#x", "https://a.test/../x"]) { at({ address }); expect(() => door(), address).toThrow() }
  at({ clientId: undefined }); expect(() => door()).toThrow("SIGN_IN_DOOR is not right: clientId")
  vi.stubEnv("STOREFRONTS_FILE", "config/test.json"); vi.stubEnv("SIGN_IN_DOOR", "pasted-secret"); expect(() => fromFile()).toThrow(/^SIGN_IN_DOOR is not right: it is not JSON$/)
  expect(() => parseStorefronts([{ ...north, signIn: { door: false } }])).toThrow()
})

it("knows its own three addresses and nothing else", () => {
  vi.stubEnv("SIGN_IN_DOOR", ""); expect(doorStep("sign-in.example.test", "/sign-in")).toBeNull()
  at(); expect(["/sign-in", "/callback", "/signed-out", "/", "/sign-in/", "/x/sign-in"].map((p) => doorStep("Sign-in.example.test", p))).toEqual(["sign-in", "callback", "signed-out", null, null, null])
  at({ address: "https://shop.example.test/platform/door" }); expect([doorStep("shop.example.test", "/platform/door/callback"), doorStep("shop.example.test", "/callback"), doorStep("other.test", "/platform/door/callback")]).toEqual(["callback", null, null])
})

it("a note works for one purpose and a short time", () => {
  const now = Date.now(), note = write("ask", { shop: "red" }, now)
  expect(read("ask", note, 60, now + 59_000)).toMatchObject({ shop: "red" })
  for (const [purpose, text, when] of [["ask", note, now + 62_000], ["ask", note, now - 10_000], ["out", note, now], ["ask", `${note}x`, now], ["ask", "", now], ["ask", null, now]] as const) expect(read(purpose, text, 60, when)).toBeNull()
})

it("a pass opens in one shop, for whoever holds the other half, for two minutes", () => {
  const [red, blue] = [{ id: "red" }, { id: "blue" }] as Storefront[], { kept, shown } = halves(), make = (now = Date.now()) => write("pass|red", { session: "locked", shown }, now)
  expect(openPass(red!, make(), kept)).toBe("locked")
  expect([openPass(red!, make(), halves().kept), openPass(red!, make(), ""), openPass(blue!, make(), kept), openPass(red!, make(Date.now() - 125_000), kept), openPass(red!, null, kept)]).toEqual([null, null, null, null, null])
  expect(unbind(red!, bind(red!, "locked"))).toBe("locked"); expect(unbind(blue!, bind(red!, "locked"))).toBeUndefined(); expect(unbind(red!, "locked")).toBeUndefined()
})
