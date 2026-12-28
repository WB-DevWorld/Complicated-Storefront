import { afterEach, beforeEach, expect, it, vi } from "vitest"
import { GOODS, LISTS, type Life, MOST, PRICES, remember, rememberEach } from "@/lib/keep"

const life: Life = { fresh: 1000, most: 2000 }
beforeEach(() => { vi.useFakeTimers() })
afterEach(() => { vi.useRealTimers(); vi.restoreAllMocks() })
const settle = () => vi.advanceTimersByTimeAsync(0)

it("asks once for many at the same time, renews in the background, and never gives an answer that is too old", async () => {
  let n = 0
  const read = vi.fn(async () => ++n)
  expect(await Promise.all([1, 2, 3].map(() => remember("a", life, read)))).toEqual([1, 1, 1])
  vi.advanceTimersByTime(1500)
  expect(await Promise.all([remember("a", life, read), remember("a", life, read)])).toEqual([1, 1])
  await settle()
  expect(read).toHaveBeenCalledTimes(2)
  expect(await remember("a", life, read)).toBe(2)
  vi.advanceTimersByTime(2500)
  expect(await remember("a", life, read)).toBe(3)
})

it("keeps an empty shop only as long as a price, so the first goods of a shop show soon", async () => {
  let goods: string[] = []
  const read = vi.fn(async () => goods)
  expect(await remember("first", GOODS, read)).toEqual([])
  goods = ["paint"]
  vi.advanceTimersByTime(PRICES.fresh - 1); expect(await remember("first", GOODS, read)).toEqual([]); expect(read).toHaveBeenCalledTimes(1)
  vi.advanceTimersByTime(2); await remember("first", GOODS, read); await settle()
  expect(await remember("first", GOODS, read)).toEqual(["paint"])
  // A list with something in it stays as long as before.
  vi.advanceTimersByTime(PRICES.most + 1); expect(await remember("first", GOODS, read)).toEqual(["paint"]); await settle()
  expect(read).toHaveBeenCalledTimes(2)
  // Other lists may well be empty for ever.
  const none = vi.fn(async () => []); await remember("none", LISTS, none); vi.advanceTimersByTime(PRICES.most + 1); await remember("none", LISTS, none); expect(none).toHaveBeenCalledTimes(1)
})

it("goes on with the old answer when Medusa fails for a moment, then says so", async () => {
  vi.spyOn(console, "error").mockImplementation(() => {})
  await remember("b", life, async () => "old")
  const down = async () => { throw new Error("down") }
  vi.advanceTimersByTime(1500)
  expect(await remember("b", life, down)).toBe("old"); await settle()
  expect(await remember("b", life, down)).toBe("old"); await settle()
  vi.advanceTimersByTime(1000)
  await expect(remember("b", life, down)).rejects.toThrow("down")
})

it("keeps nothing for an address without a product, and nothing at all when told so", async () => {
  const none = vi.fn(async () => null)
  await remember("c", life, none); await remember("c", life, none)
  expect(none).toHaveBeenCalledTimes(2)
  const off = vi.fn(async () => 1)
  await remember("d", { fresh: 0, most: 0 }, off); await remember("d", { fresh: 0, most: 0 }, off)
  expect(off).toHaveBeenCalledTimes(2)
})

it("reads only the products it doesn't have, in the order asked, and drops one that is gone", async () => {
  let there = ["1", "2", "3"]
  const read = vi.fn(async (ids: string[]) => ids.filter((id) => there.includes(id)).map((id) => ({ id })))
  const ids = async (...want: string[]) => (await rememberEach("shop|", life, want, read)).map((x) => x.id)
  expect(await ids("2", "1")).toEqual(["2", "1"])
  expect(await ids("3", "2", "9")).toEqual(["3", "2"])
  expect(read.mock.lastCall![0]).toEqual(["3", "9"])
  there = ["3"]; vi.advanceTimersByTime(1500)
  await ids("1", "2"); await settle()
  expect(await ids("1", "2", "3")).toEqual(["3"])
  expect(await rememberEach("other|", life, ["1"], read)).toEqual([])
})

it("lets the list go that nobody asked for longest, before the memory is full", async () => {
  const list = (part: number) => vi.fn(async () => new Array<number>(Math.floor(MOST * part)))
  const [a, b, c, huge] = [list(0.4), list(0.4), list(0.4), list(1.5)], ask = (key: string, read: () => Promise<number[]>) => remember(`list ${key}`, life, read)
  await ask("a", a); await ask("b", b); await ask("a", a); await ask("c", c)
  // Somebody asked for the first again meanwhile, so the second made room.
  await ask("a", a); expect(a).toHaveBeenCalledTimes(1)
  await ask("b", b); expect(b).toHaveBeenCalledTimes(2)
  // One larger than all the room stays too, alone, so that not every page reads it again.
  await ask("huge", huge); await ask("huge", huge); expect(huge).toHaveBeenCalledTimes(1)
  await ask("a", a); expect(a).toHaveBeenCalledTimes(2)
  // A renewed list counts once.
  for (let i = 0; i < 5; i++) { vi.advanceTimersByTime(1500); await ask("a", a); await settle() }
  const calls = a.mock.calls.length; await ask("b", b); await ask("a", a); expect(a).toHaveBeenCalledTimes(calls)
})
