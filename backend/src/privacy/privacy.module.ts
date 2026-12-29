import { Module } from "@nestjs/common"
import { JoiningModule } from "../joining/index.js"
import { MessagesModule } from "../messages/index.js"
import { OpeningModule } from "../opening/index.js"
import { PartnersModule } from "../partners/index.js"
import { PartsModule } from "../parts/index.js"
import { SalesModule } from "../sales/index.js"
import { SellersModule } from "../sellers/index.js"
import { ServiceModule } from "../service/index.js"
import { PrivacyController } from "./privacy.controller.js"
import { Privacy } from "./privacy.service.js"

/** Finds, copies and erases one person's data over all areas. It keeps nothing itself, and no other area uses it. */
@Module({ imports: [ServiceModule, MessagesModule, PartnersModule, PartsModule, SellersModule, SalesModule, OpeningModule, JoiningModule], controllers: [PrivacyController], providers: [Privacy] })
export class PrivacyModule {}
