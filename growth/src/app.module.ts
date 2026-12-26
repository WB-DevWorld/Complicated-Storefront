import { Module } from "@nestjs/common"
import { InsightModule } from "./insight/index.js"
import { MarketingModule } from "./marketing/index.js"
import { PlatformModule } from "./platform/index.js"
import { SalesModule } from "./sales/index.js"

/** One line for each business area. The rules between them: docs/architecture/GROWTH-SERVICE.md. */
@Module({ imports: [PlatformModule, SalesModule, MarketingModule, InsightModule] })
export class AppModule {}
