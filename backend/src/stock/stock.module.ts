import { Module } from "@nestjs/common"
import { RegistryModule } from "../registry/index.js"
import { Shelves } from "./medusa.js"
import { Stock } from "./stock.service.js"

/** What each sales channel has in stock, as Medusa said at the last look. */
@Module({ imports: [RegistryModule], providers: [Shelves, Stock], exports: [Stock] })
export class StockModule {}
