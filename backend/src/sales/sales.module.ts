import { Module } from "@nestjs/common"
import { Look } from "./look.js"
import { Medusa } from "./medusa.js"
import { NoticesController } from "./notices.controller.js"
import { Sales } from "./sales.service.js"
import { StaffOrdersController } from "./staff-orders.controller.js"
import { StaffOrders } from "./staff-orders.js"

/** Facts about orders, read from Medusa. The only area that talks to Medusa. */
@Module({ controllers: [NoticesController, StaffOrdersController], providers: [Medusa, Sales, Look, StaffOrders], exports: [Sales] })
export class SalesModule {}
