import { Module } from "@nestjs/common"
import { RegistryModule } from "../registry/index.js"
import { Filling } from "./filling.js"
import { SearchController } from "./search.controller.js"
import { Finding } from "./finding.js"
import { Sellers } from "./sellers.js"

/** Finding goods over all stores: search, the same thing in several stores side by side, and who sells in a store with several sellers. */
@Module({ imports: [RegistryModule], controllers: [SearchController], providers: [Filling, Finding, Sellers] })
export class SearchModule {}
