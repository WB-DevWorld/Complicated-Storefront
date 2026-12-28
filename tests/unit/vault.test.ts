import { beforeEach, describe, expect, it } from "vitest"
import { readFileSync } from "node:fs"
import { parseStorefronts, secret } from "@/lib/config"
import { merge } from "@/lib/published"
import { open, seal } from "@/lib/vault"

const [north, south] = JSON.parse(readFileSync("config/test.json", "utf8")), file = parseStorefronts([north, south])
const value = "pk_only_blue_door_knows", NAME = "BLUE_DOOR_MEDUSA_KEY"
const blue = (more: object = {}) => ({ ...south, id: "blue-door", hosts: ["blue.test"], publicOrigin: "https://blue.test", medusa: { ...south.medusa, publishableKeyEnv: NAME }, keys: { [NAME]: seal("blue-door", NAME, value) }, ...more })
const ask = (...storefronts: unknown[]) => merge(file, file, { storefronts, drafts: [] })
const found = (r: ReturnType<typeof merge>, id = "blue-door") => r.list.find((s) => s.id === id)

beforeEach(() => { delete process.env[NAME]; Object.assign(process.env, { VAULT_KEY: "test-only-vault-key-of-32-characters", MEDUSA_URL: "http://m", NORTH_KEY: "a", SOUTH_KEY: "b", NORTH_EDGE_KEY: "c" }) })

describe("locked keys", () => {
  it("open for their shop and their name only", () => {
    const sealed = seal("blue-door", NAME, value)
    expect(sealed).toMatch(/^v1\.[\w-]{16}\.[\w-]+$/); expect(sealed).not.toContain(value); expect(seal("blue-door", NAME, value)).not.toBe(sealed)
    expect(open("blue-door", NAME, sealed)).toBe(value)
    for (const [shop, name, text] of [["other", NAME, sealed], ["blue-door", "BLUE_DOOR_CUSTOMER_KEY", sealed], ["blue-door", NAME, sealed.slice(0, -4) + "AAAA"], ["blue-door", NAME, sealed.replace("v1", "v2")], ["blue-door", NAME, "x"], ["blue-door", NAME, ""]] as const) expect(() => open(shop, name, text), `${shop} ${name}`).toThrow(/can't be opened/)
    process.env.VAULT_KEY = "another-vault-key-of-32-characters!!"; expect(() => open("blue-door", NAME, sealed)).toThrow(/can't be opened/)
    for (const short of ["", "short"]) { process.env.VAULT_KEY = short; expect(() => seal("a", "A", "x")).toThrow(/VAULT_KEY/) }
  })
  it("stand in for a value of the server, which wins when it is there", () => {
    const { list, refused } = ask(blue()), shop = found({ list } as never)!
    expect(refused).toEqual({}); expect(secret(NAME, shop)).toBe(value); expect(() => secret(NAME)).toThrow(/not set/); expect(() => secret(NAME, file[0])).toThrow(/not set/)
    expect(JSON.stringify(list)).not.toContain(value)
    process.env[NAME] = "typed"; expect(secret(NAME, shop)).toBe("typed")
  })
  it("open for a shop's draft too", () => {
    const { list, refused } = merge(file, file, { storefronts: [], drafts: [blue()] }, "https://preview.test")
    expect(refused).toEqual({}); expect(secret(NAME, list.find((s) => s.preview))).toBe(value)
  })
  it("refuse only their own shop's record when they don't open, and never say the value", () => {
    const { list, refused } = ask(blue({ keys: { [NAME]: seal("other", NAME, value) } }), { ...north, name: "New" })
    expect(list.map((s) => s.name)).toEqual(["South Garden", "New"]); expect(Object.keys(refused)).toEqual(["blue-door"])
    expect(refused["blue-door"]).toContain(`${NAME} can't be opened`); expect(JSON.stringify(refused)).not.toContain(value)
    // The record in use stays, with its working key.
    const now = ask(blue()).list, after = merge(file, now, { storefronts: [blue({ name: "Broken", keys: { [NAME]: "v1.x.y" } })], drafts: [] })
    expect(found(after)?.name).toBe("South Garden"); expect(secret(NAME, found(after))).toBe(value)
    const locked = blue(); delete process.env.VAULT_KEY; expect(ask(locked).refused["blue-door"]).toContain("VAULT_KEY")
  })
  it("can't stand in for a name that isn't the shop's own, or for an address", () => {
    const as = (name: string, medusa: object) => ask(blue({ medusa: { ...south.medusa, publishableKeyEnv: NAME, ...medusa }, keys: { [NAME]: seal("blue-door", NAME, value), [name]: seal("blue-door", name, "x") } })).refused["blue-door"]
    expect(as("BLUE_OTHER_MEDUSA_KEY", { publishableKeyEnv: "BLUE_OTHER_MEDUSA_KEY" })).toContain("can't come from the dashboard")
    process.env.SETTINGS_MAY_SELL = "*"
    try { expect(as("BLUE_DOOR_MEDUSA_URL", { urlEnv: "BLUE_DOOR_MEDUSA_URL" })).toContain("can't come from the dashboard") } finally { delete process.env.SETTINGS_MAY_SELL }
  })
})

describe("a key's name", () => {
  const named = (id: string, publishableKeyEnv: string, more = {}) => ({ ...south, id, hosts: [`${id}.test`], publicOrigin: `https://${id}.test`, medusa: { ...south.medusa, publishableKeyEnv }, ...more })
  it("of another shop is refused, whichever comes first, and also in a draft", () => {
    Object.assign(process.env, { [NAME]: "k", FIRST_MEDUSA_KEY: "k", SHARED_MEDUSA_KEY: "k" })
    for (const order of [[blue(), named("thief", NAME)], [named("thief", NAME), blue()]]) {
      const r = ask(...order); expect(found(r)).toBeTruthy(); expect(found(r, "thief")).toBeUndefined(); expect(r.refused).toEqual({ thief: `${NAME} is another shop's key` })
    }
    expect(ask(named("one", "SHARED_MEDUSA_KEY"), named("two", "SHARED_MEDUSA_KEY")).refused).toEqual({ two: "SHARED_MEDUSA_KEY is another shop's key" })
    expect(merge(file, file, { storefronts: [blue()], drafts: [named("thief", NAME)] }, "https://preview.test").refused["thief--draft"]).toContain("another shop's key")
    delete process.env.FIRST_MEDUSA_KEY; delete process.env.SHARED_MEDUSA_KEY
  })
  it("that two shops of the server's own file share stays shared, and Medusa's address is for all", () => {
    process.env.TWIN_MEDUSA_KEY = "k"
    const twins = [named("twin", "TWIN_MEDUSA_KEY"), named("twin-books", "TWIN_MEDUSA_KEY")], own = parseStorefronts(twins)
    const r = merge(own, own, { storefronts: [...twins.map((t) => ({ ...t, name: "New" })), named("other", "TWIN_MEDUSA_KEY")], drafts: [] })
    expect(r.list.map((s) => [s.id, s.name])).toEqual([["twin", "New"], ["twin-books", "New"]]); expect(Object.keys(r.refused)).toEqual(["other"])
    delete process.env.TWIN_MEDUSA_KEY
  })
})
