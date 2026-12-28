import { Module } from "@nestjs/common"
import { EngineModule } from "../engine/index.js"
import { RegistryModule } from "../registry/index.js"
import { StockModule } from "../stock/index.js"
import { CatalogueController } from "./catalogue.controller.js"
import { Offers } from "./offers.service.js"

/** What outside businesses sell: their products, offers, prices and counts. Never those of our own companies: the PIM and ERPNext own them. */
@Module({ imports: [RegistryModule, EngineModule, StockModule], controllers: [CatalogueController], providers: [Offers], exports: [Offers] })
export class CatalogueModule {}
