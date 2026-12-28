import { Global, Module } from "@nestjs/common"
import { Listed, RegistryController } from "./listed.js"
import { People } from "./people.js"
import { Registry } from "./registry.service.js"
import { RightsController } from "./rights.controller.js"
import { Rights } from "./rights.js"

/** Every area may use it. It uses only the platform. */
@Global()
@Module({ controllers: [RegistryController, RightsController], providers: [Registry, Listed, Rights, People], exports: [Registry, Rights] })
export class RegistryModule {}
