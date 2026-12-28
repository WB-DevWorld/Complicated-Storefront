import { execFile } from "node:child_process"
import { createServer } from "node:http"
import type { AddressInfo } from "node:net"
import { expect, test } from "vitest"

test("the load test stops by itself as soon as too many requests fail", async () => {
  let asked = 0
  const keys = new Set<unknown>()
  // The first page is read to find addresses. Then every page fails.
  const server = createServer((req, res) => { keys.add(req.headers["x-edge-key"]); res.statusCode = asked++ ? 500 : 200; res.end("") })
  await new Promise<void>((r) => server.listen(0, r))
  // People start half a second apart instead of at random. Otherwise a second one sometimes asks while the first failure is still on its way.
  const inTurn = `data:text/javascript,${encodeURIComponent("let i = 0; Math.random = () => (i++ % 10) / 10")}`
  const { code, out } = await new Promise<{ code: unknown; out: string }>((done) =>
    execFile("node", ["--import", inTurn, "scripts/load.ts", `http://127.0.0.1:${(server.address() as AddressInfo).port}/shop/gh/en`, "10,25,50", "60"], { env: { ...process.env, EDGE_KEY: "test-only" } }, (e, out) => done({ code: e?.code, out })))
  server.close()
  expect(code).toBe(1); expect(out).toMatch(/Stopped: 1 of 1 requests failed/); expect(asked).toBeLessThan(4); expect(out).not.toContain("25 people\n")
  expect([...keys]).toEqual(["test-only"])
}, 15_000)
