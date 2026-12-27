import { Global, Module } from "@nestjs/common"
import { Database } from "./database.js"
import { Events } from "./events.js"
import { HealthController } from "./health.controller.js"
import { Rounds } from "./rounds.js"

/** What every area may use. It knows no area and no business rule. */
@Global()
@Module({ controllers: [HealthController], providers: [Database, Events, Rounds], exports: [Database, Events, Rounds] })
export class PlatformModule {}
