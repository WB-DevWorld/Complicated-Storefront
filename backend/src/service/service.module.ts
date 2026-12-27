import { Module } from "@nestjs/common"
import { Answers } from "./answers.js"
import { Requests } from "./requests.service.js"
import { ServiceController } from "./service.controller.js"
import { ToErpnext } from "./to-erpnext.js"
import { Wants } from "./wants.service.js"

/** What customers ask a shop: questions, returns, prices for many pieces, and goods it doesn't have, with their way to ERPNext. */
@Module({ controllers: [ServiceController], providers: [Requests, Wants, ToErpnext, Answers] })
export class ServiceModule {}
