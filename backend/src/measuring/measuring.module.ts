import { Module } from "@nestjs/common"
import { MeasuringController } from "./measuring.controller.js"
import { Totals } from "./totals.service.js"

/** Day totals: visits, steps to an order, searches without a result, pieces sold, texts read. */
@Module({ controllers: [MeasuringController], providers: [Totals], exports: [Totals] })
export class MeasuringModule {}
