import { Module } from "@nestjs/common"
import { Look } from "./look.js"
import { Medusa } from "./medusa.js"
import { NoticesController } from "./notices.controller.js"
import { Sales } from "./sales.service.js"
import { Whole } from "./whole.js"

/** Facts about orders, read from Medusa. The only area that reads orders there. */
@Module({ controllers: [NoticesController], providers: [Medusa, Sales, Look, Whole], exports: [Sales, Whole] })
export class SalesModule {}
