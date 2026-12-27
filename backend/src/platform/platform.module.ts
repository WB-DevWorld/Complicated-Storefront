import { Global, Module } from "@nestjs/common"
import { Database } from "./database.js"
import { Events } from "./events.js"
import { HealthController } from "./health.controller.js"

/** What every area may use. It knows no area and no business rule. */
@Global()
@Module({ controllers: [HealthController], providers: [Database, Events], exports: [Database, Events] })
export class PlatformModule {}
