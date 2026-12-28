import { Body, type CanActivate, Controller, type ExecutionContext, Header, HttpCode, Inject, Injectable, Post, UseGuards } from "@nestjs/common"
import { z } from "zod"
import { mayEnter, Shape } from "../platform/index.js"
import { Quotes } from "./quotes.js"

/** For Medusa's payment module alone, with a key of its own: whoever has it can ask for divisions and do nothing else. */
@Injectable()
export class FromMedusa implements CanActivate { canActivate(context: ExecutionContext) { return mayEnter(context, process.env.QUOTE_KEY) } }

const id = z.string().min(1).max(100), amount = z.number().min(0).max(1e12), some = { id, total: amount, tax: amount }
const ask = z.strictObject({ session: id, channel: id, shop: z.string().max(60).nullable(), currency: z.string().regex(/^[A-Z]{3}$/), /** Whole minor units. */ total: z.int().positive().max(1e12), test: z.boolean(),
  // As people write amounts, 12.5 for 12.50, with all of Medusa's decimals.
  lines: z.array(z.strictObject({ ...some, variant: id.nullable(), title: z.string().max(1000) })).min(1).max(500), deliveries: z.array(z.strictObject({ ...some, name: z.string().max(300), profile: id.nullable() })).max(100) })

@Controller("medusa/quotes")
@UseGuards(FromMedusa)
export class QuotesController {
  constructor(@Inject(Quotes) private readonly quotes: Quotes) {}
  @Post() @HttpCode(200) @Header("cache-control", "no-store")
  ask(@Body(new Shape(ask)) x: z.infer<typeof ask>) { return this.quotes.ask(x) }
}
