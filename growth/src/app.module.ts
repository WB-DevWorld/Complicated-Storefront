import { Module } from "@nestjs/common"
import { PlatformModule } from "./platform/index.js"
import { SalesModule } from "./sales/index.js"

/** One line for each business area. The rules between them: docs/architecture/GROWTH-SERVICE.md. */
@Module({ imports: [PlatformModule, SalesModule] })
export class AppModule {}
