import { Module } from "@nestjs/common"
import { SellerController } from "./seller.controller.js"
import { RegistryModule } from "../registry/index.js"
import { Sellers } from "./sellers.service.js"
import { StoreController } from "./store.controller.js"
import { Whose } from "./whose.js"

/** Independent sellers inside one store: joining by invitation, the check, the terms, stopping, and what a new one may do. */
@Module({ imports: [RegistryModule], controllers: [StoreController, SellerController], providers: [Whose, Sellers], exports: [Sellers] })
export class SellersModule {}
