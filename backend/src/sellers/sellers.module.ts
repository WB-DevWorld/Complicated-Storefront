import { Module } from "@nestjs/common"
import { SellerController } from "./seller.controller.js"
import { Places } from "./places.js"
import { Sellers } from "./sellers.service.js"
import { StoreController } from "./store.controller.js"

/** Independent sellers inside one store: joining by invitation, the check, the terms, stopping, and what a new one may do. */
@Module({ controllers: [StoreController, SellerController], providers: [Places, Sellers], exports: [Sellers] })
export class SellersModule {}
