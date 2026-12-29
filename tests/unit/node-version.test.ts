import { readdirSync, readFileSync } from "node:fs"
import { expect, test } from "vitest"

// GitHub's own computers bring whatever Node is new. A check on another version than the one we ship can pass where the shop would fail.
test("every check that builds or tests our code runs on the Node that we ship", () => {
  const shipped = new Set(["Dockerfile", "dashboard/Dockerfile"].flatMap((f) => [...readFileSync(f, "utf8").matchAll(/^FROM node:(\d+)/gm)].map((m) => m[1])))
  expect(shipped.size).toBe(1)
  let jobs = 0
  for (const file of readdirSync(".github/workflows")) for (const job of readFileSync(`.github/workflows/${file}`, "utf8").split(/^ {2}(?=[\w-]+:$)/m)) {
    const at = job.search(/corepack enable/)
    if (at < 0 || !/pnpm (build|test|typecheck|vitest|exec tsc)/.test(job)) continue
    jobs++; expect(/setup-node@v\d+\n\s+with: \{node-version: (\d+)/.exec(job.slice(0, at))?.[1], `${file}: ${job.slice(0, 20)}`).toBe([...shipped][0])
  }
  expect(jobs).toBeGreaterThanOrEqual(6)
})
