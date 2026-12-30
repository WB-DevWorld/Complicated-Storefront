import { spawn } from "node:child_process"
import { readFileSync } from "node:fs"
import { expect, test } from "vitest"

// A server like ours: it holds quiet connections for a long time, and closes when it is told to stop.
const SERVER = `const s = require("http").createServer((q, a) => { process.stdout.write("asked "); setTimeout(() => a.end("answer"), 500) })
s.keepAliveTimeout = 95000; process.on("SIGTERM", () => s.close(() => process.exit(0))); s.listen(0, () => process.stdout.write("port:" + s.address().port + " "))`

test("a busy server that is told to stop gives its answer and ends at once", async () => {
  const p = spawn(process.execPath, ["--import", "./src/stopping.mjs", "-e", SERVER]); let said = ""; p.stdout.on("data", (d) => { said += d })
  const ended = new Promise<number | null>((done) => p.on("exit", done))
  try {
    await expect.poll(() => said, { timeout: 5000 }).toContain("port:")
    const answer = fetch(`http://127.0.0.1:${/port:(\d+)/.exec(said)![1]}`).then((r) => r.text())
    await expect.poll(() => said, { timeout: 5000 }).toContain("asked")
    const from = Date.now(); p.kill("SIGTERM")
    expect(await answer).toBe("answer"); expect(await ended).toBe(0); expect(Date.now() - from).toBeLessThan(4000)
  } finally { p.kill("SIGKILL") }
}, 15_000)

test("no image holds connections for long without it", () => {
  for (const file of ["Dockerfile", "dashboard/Dockerfile"]) {
    const text = readFileSync(file, "utf8")
    expect(text).toContain("KEEP_ALIVE_TIMEOUT=95000"); expect(text).toContain('CMD ["node", "--import", "./stopping.mjs", "server.js"]')
  }
})
