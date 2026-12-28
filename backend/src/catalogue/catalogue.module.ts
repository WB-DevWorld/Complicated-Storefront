import { Module } from "@nestjs/common"
import { CatalogueController } from "./catalogue.controller.js"
import { Offers } from "./offers.service.js"
import { Places } from "./places.js"

/** What outside businesses sell: their products, offers, prices and counts. Never those of our own companies: the PIM and ERPNext own them. */
@Module({ controllers: [CatalogueController], providers: [Offers, Places], exports: [Offers] })
export class CatalogueModule {}
