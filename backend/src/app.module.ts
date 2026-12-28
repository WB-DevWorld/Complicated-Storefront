import { Module } from "@nestjs/common"
import { EngineModule } from "./engine/index.js"
import { InsightModule } from "./insight/index.js"
import { MarketingModule } from "./marketing/index.js"
import { MeasuringModule } from "./measuring/index.js"
import { MessagesModule } from "./messages/index.js"
import { OpeningModule } from "./opening/index.js"
import { PartnersModule } from "./partners/index.js"
import { PlatformModule } from "./platform/index.js"
import { PlansModule } from "./plans/index.js"
import { ReceivingModule } from "./receiving/index.js"
import { RegistryModule } from "./registry/index.js"
import { SalesModule } from "./sales/index.js"
import { ServiceModule } from "./service/index.js"

/** One line for each business area. The rules between them: docs/architecture/BACK-END.md. */
@Module({ imports: [PlatformModule, RegistryModule, EngineModule, ReceivingModule, PlansModule, OpeningModule, SalesModule, MeasuringModule, ServiceModule, MarketingModule, PartnersModule, InsightModule, MessagesModule] })
export class AppModule {}
