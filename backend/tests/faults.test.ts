import { createServer } from "node:http"
import type { AddressInfo } from "node:net"
import { expect, it } from "vitest"
import { Database } from "../src/platform/index.js"
import { BACKEND_KEY, startBackend } from "./start.js"

it("tells the collected faults what failed and where, without what was sent, and nothing when the caller was wrong", async () => {
  const got: string[] = [], place = createServer((request, response) => { let body = ""; request.on("data", (x) => (body += x)).on("end", () => { got.push(`${request.url} ${body}`); response.end("{}") }) }).listen(0, "127.0.0.1")
  await new Promise((done) => place.once("listening", done))
  const on = await startBackend()
  process.env.ERRORS_DSN = `http://key@127.0.0.1:${(place.address() as AddressInfo).port}/7`
  try {
    const call = (body: object) => fetch(`${on.address}/measuring/report`, { method: "POST", headers: { authorization: `Bearer ${BACKEND_KEY}`, "content-type": "application/json" }, body: JSON.stringify(body) })
    expect((await call({ wrong: "ama@example.test" })).status).toBe(400)
    const db = on.app.get(Database), whole = db.pool.connect
    db.pool.connect = (() => Promise.reject(new Error('no row for "Ama" ama@example.test'))) as never
    db.pool.query = (() => Promise.reject(new Error('no row for "Ama" ama@example.test'))) as never
    expect((await call({ shop: "door", days: 7 })).status).toBe(500)
    db.pool.connect = whole
    for (let i = 0; i < 50 && !got.length; i++) await new Promise((r) => setTimeout(r, 20))
    expect(got).toHaveLength(1); expect(got[0]).toMatch(/^\/api\/7\/envelope\/ /)
    const body = JSON.parse(got[0]!.split("\n")[2]!)
    expect(body.tags).toMatchObject({ app: "backend", event: "server_error", page: "/measuring/report", method: "POST" })
    expect(body.exception.values[0]).toMatchObject({ type: "Error", value: 'no row for "…" …' }); expect(got[0]).not.toContain("ama@")
  } finally { delete process.env.ERRORS_DSN; await on.stop(); place.close() }
})
