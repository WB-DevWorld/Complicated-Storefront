import "reflect-metadata"
import { NestFactory } from "@nestjs/core"
import { AppModule } from "./app.module.js"
import { Openings } from "./opening/index.js"

// After CORE_SIGN_KEY is set or changed: every store is written to Medusa again, signed with it. The worker does the writing.
const app = await NestFactory.createApplicationContext(AppModule, { logger: ["error", "warn"] })
console.log(`${await app.get(Openings, { strict: false }).tellAll()} stores wait to be written again`)
await app.close()
