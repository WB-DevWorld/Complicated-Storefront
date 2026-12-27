import { setTimeout as wait } from "node:timers/promises"
import type { Events } from "./platform/index.js"

const PAUSE = 1000, TIDY = 6 * 3600_000

/** Does the jobs that are due, one after the other, until `going` says no. A job that has begun is finished first. */
export async function work(events: Events, going: () => boolean) {
  let tidied = 0
  while (going()) {
    try {
      if (Date.now() - tidied > TIDY) { await events.tidy(); tidied = Date.now() }
      if (await events.runOne()) continue
    } catch (error) { console.error(JSON.stringify({ event: "worker_failed", reason: (error as Error).message })) }
    await wait(PAUSE)
  }
}
