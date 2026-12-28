import { Module } from "@nestjs/common"
import { EngineModule } from "../engine/index.js"
import { PlansModule } from "../plans/index.js"
import { ReceivingModule } from "../receiving/index.js"
import { RegistryModule } from "../registry/index.js"
import { OpeningController } from "./opening.controller.js"
import { Openings } from "./opening.service.js"
import { OpeningPrivacy } from "./privacy.js"

@Module({ imports: [RegistryModule, EngineModule, ReceivingModule, PlansModule], controllers: [OpeningController], providers: [Openings, OpeningPrivacy], exports: [Openings, OpeningPrivacy] })
export class OpeningModule {}
