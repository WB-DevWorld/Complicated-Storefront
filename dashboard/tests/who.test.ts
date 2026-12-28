// The back end is asked in a person's name, and the key stays the dashboard's own.
import { createServer, type IncomingHttpHeaders } from "node:http"
import type { AddressInfo } from "node:net"
import { afterAll, beforeAll, expect, it } from "vitest"
import { askBackend } from "../src/backend"

let seen: IncomingHttpHeaders = {}
const back = createServer((q, a) => { seen = q.headers; a.end("{}") })
beforeAll(async () => { await new Promise<void>((done) => back.listen(0, "127.0.0.1", done)); Object.assign(process.env, { BACKEND_URL: `http://127.0.0.1:${(back.address() as AddressInfo).port}`, BACKEND_KEY: "test-only-back-end-test-only-back-end" }) })
afterAll(() => { back.close(); delete process.env.BACKEND_URL; delete process.env.BACKEND_KEY })

it("names who asks beside the key, and nobody when nobody does", async () => {
  await askBackend("registry/mine", {}, undefined, { id: "0b7f9a52-6d1c-4a57-9a52-3f0f4f7f1c11", provenAt: new Date("2026-12-28T09:00:00Z"), second: "unknown" })
  expect(seen).toMatchObject({ authorization: `Bearer ${process.env.BACKEND_KEY}`, "x-person": "0b7f9a52-6d1c-4a57-9a52-3f0f4f7f1c11", "x-person-proven-at": "2026-12-28T09:00:00.000Z", "x-person-second": "unknown" })
  await askBackend("measuring/all", {})
  expect(Object.keys(seen).filter((h) => h.startsWith("x-person"))).toEqual([])
})
