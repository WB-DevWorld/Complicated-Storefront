import "reflect-metadata"
import { NestFactory } from "@nestjs/core"
import { AppModule } from "./app.module.js"

// Answers requests. The work that can wait is done by worker.ts, a process of its own.
const app = await NestFactory.create(AppModule, { rawBody: true, logger: ["error", "warn"] })
app.enableShutdownHooks()
await app.listen(Number(process.env.PORT ?? 3300), process.env.HOSTNAME ?? "0.0.0.0")
