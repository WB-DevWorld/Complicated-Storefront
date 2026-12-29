import { Module } from "@nestjs/common"
import { RegistryModule } from "../registry/index.js"
import { JoiningController } from "./joining.controller.js"
import { Joining } from "./joining.service.js"
import { JoiningPrivacy } from "./privacy.js"

/** Businesses that ask, on a page anybody can open, to sell in a shop or to open a store of their own. */
@Module({ imports: [RegistryModule], controllers: [JoiningController], providers: [Joining, JoiningPrivacy], exports: [JoiningPrivacy] })
export class JoiningModule {}
