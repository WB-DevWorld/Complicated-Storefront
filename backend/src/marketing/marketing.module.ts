import { Module } from "@nestjs/common"
import { Spending } from "./spending.service.js"

/** Campaigns and what was spent on them. */
@Module({ providers: [Spending], exports: [Spending] })
export class MarketingModule {}
