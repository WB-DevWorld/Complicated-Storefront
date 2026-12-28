import { afterEach, beforeEach, expect, it, vi } from "vitest"
import type { Storefront } from "@/lib/config"
import { call, NoAnswer, Refused } from "@/lib/medusa"

const shop = { id: "busy-test", medusa: { urlEnv: "BUSY_URL", publishableKeyEnv: "BUSY_KEY" } } as unknown as Storefront
const busy = (wait?: string) => new Response('{"message":"Too many requests"}', { status: 429, headers: wait === undefined ? {} : { "retry-after": wait } })
const good = () => new Response('{"ok":true}')
beforeEach(() => { vi.stubEnv("BUSY_URL", "http://medusa.test"); vi.stubEnv("BUSY_KEY", "pk_test"); vi.useFakeTimers() })
afterEach(() => { vi.useRealTimers(); vi.unstubAllEnvs(); vi.unstubAllGlobals() })
/** Asks once and lets the clock run. */
async function ask(...answers: Response[]) {
  const fetched = vi.fn(async () => answers.shift()!); vi.stubGlobal("fetch", fetched)
  const from = Date.now(), done = call(shop, "/store/products/x", { method: "POST" }).then((value) => ({ value }), (error: unknown) => ({ error }))
  await vi.runAllTimersAsync()
  return { ...(await done), asked: fetched.mock.calls.length, waited: Date.now() - from }
}

it("waits as long as Medusa asks, and then asks again", async () => {
  expect(await ask(busy("2"), good())).toEqual({ value: { ok: true }, asked: 2, waited: 2000 })
  // Without a time, or with one that can't be read: a second.
  expect(await ask(busy(), busy("soon"), good())).toEqual({ value: { ok: true }, asked: 3, waited: 2000 })
  expect((await ask(busy(new Date(Date.now() + 3000).toUTCString()), good()))).toMatchObject({ value: { ok: true }, asked: 2 })
})
it("gives up when the wait is too long for a customer, as no answer and never as a refusal", async () => {
  const long = await ask(busy("60"), good()); expect(long).toMatchObject({ asked: 1, waited: 0 })
  const often = await ask(...Array.from({ length: 9 }, () => busy("0"))); expect(often).toMatchObject({ asked: 5, waited: 4000 })
  for (const { error } of [long, await ask(busy("3"), busy("3"), good())] as { error?: unknown }[]) { expect(error).toBeInstanceOf(NoAnswer); expect(error).not.toBeInstanceOf(Refused) }
})
