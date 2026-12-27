import { setTimeout as wait } from "node:timers/promises"
import type { Events, Rounds } from "./platform/index.js"

const PAUSE = 1000, TIDY = 6 * 3600_000

/** Does what is due until `going` says no: jobs one after the other, and beside them the regular rounds. What has begun is finished first. */
export const work = (events: Events, rounds: Rounds, going: () => boolean) => Promise.all([jobs(events, going), ...rounds.names().map((name) => regular(rounds, name, going))])

/** Each round in its own time: an answer to a customer doesn't wait for a slow ERPNext. */
async function regular(rounds: Rounds, name: string, going: () => boolean) {
  while (going()) {
    await rounds.due(name).catch((error: Error) => console.error(JSON.stringify({ event: "worker_failed", reason: error.message })))
    await wait(PAUSE)
  }
}
async function jobs(events: Events, going: () => boolean) {
  let tidied = 0
  while (going()) {
    try {
      if (Date.now() - tidied > TIDY) { await events.tidy(); tidied = Date.now() }
      if (await events.runOne()) continue
    } catch (error) { console.error(JSON.stringify({ event: "worker_failed", reason: (error as Error).message })) }
    await wait(PAUSE)
  }
}
