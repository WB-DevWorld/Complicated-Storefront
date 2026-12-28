import { Module } from "@nestjs/common"
import { EngineModule } from "../engine/index.js"
import { PartsModule } from "../parts/index.js"
import { RegistryModule } from "../registry/index.js"
import { SalesModule } from "../sales/index.js"
import { DeliveryController } from "./delivery.controller.js"
import { Hq } from "./hq.js"
import { Options } from "./options.service.js"
import { Trips } from "./trips.service.js"

/** How goods reach the customer: what each seller offers, and what the Delivery Engine carries. Booking is off without DELIVERY_SECONDS. */
@Module({ imports: [RegistryModule, EngineModule, PartsModule, SalesModule], controllers: [DeliveryController], providers: [Options, Trips, Hq], exports: [Options, Trips] })
export class DeliveryModule {}
