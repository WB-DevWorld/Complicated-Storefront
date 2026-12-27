import { Module } from "@nestjs/common"
import { InsightModule } from "./insight/index.js"
import { MarketingModule } from "./marketing/index.js"
import { MeasuringModule } from "./measuring/index.js"
import { PlatformModule } from "./platform/index.js"
import { SalesModule } from "./sales/index.js"

/** One line for each business area. The rules between them: docs/architecture/BACK-END.md. */
@Module({ imports: [PlatformModule, SalesModule, MeasuringModule, MarketingModule, InsightModule] })
export class AppModule {}
