import { Module } from "@nestjs/common"
import { Answers } from "./answers.js"
import { Requests } from "./requests.service.js"
import { ServiceController } from "./service.controller.js"
import { ToErpnext } from "./to-erpnext.js"
import { TradeController } from "./trade.controller.js"
import { TradeRequests } from "./trade.js"
import { Wants } from "./wants.service.js"

/** What customers ask a shop: questions, returns, prices for many pieces, and goods it doesn't have, with their way to ERPNext. And businesses' requests for a trade account. */
@Module({ controllers: [ServiceController, TradeController], providers: [Requests, Wants, ToErpnext, Answers, TradeRequests] })
export class ServiceModule {}
