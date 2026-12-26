import { Module } from "@nestjs/common"
import { Medusa } from "./medusa.js"
import { NoticesController } from "./notices.controller.js"
import { Sales } from "./sales.service.js"

/** Facts about orders, read from Medusa. The only area that talks to Medusa. */
@Module({ controllers: [NoticesController], providers: [Medusa, Sales], exports: [Sales] })
export class SalesModule {}
