import { expect, it } from "vitest"
import { copied } from "../../deploy/check-copy.mjs"
import { runs } from "../../deploy/check-dashboard.mjs"
import { back, copyFirst, publish } from "../../deploy/release.mjs"
import { render } from "../../deploy/render.mjs"

const old = "1".repeat(40), next = "2".repeat(40), mark = `${next}-5`, image = (n: number) => `ghcr.io/wb-devworld/complicated-storefront@sha256:${String(n).repeat(64)}`
/** What the dashboard says, one answer after the other; the last one stays. */
const ask = (...answers: (object | Error)[]) => copied("https://example.com/healthz", mark, {
  pause: async () => {}, tries: 4, get: async () => { const a = answers.length > 1 ? answers.shift()! : answers[0]!; if (a instanceof Error) throw a; return Response.json(a) },
})
const says = (dashboard: string, backend = "", state = "off") => ({ ok: true, release: old, backend: state, copied: { dashboard, backend } })

it("goes on only when each database that is used was copied for this release", async () => {
  expect(await ask(says(old), new Error("away"), says(mark))).toBe("")
  expect(await ask(says(mark, old, "on"), says(mark, mark, "on"))).toBe("")
  // A copy made for an earlier try is no copy for this one.
  expect(await ask(says(`${next}-4`))).toBe("no copy yet: dashboard")
  expect(await ask(says(mark, old, "away"))).toBe("no copy yet: backend")
})
it("stops for a copy that failed, and for a dashboard that says nothing", async () => {
  expect(await ask(says(`failed ${mark}`))).toBe("the copy failed: dashboard")
  expect(await ask(says(mark, `failed ${mark}`, "on"))).toBe("the copy failed: backend")
  expect(await ask(says(`failed ${next}-4`), says(mark))).toBe("")
  expect(await ask(new Error("away"))).toMatch(/didn't answer/)
  expect(await ask({ ok: false })).toMatch(/no copy yet/)
  // One from before this check. It can only be told from a broken one by its good health.
  expect(await ask({ ok: true, release: old, backend: "off" })).toBe("")
})

it("takes the old dashboard for the old one, although its copies name the release that comes", () => {
  const answer = (body: object, status = 200) => ({ status, body: JSON.stringify(body) })
  expect(runs(answer(says(mark)), next)).toBe(false)
  expect(runs(answer({ ...says(mark), release: next }), next)).toBe(true)
  expect(runs(answer({ ...says(mark), release: next, ok: false }, 503), next)).toBe(false)
  expect(runs({ status: 200, body: `<html>${next}` }, next)).toBe(false)
})

it("changes only the containers that make the copies, and the release then leaves those alone", () => {
  const one = publish({}, old, image(1)), text = render("dashboard-staging", one), first = copyFirst(one, text, mark)
  const lines = (a: string, b: string) => b.split("\n").filter((line, i) => line !== a.split("\n")[i])
  expect(lines(text, first.text)).toEqual(Array(2).fill(`      RELEASE: "${mark}"`))
  const two = publish(first.copies, next, image(2)), after = render("dashboard-staging", two)
  expect(lines(first.text, after)).toEqual(Array(2).fill(`    image: ${image(2)}`))
  // Going back makes copies of its own, and so does another release after a failed one.
  expect(render("dashboard-staging", back(two))).not.toContain(mark)
  expect(render("dashboard-staging", publish(first.copies, "3".repeat(40), image(3)))).not.toContain(mark)
  expect(() => copyFirst({}, text, mark)).toThrow(); expect(() => copyFirst(one, "services: {}", mark)).toThrow()
})
