import { Module } from "@nestjs/common"
import { PartsModule } from "../parts/index.js"
import { CustomerController } from "./customer.controller.js"
import { Disputes } from "./disputes.service.js"
import { Letters } from "./letters.js"
import { SellersPrivacy } from "./privacy.js"
import { Ratings } from "./ratings.service.js"
import { SellerController } from "./seller.controller.js"
import { RegistryModule } from "../registry/index.js"
import { Sellers } from "./sellers.service.js"
import { StoreController } from "./store.controller.js"
import { Whose } from "./whose.js"

/** Independent sellers inside one store: joining by invitation, the check, the terms, stopping, what a new one may do, disputes with customers, and ratings by buyers. */
@Module({ imports: [RegistryModule, PartsModule], controllers: [StoreController, SellerController, CustomerController], providers: [Whose, Sellers, Letters, Disputes, Ratings, SellersPrivacy], exports: [Sellers, Ratings, SellersPrivacy] })
export class SellersModule {}
