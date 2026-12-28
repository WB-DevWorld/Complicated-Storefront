import { mkdtempSync, readdirSync, readFileSync, utimesSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { afterEach, beforeEach, expect, it, vi } from "vitest"
import { bind, halves, openPass, read, unbind, write } from "@/auth/door"
import { fromFile, parseStorefronts, type Storefront } from "@/lib/config"
import { door, doorStep, mustAsk, signInOf } from "@/lib/door"
import { firstUse } from "@/lib/first-use"
import { merge } from "@/lib/published"

const [north, south] = JSON.parse(readFileSync("config/test.json", "utf8"))
const settings = { address: "https://sign-in.example.test", issuer: "https://id.example.test/realms/one", api: "https://api.example.test", website: "https://www.example.test", clientId: "the-door", own: [new URL(north.publicOrigin).hostname] }
const at = (more: object = {}) => vi.stubEnv("SIGN_IN_DOOR", JSON.stringify({ ...settings, ...more }))
beforeEach(() => { vi.stubEnv("SESSION_SECRET", "test-only"); vi.stubEnv("SIGN_IN_DOOR_SECRET", "test-only-door-secret-test-only-door-secret"); vi.stubEnv("NORTH_KEY", "pk"); vi.stubEnv("SOUTH_KEY", "pk"); vi.stubEnv("MEDUSA_URL", "http://127.0.0.1:9"); vi.stubEnv("NORTH_EDGE_KEY", "x") })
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

it("a pass opens in one shop, once, for whoever holds the other half, for two minutes", async () => {
  const [red, blue] = [{ id: "red" }, { id: "blue" }] as Storefront[], { kept, shown } = halves(), make = (now = Date.now()) => write("pass|red", { session: "locked", shown }, now)
  const pass = make(); expect(await openPass(red!, pass, "wrong")).toBeNull(); expect(await openPass(red!, pass, kept)).toBe("locked"); expect(await openPass(red!, pass, kept)).toBeNull()
  expect(await Promise.all([openPass(red!, make(), halves().kept), openPass(red!, make(), ""), openPass(blue!, make(), kept), openPass(red!, make(Date.now() - 125_000), kept), openPass(red!, null, kept)])).toEqual([null, null, null, null, null])
  expect(unbind(red!, bind(red!, "locked"))).toBe("locked"); expect(unbind(blue!, bind(red!, "locked"))).toBeUndefined(); expect(unbind(red!, "locked")).toBeUndefined()
})

it("has a key of its own, and says when it is missing or the shops'", () => {
  for (const key of ["", "short", undefined]) { vi.stubEnv("SIGN_IN_DOOR_SECRET", key); at(); expect(() => door()).toThrow("SIGN_IN_DOOR_SECRET") }
  vi.stubEnv("SESSION_SECRET", "the-same-value-in-both-places-the-same"); vi.stubEnv("SIGN_IN_DOOR_SECRET", "the-same-value-in-both-places-the-same"); expect(() => door()).toThrow("SIGN_IN_DOOR_SECRET")
})

it("asks people first wherever somebody else runs the shop or holds its address", () => {
  at({ own: ["example.test"] })
  const shop = (publicOrigin: string, business?: string) => ({ publicOrigin, signIn: { door: true as const, business } })
  expect(["https://example.test", "https://blue.example.test"].map((o) => mustAsk(shop(o)))).toEqual([false, false])
  expect([mustAsk(shop("https://blue.example.test", "Blue Ltd")), mustAsk(shop("https://notexample.test")), mustAsk(shop("https://example.test.evil.test"))]).toEqual([true, true, true])
})

it("a shop somewhere else names its business, or the server refuses it", () => {
  vi.stubEnv("SETTINGS_MAY_SELL", "*"); at({ own: [] })
  const ours = parseStorefronts([north, south]), ask = (signIn: object) => merge(ours, ours, { storefronts: [{ ...north, signIn }], drafts: [] })
  expect(ask({ door: true }).refused[north.id]).toContain("must name the business"); expect(ask({ door: true, business: "North Ltd" }).refused[north.id]).toBeUndefined()
})

it("a stop counts at once, also in a shop whose sign-in the dashboard may not change", () => {
  at(); const ours = parseStorefronts([{ ...north, signIn: { door: true } }, south])
  for (const may of ["*", ""]) {
    vi.stubEnv("SETTINGS_MAY_SELL", may)
    const { list } = merge(ours, ours, { storefronts: [{ ...north, signIn: { door: true, stopped: true } }], drafts: [] })
    expect(list.find((s) => s.id === north.id), may).toMatchObject({ signIn: undefined })
  }
})

it("counts something as used for the first time once, in memory and in a folder that copies share", async () => {
  const folder = join(mkdtempSync(join(tmpdir(), "marks-")), "door")
  for (const at of [undefined, folder]) {
    const what = `pass-${at}`, all = await Promise.all([1, 2, 3, 4].map(() => firstUse(what, 60, at)))
    expect(all.filter(Boolean)).toHaveLength(1); expect(await firstUse(what, 60, at)).toBe(false); expect(await firstUse("another", 60, at)).toBe(true)
  }
  expect(readdirSync(folder)).toHaveLength(2)
  for (const f of readdirSync(folder)) utimesSync(join(folder, f), 1, 1)
  await firstUse("third", 60, folder); expect(readdirSync(folder)).toHaveLength(1)
  const file = join(folder, readdirSync(folder)[0]!); await expect(firstUse("x", 60, file)).rejects.toThrow()
})
