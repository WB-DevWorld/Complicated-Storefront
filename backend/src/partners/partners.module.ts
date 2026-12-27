import { Module } from "@nestjs/common"
import { SalesModule } from "../sales/index.js"
import { PartnersController } from "./partners.controller.js"
import { Partners } from "./partners.service.js"

/** Who sends customers to a shop, by which code, and which orders came of it. No reward is worked out here. */
@Module({ imports: [SalesModule], controllers: [PartnersController], providers: [Partners] })
export class PartnersModule {}
