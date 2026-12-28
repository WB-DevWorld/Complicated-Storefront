import { Module } from "@nestjs/common"
import { SalesModule } from "../sales/index.js"
import { EarningsController } from "./earnings.controller.js"
import { Earnings } from "./earnings.service.js"
import { PartnersController } from "./partners.controller.js"
import { Partners } from "./partners.service.js"
import { PartnersPrivacy } from "./privacy.js"

/** Who sends customers to a shop, by which code, and which orders came of it, what that earned them and who approved it. ERPNext pays. */
@Module({ imports: [SalesModule], controllers: [PartnersController, EarningsController], providers: [Partners, Earnings, PartnersPrivacy], exports: [PartnersPrivacy] })
export class PartnersModule {}
