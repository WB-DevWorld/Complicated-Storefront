import "reflect-metadata"
import { makeApp } from "./app.js"

// Answers requests. The work that can wait is done by worker.ts, a process of its own.
const app = await makeApp()
app.enableShutdownHooks()
await app.listen(Number(process.env.PORT ?? 3300), process.env.HOSTNAME ?? "0.0.0.0")
