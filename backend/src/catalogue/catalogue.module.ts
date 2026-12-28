import { Module } from "@nestjs/common"
import { EngineModule } from "../engine/index.js"
import { PlansModule } from "../plans/index.js"
import { RegistryModule } from "../registry/index.js"
import { StockModule } from "../stock/index.js"
import { CatalogueController } from "./catalogue.controller.js"
import { Offers } from "./offers.service.js"

/** What outside businesses sell, in their own store or in another's: their products, offers, prices and counts. Never those of our own companies: the PIM and ERPNext own them. */
@Module({ imports: [RegistryModule, EngineModule, PlansModule, StockModule], controllers: [CatalogueController], providers: [Offers], exports: [Offers] })
export class CatalogueModule {}
