import { Module } from "@nestjs/common"
import { RegistryModule } from "../registry/index.js"
import { PlansController } from "./plans.controller.js"
import { Plans } from "./plans.service.js"

@Module({ imports: [RegistryModule], controllers: [PlansController], providers: [Plans], exports: [Plans] })
export class PlansModule {}
