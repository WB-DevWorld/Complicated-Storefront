import { Module } from "@nestjs/common"
import { Look } from "./look.js"
import { Medusa } from "./medusa.js"
import { NoticesController } from "./notices.controller.js"
import { Sales } from "./sales.service.js"
import { StaffOrdersController } from "./staff-orders.controller.js"
import { StaffOrders } from "./staff-orders.js"
import { Whole } from "./whole.js"

/** Facts about orders, read from Medusa. The only area that reads orders there. */
@Module({ controllers: [NoticesController, StaffOrdersController], providers: [Medusa, Sales, Look, StaffOrders, Whole], exports: [Sales, Whole] })
export class SalesModule {}
