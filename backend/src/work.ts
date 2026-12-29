import { setTimeout as wait } from "node:timers/promises"
import { type Due, type Events, type Lane, LANES, mostForOne, placesOf, reasonOf, type Rounds } from "./platform/index.js"

const PAUSE = 1000, TIDY = 6 * 3600_000

/** Does what is due until `going` says no: jobs in their lanes, and beside them the regular rounds. What has begun is finished first. */
export const work = (events: Events, rounds: Rounds, going: () => boolean) => Promise.all([jobs(events, going), ...rounds.names().map((name) => regular(rounds, name, going))])

/** Each round in its own time: an answer to a customer doesn't wait for a slow ERPNext. */
async function regular(rounds: Rounds, name: string, going: () => boolean) {
  while (going()) {
    await rounds.due(name).catch(lost)
    await wait(PAUSE)
  }
}
/** Cleans up now and then, and keeps every lane going. */
async function jobs(events: Events, going: () => boolean) {
  const places = placesOf(), tidy = async () => {
    for (let tidied = 0; going(); await wait(PAUSE)) if (Date.now() - tidied > TIDY) { tidied = Date.now(); await events.tidy().catch(lost) }
  }
  await Promise.all([tidy(), ...LANES.map((lane) => inLane(events, lane, places[lane], going))])
}
/** Fills the lane's places, one job for each business in turn, and again whenever a place gets free. */
export async function inLane(events: Events, lane: Lane, places: number, going: () => boolean) {
  const busy = new Map<string, { turn: string; done: Promise<void> }>(), most = mostForOne(places)
  while (going()) {
    const count = new Map<string, number>()
    for (const { turn } of busy.values()) count.set(turn, (count.get(turn) ?? 0) + 1)
    let found: Due[] = []
    if (busy.size < places) try { found = await events.due(lane, places - busy.size, [...count].filter(([, n]) => n >= most).map(([turn]) => turn), [...busy.keys()]) } catch (error) { lost(error as Error) }
    for (const { id, turn } of found) busy.set(id, { turn, done: events.run(id).catch(lost).finally(() => busy.delete(id)) })
    if (found.length && busy.size < places) continue
    const pause = new AbortController()
    await Promise.race([wait(PAUSE, undefined, { signal: pause.signal }).catch(() => {}), ...[...busy.values()].map((b) => b.done)])
    pause.abort()
  }
  await Promise.all([...busy.values()].map((b) => b.done))
}
const lost = (error: Error) => console.error(JSON.stringify({ event: "worker_failed", reason: reasonOf(error) }))
