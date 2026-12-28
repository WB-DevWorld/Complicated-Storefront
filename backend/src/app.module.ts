import { Module } from "@nestjs/common"
import { CatalogueModule } from "./catalogue/index.js"
import { InsightModule } from "./insight/index.js"
import { MarketingModule } from "./marketing/index.js"
import { MeasuringModule } from "./measuring/index.js"
import { MessagesModule } from "./messages/index.js"
import { PartnersModule } from "./partners/index.js"
import { PlatformModule } from "./platform/index.js"
import { RegistryModule } from "./registry/index.js"
import { SalesModule } from "./sales/index.js"
import { SellersModule } from "./sellers/index.js"
import { ServiceModule } from "./service/index.js"

/** One line for each business area. The rules between them: docs/architecture/BACK-END.md. */
@Module({ imports: [PlatformModule, RegistryModule, SalesModule, MeasuringModule, ServiceModule, MarketingModule, PartnersModule, InsightModule, MessagesModule, CatalogueModule, SellersModule] })
export class AppModule {}
