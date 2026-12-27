import { Module } from "@nestjs/common"
import { MarketingModule } from "../marketing/index.js"
import { SalesModule } from "../sales/index.js"
import { ReportsController } from "./reports.controller.js"
import { Reports } from "./reports.service.js"

/** Puts what the other areas know side by side. It keeps nothing itself, and no other area reads from it. */
@Module({ imports: [SalesModule, MarketingModule], controllers: [ReportsController], providers: [Reports], exports: [Reports] })
export class InsightModule {}
