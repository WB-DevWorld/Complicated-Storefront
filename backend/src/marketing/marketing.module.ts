import { Module } from "@nestjs/common"
import { SpendingController } from "./spending.controller.js"
import { Spending } from "./spending.service.js"

/** Campaigns and what was spent on them. */
@Module({ controllers: [SpendingController], providers: [Spending], exports: [Spending] })
export class MarketingModule {}
