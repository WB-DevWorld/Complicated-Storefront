import { Module } from "@nestjs/common"
import { RegistryModule } from "../registry/index.js"
import { Compare } from "./compare.js"
import { LedgerController } from "./ledger.controller.js"
import { Ledger } from "./ledger.service.js"
import { Payouts } from "./payouts.service.js"

/** What each seller, store and the platform earned, got and owe. Real money stays off until LEDGER_LIVE says so. */
@Module({ imports: [RegistryModule], controllers: [LedgerController], providers: [Ledger, Payouts, Compare], exports: [Ledger, Payouts] })
export class LedgerModule {}
