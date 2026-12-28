import { Module } from "@nestjs/common"
import { LedgerModule } from "../ledger/index.js"
import { PartsModule } from "../parts/index.js"
import { CustomerController } from "./customer.controller.js"
import { Disputes } from "./disputes.service.js"
import { DisputePictures } from "./pictures.service.js"
import { Letters } from "./letters.js"
import { Notices } from "./notices.js"
import { SellersPrivacy } from "./privacy.js"
import { Ratings } from "./ratings.service.js"
import { SellerController } from "./seller.controller.js"
import { RegistryModule } from "../registry/index.js"
import { Sellers } from "./sellers.service.js"
import { StoreController } from "./store.controller.js"
import { Waiting } from "./waiting.js"
import { Whose } from "./whose.js"

/** Independent sellers inside one store: joining by invitation, the check, the terms, stopping, what a new one may do, disputes with customers, emails to sellers, and ratings by buyers. */
@Module({ imports: [RegistryModule, PartsModule, LedgerModule], controllers: [StoreController, SellerController, CustomerController], providers: [Whose, Sellers, Letters, Disputes, DisputePictures, Notices, Ratings, SellersPrivacy, Waiting], exports: [Sellers, Ratings, SellersPrivacy] })
export class SellersModule {}
