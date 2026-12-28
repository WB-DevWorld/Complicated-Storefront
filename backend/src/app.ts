import { HttpAdapterHost, NestFactory } from "@nestjs/core"
import type { NestExpressApplication } from "@nestjs/platform-express"
import { AppModule } from "./app.module.js"
import { Faults } from "./platform/index.js"

/** The whole back end, ready to listen. The tests start the same one. */
export async function makeApp(logger: ("error" | "warn")[] | false = ["error", "warn"]) {
  const app = await NestFactory.create<NestExpressApplication>(AppModule, { rawBody: true, logger })
  // A shop that couldn't send for a while sends much at once. The usual limit is 100 kB.
  app.useBodyParser("json", { limit: "10mb" })
  app.useGlobalFilters(new Faults(app.get(HttpAdapterHost).httpAdapter))
  return app
}
