import { Body, Controller, Header, HttpCode, Inject, Post, UseGuards } from "@nestjs/common"
import { z } from "zod"
import { businessId, FromDashboard, idShape, Shape, storeId } from "../platform/index.js"
import { Openings } from "./opening.service.js"

// It becomes a part of an address, so it follows the rules for those.
const by = z.string().min(1).max(200), business = businessId, store = storeId, key = z.string().regex(/^[a-z0-9]([a-z0-9]|-(?!-)){0,38}[a-z0-9]$/)
const shapes = {
  free: z.strictObject({ key }), one: z.strictObject({ business, store }), change: z.strictObject({ business, store, by }), stuck: z.strictObject({}),
  // Without a line at its end: a path is put behind it.
  open: z.strictObject({ business, store, by, address: z.url({ protocol: /^https$/ }).max(300).regex(/[^/?#]$/).regex(/^[^?#]*$/) }), find: z.strictObject({ business, key }),
  business: z.strictObject({ brand: z.string().regex(/^[1-9]\d{0,9}$/), name: z.string().trim().min(1).max(200), legalName: z.string().trim().max(200).nullable(), country: z.string().regex(/^[A-Z]{2}$/), status: z.enum(["active", "suspended", "closed"]), by }),
  begin: z.strictObject({ business, by, key, name: z.string().trim().min(1).max(80), kind: z.enum(["single", "marketplace"]), plan: idShape<string>("pln"), country: z.string().regex(/^[A-Z]{2}$/).optional(), city: z.string().trim().max(120).optional() }),
}
type Of<K extends keyof typeof shapes> = z.output<(typeof shapes)[K]>

/** For the dashboard, which has checked that the person may. */
@Controller("opening")
@UseGuards(FromDashboard)
export class OpeningController {
  constructor(@Inject(Openings) private readonly openings: Openings) {}

  @Post("free") @HttpCode(200)
  free(@Body(new Shape(shapes.free)) x: Of<"free">) { return this.openings.free(x.key) }
  @Post("business") @HttpCode(200) @Header("cache-control", "no-store")
  business(@Body(new Shape(shapes.business)) x: Of<"business">) { return this.openings.business(x) }
  @Post("find") @HttpCode(200) @Header("cache-control", "no-store")
  find(@Body(new Shape(shapes.find)) x: Of<"find">) { return this.openings.find(x.business, x.key) }
  @Post("begin") @HttpCode(200) @Header("cache-control", "no-store")
  begin(@Body(new Shape(shapes.begin)) { business, ...x }: Of<"begin">) { return this.openings.begin(business, x) }
  @Post("state") @HttpCode(200) @Header("cache-control", "no-store")
  state(@Body(new Shape(shapes.one)) x: Of<"one">) { return this.openings.state(x.business, x.store) }
  @Post("connection") @HttpCode(200) @Header("cache-control", "no-store")
  async connection(@Body(new Shape(shapes.one)) x: Of<"one">) { return { connection: await this.openings.connection(x.business, x.store) } }
  @Post("again") @HttpCode(200)
  again(@Body(new Shape(shapes.one)) x: Of<"one">) { return this.openings.again(x.business, x.store) }
  @Post("open") @HttpCode(200)
  open(@Body(new Shape(shapes.open)) { business, store, ...x }: Of<"open">) { return this.openings.open(business, store, x) }
  @Post("pause") @HttpCode(200)
  pause(@Body(new Shape(shapes.change)) x: Of<"change">) { return this.openings.pause(x.business, x.store, x.by) }
  // The platform's own people only.
  @Post("waiting") @HttpCode(200) @Header("cache-control", "no-store")
  waiting(@Body(new Shape(shapes.stuck)) _: Of<"stuck">) { return this.openings.waiting() }
  @Post("stuck") @HttpCode(200) @Header("cache-control", "no-store")
  stuck(@Body(new Shape(shapes.stuck)) _: Of<"stuck">) { return this.openings.stuck() }
}
