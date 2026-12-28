import { Module } from "@nestjs/common"
import { CatalogueModule } from "./catalogue/index.js"
import { DeliveryModule } from "./delivery/index.js"
import { EngineModule } from "./engine/index.js"
import { InsightModule } from "./insight/index.js"
import { LedgerModule } from "./ledger/index.js"
import { MarketingModule } from "./marketing/index.js"
import { MeasuringModule } from "./measuring/index.js"
import { MessagesModule } from "./messages/index.js"
import { OpeningModule } from "./opening/index.js"
import { PartsModule } from "./parts/index.js"
import { PartnersModule } from "./partners/index.js"
import { PlatformModule } from "./platform/index.js"
import { PlansModule } from "./plans/index.js"
import { ReceivingModule } from "./receiving/index.js"
import { RegistryModule } from "./registry/index.js"
import { SalesModule } from "./sales/index.js"
import { SearchModule } from "./search/index.js"
import { SellersModule } from "./sellers/index.js"
import { ServiceModule } from "./service/index.js"

/** One line for each business area. The rules between them: docs/architecture/BACK-END.md. */
@Module({ imports: [PlatformModule, RegistryModule, EngineModule, ReceivingModule, PlansModule, OpeningModule, LedgerModule, SalesModule, PartsModule, DeliveryModule, MeasuringModule, ServiceModule, MarketingModule, PartnersModule, InsightModule, MessagesModule, CatalogueModule, SearchModule, SellersModule] })
export class AppModule {}
