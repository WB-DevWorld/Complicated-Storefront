import { expect, it } from "vitest"
import { type Way, withOthers } from "@/components/ways"

it("leads to other shops from the shop's own bottom too, once on each screen", () => {
  const way = (href: string, children: Way[] = []): Way => ({ id: href, name: href, href, children }), others = way("/shop/shops")
  const ends = (foot: Parameters<typeof withOthers>[0]) => withOthers(foot, others).map((f) => f.ways.filter((x) => x === others).length)
  expect(ends([{ id: "a", on: undefined, ways: [way("/x")] }, { id: "b", on: undefined, ways: [way("/y")] }])).toEqual([0, 1])
  expect(ends([{ id: "a", on: "computer", ways: [way("/x")] }, { id: "b", on: "phone", ways: [way("/y")] }])).toEqual([1, 1])
  expect(ends([{ id: "a", on: "computer", ways: [way("/x")] }])).toEqual([1])
  expect(ends([{ id: "a", on: undefined, ways: [way("/x", [way("/shop/shops")])] }, { id: "b", on: undefined, ways: [way("/y")] }])).toEqual([0, 0])
})
