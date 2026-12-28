import { Module } from "@nestjs/common"
import { Filling } from "./filling.js"
import { SearchController } from "./search.controller.js"
import { Finding } from "./finding.js"

/** Finding goods over all stores: search, one seller's goods, and the same thing in several stores side by side. */
@Module({ controllers: [SearchController], providers: [Filling, Finding] })
export class SearchModule {}
