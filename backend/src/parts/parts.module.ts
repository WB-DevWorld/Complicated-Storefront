import { Module } from "@nestjs/common"
import { EngineModule } from "../engine/index.js"
import { LedgerModule } from "../ledger/index.js"
import { PlansModule } from "../plans/index.js"
import { ReceivingModule } from "../receiving/index.js"
import { RegistryModule } from "../registry/index.js"
import { SalesModule } from "../sales/index.js"
import { Accounts } from "./accounts.js"
import { Customers } from "./customers.js"
import { PartsController } from "./parts.controller.js"
import { Parts } from "./parts.service.js"
import { PartsPrivacy } from "./privacy.js"
import { QuotesController } from "./quotes.controller.js"
import { Quotes } from "./quotes.js"
import { See } from "./see.js"
import { Whose } from "./whose.js"

/** What each seller has to do with an order: goods, delivery, returns, refunds, and how a payment is divided. Off without PARTS_SECONDS. */
@Module({ imports: [RegistryModule, EngineModule, LedgerModule, SalesModule, ReceivingModule, PlansModule], controllers: [PartsController, QuotesController], providers: [Parts, PartsPrivacy, Customers, Quotes, See, Whose, Accounts], exports: [Parts, PartsPrivacy] })
export class PartsModule {}
