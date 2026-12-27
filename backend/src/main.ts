import "reflect-metadata"
import { makeApp } from "./app.js"
import { Events, Rounds } from "./platform/index.js"
import { work } from "./work.js"

// Answers requests. The work that can wait is done by worker.ts, a process of its own, or here too with
// WORKER=inside: one process needs less memory, and is enough while there is little work.
const app = await makeApp()
let going = true, working: Promise<unknown> | undefined
for (const signal of ["SIGTERM", "SIGINT"] as const) process.once(signal, async () => {
  going = false
  await working
  await app.close()
})
await app.listen(Number(process.env.PORT ?? 3300), process.env.HOSTNAME ?? "0.0.0.0")
if (process.env.WORKER === "inside") working = work(app.get(Events), app.get(Rounds), () => going)
