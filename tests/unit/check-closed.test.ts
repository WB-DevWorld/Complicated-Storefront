import { expect, it } from "vitest"
import { seen } from "../../deploy/check-closed.mjs"

const pause = async () => {}
/** The website's answers, one after the other; the last one stays. */
const site = (...answers: (Response | Error)[]) => async () => { const next = answers.length > 1 ? answers.shift()! : answers[0]!; if (next instanceof Error) throw next; return next.clone() }
const says = (status: number, body = "<h1>Not found</h1>") => new Response(body, { status })

it("believes that the shop is hidden only when the website itself answered", async () => {
  expect(await seen("https://example.com/shop", { get: site(says(404)), pause })).toBe("")
  expect(await seen("https://example.com/shop", { get: site(new Error("away"), says(404)), pause })).toBe("")
  expect(await seen("https://example.com/shop", { get: site(says(200, '<script src="/_next/static/a.js">')), pause })).toMatch(/for everybody/)
})
it("fails when nothing answered, or somebody in between refused", async () => {
  expect(await seen("https://example.com/shop", { get: site(new Error("away")), pause })).toMatch(/no answer/)
  for (const status of [403, 429, 503, 522]) expect(await seen("https://example.com/shop", { get: site(says(status)), pause }), String(status)).toMatch(String(status))
})
