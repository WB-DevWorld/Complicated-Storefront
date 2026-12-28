import { Module } from "@nestjs/common"
import { EngineModule } from "../engine/index.js"
import { MarketingModule } from "../marketing/index.js"
import { MeasuringModule } from "../measuring/index.js"
import { PartsModule } from "../parts/index.js"
import { RegistryModule } from "../registry/index.js"
import { SalesModule } from "../sales/index.js"
import { StockModule } from "../stock/index.js"
import { GoodsReports } from "./goods.service.js"
import { ReportsController } from "./reports.controller.js"
import { Reports } from "./reports.service.js"

/** Puts what the other areas know side by side. It keeps nothing itself, and no other area reads from it. */
@Module({ imports: [EngineModule, RegistryModule, PartsModule, SalesModule, MarketingModule, MeasuringModule, StockModule], controllers: [ReportsController], providers: [Reports, GoodsReports], exports: [Reports, GoodsReports] })
export class InsightModule {}
