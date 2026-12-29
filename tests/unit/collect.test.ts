import { readFileSync } from "node:fs"
import { inspect } from "node:util"
import { afterEach, expect, test, vi } from "vitest"
import { collect, envelopeOf, framesOf, quiet, targetOf } from "../../src/lib/collect"
import { alerts, checkOf, often, signInFailed, trouble } from "../../src/lib/trouble"

afterEach(() => { vi.unstubAllGlobals(); delete process.env.ERRORS_DSN })

test("knows where to send, and never sends readable over the internet", () => {
  expect(targetOf("https://abc@errors.example/3")).toEqual({ url: "https://errors.example/api/3/envelope/", key: "abc" })
  expect(targetOf("http://abc@glitchtip:8000/3")?.url).toBe("http://glitchtip:8000/api/3/envelope/")
  for (const no of [undefined, "", "errors.example", "http://abc@errors.example/3", "https://errors.example/3", "https://abc@errors.example/"]) expect(targetOf(no)).toBeNull()
})

test("sends where in the code it was, and nothing of the message on top of the stack", () => {
  const stack = "Error: no order for ama@north.test\n    at order (file:///app/src/lib/medusa.ts:12:7)\n    at async Page (/app/.next/server/chunks/1.js:3:40)\n    at /app/node_modules/x/y.js:9:1\n    at new Promise (<anonymous>)"
  expect(framesOf(stack)).toEqual([
    { filename: "node_modules/x/y.js", function: "?", lineno: 9, colno: 1, in_app: false },
    { filename: ".next/server/chunks/1.js", function: "async Page", lineno: 3, colno: 40, in_app: true },
    { filename: "src/lib/medusa.ts", function: "order", lineno: 12, colno: 7, in_app: true },
  ])
  const text = envelopeOf({ event: "server_error", error: "Error", reason: "no order for …", page: "/basket", digest: undefined }, stack, "shop"), body = JSON.parse(text.split("\n")[2]!)
  expect(body).toMatchObject({ tags: { app: "shop", event: "server_error", page: "/basket" }, exception: { values: [{ type: "Error", value: "no order for …" }] } })
  expect(body.event_id).toMatch(/^[0-9a-f]{32}$/); expect(text).not.toContain("ama@")
})

test("sends nothing without an address, a limited number with one, and never throws", async () => {
  const sent = vi.fn(async () => { throw new Error("away") }); vi.stubGlobal("fetch", sent)
  collect({ event: "a" }, new Error("x"), "shop"); expect(sent).not.toHaveBeenCalled()
  process.env.ERRORS_DSN = "https://abc@errors.example/3"
  for (let i = 0; i < 50; i++) collect({ event: "a" }, "no error object", "shop")
  await new Promise((r) => setTimeout(r, 5)); expect(sent).toHaveBeenCalledTimes(20)
})

test("the back end has the same file", () => { expect(readFileSync("backend/src/platform/collect.ts", "utf8")).toBe(readFileSync("src/lib/collect.ts", "utf8")) })

test("one failure is no alarm, several in ten minutes are, and it ends by itself", () => {
  const minute = 60_000
  for (const at of [0, 1, 2, 3]) trouble("serverErrors", at * minute)
  expect(often("serverErrors", 3 * minute)).toBe(false)
  trouble("serverErrors", 4 * minute)
  expect(often("serverErrors", 5 * minute)).toBe(true); expect(often("serverErrors", 10 * minute)).toBe(false)
  for (const at of [100, 105, 110, 115, 120]) trouble("serverErrors", at * minute)
  expect(often("serverErrors", 120 * minute)).toBe(false)
})

test("the page says only that something is wrong", async () => {
  for (let i = 0; i < 20; i++) { signInFailed("denied"); signInFailed("cancelled") }
  expect(checkOf("signInFailures")).toBe("ok")
  for (let i = 0; i < 10; i++) signInFailed("unavailable")
  const answer = alerts({ signInFailures: checkOf("signInFailures"), jobs: "off" })
  expect(answer.headers.get("cache-control")).toBe("no-store"); expect(await answer.json()).toEqual({ status: "attention", checks: { signInFailures: "attention", jobs: "off" } })
  expect(await alerts({ jobs: "unknown" }).json()).toMatchObject({ status: "ok" })
})

test("leaves out of a log what somebody typed, and keeps what failed and where", () => {
  const row = "Failing row contains (7, Abena Invented, abena@example.test)."
  const pg = (code: string, message: string) => Object.assign(new Error(message), { severity: "ERROR", code, detail: row, where: `COPY people, line 1: "${row}"`, routine: "x" })
  const drizzle = (cause: Error) => Object.assign(new Error(`Failed query: insert into "people" ("name") values ($1)\nparams: Abena Invented,+233200000001`, { cause }), { query: 'insert into "people" ("name") values ($1)', params: ["Abena Invented", "+233200000001"] })
  const all = (e: unknown) => inspect(e, { depth: 9 }) + JSON.stringify(e)
  const rule = quiet(drizzle(pg("23514", 'new row for relation "people" violates check constraint "no_abena"')))
  expect(all(rule)).toContain("no_abena"); expect(all(rule)).toContain('insert into "people"'); expect(all(rule)).toContain("23514"); expect(all(rule)).toContain("collect.test.ts")
  // Somebody's text, with line breaks that look like a line of the program, and wrapped twice.
  const typed = "Abena\n    at Invented\n    at Kofi Invented (home:1:2)", wrong = pg("22P02", `invalid input syntax for type integer: "${typed}"`), wrapped = new Error(`It failed: ${wrong.message}`, { cause: drizzle(wrong) })
  for (const e of [rule, quiet(wrong), quiet(wrapped), quiet(drizzle(wrong))]) expect(all(e)).not.toMatch(/Invented|abena@|2332000/)
  // Everything else stays as it is.
  const plain = new Error("fetch failed", { cause: new Error("ECONNREFUSED") }); for (const x of [plain, "words", null, { a: 1 }]) expect(quiet(x)).toBe(x)
  expect((quiet(Object.assign(drizzle(wrong), { digest: "123" })) as { digest: string }).digest).toBe("123")
})
