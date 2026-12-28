import { Module } from "@nestjs/common"
import { RegistryModule } from "../registry/index.js"
import { Paystack } from "./paystack.js"
import { ReceivingController } from "./receiving.controller.js"
import { ReceivingAccounts } from "./receiving.service.js"

@Module({ imports: [RegistryModule], controllers: [ReceivingController], providers: [ReceivingAccounts, Paystack], exports: [ReceivingAccounts] })
export class ReceivingModule {}
