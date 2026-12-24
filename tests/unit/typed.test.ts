import { beforeAll, expect, it } from "vitest"
import { lock, unlock } from "@/lib/typed"

beforeAll(() => { process.env.SESSION_SECRET = "test-only" })
const scope = Buffer.from("one|gh"), typed = { values: { phone: "12", city: "Accra" }, wrong: { phone: "phone" as const } }
it("gives back what was typed, only to the same shop and country, and shows nothing of it on the way", () => {
  const sealed = lock(scope, typed)
  expect(unlock(scope, sealed)).toEqual(typed); expect(Buffer.from(sealed, "base64url").toString("latin1")).not.toContain("Accra")
  expect(unlock(Buffer.from("one|tg"), sealed)).toBeUndefined(); expect(unlock(scope, `${sealed.slice(0, -4)}AAAA`)).toBeUndefined()
  for (const x of [undefined, "", "x"]) expect(unlock(scope, x)).toBeUndefined()
})
