import { Module } from "@nestjs/common"
import { RegistryModule } from "../registry/index.js"
import { CatalogueController } from "./catalogue.controller.js"
import { Offers } from "./offers.service.js"

/** What outside businesses sell: their products, offers, prices and counts. Never those of our own companies: the PIM and ERPNext own them. */
@Module({ imports: [RegistryModule], controllers: [CatalogueController], providers: [Offers], exports: [Offers] })
export class CatalogueModule {}
