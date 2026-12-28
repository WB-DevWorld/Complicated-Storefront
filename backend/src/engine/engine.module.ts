import { Module } from "@nestjs/common"
import { Engine } from "./engine.service.js"
import { MedusaAdmin } from "./medusa.js"

@Module({ providers: [Engine, MedusaAdmin], exports: [Engine] })
export class EngineModule {}
