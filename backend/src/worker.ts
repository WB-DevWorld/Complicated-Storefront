import "reflect-metadata"
import { setTimeout as wait } from "node:timers/promises"
import { NestFactory } from "@nestjs/core"
import { AppModule } from "./app.module.js"
import { Events } from "./platform/index.js"

const PAUSE = 1000, TIDY = 6 * 3600_000
const app = await NestFactory.createApplicationContext(AppModule, { logger: ["error", "warn"] }), events = app.get(Events)
let going = true, tidied = 0
for (const signal of ["SIGTERM", "SIGINT"] as const) process.once(signal, () => { going = false })

// A job that has begun is finished before the process ends.
while (going) {
  try {
    if (Date.now() - tidied > TIDY) { await events.tidy(); tidied = Date.now() }
    if (await events.runOne()) continue
  } catch (error) { console.error(JSON.stringify({ event: "worker_failed", reason: (error as Error).message })) }
  await wait(PAUSE)
}
await app.close()
