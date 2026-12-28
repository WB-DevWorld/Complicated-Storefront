import { Body, Controller, HttpCode, Inject, Post, UseGuards } from "@nestjs/common"
import { z } from "zod"
import { businessId, FromDashboard, placeId, Shape, storeId, Who } from "../platform/index.js"
import { ALL_RIGHTS, Rights } from "./rights.js"

const at = z.union([z.strictObject({ place: placeId }), z.strictObject({ store: storeId }), z.strictObject({ business: businessId })])
const person = z.string().regex(/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/), rights = z.array(z.enum(ALL_RIGHTS)).max(ALL_RIGHTS.length), lastDay = z.iso.date().nullable().default(null)
const nothing = z.strictObject({}), where = z.strictObject({ at }), whom = z.strictObject({ at, person }), staff = z.strictObject({ person, rights, lastDay })
const gives = z.strictObject({ at, person, holds: z.union([z.strictObject({ owner: z.literal(true) }), z.strictObject({ rights, lastDay })]) })

/**
 * Who may do what, for the dashboard's pages about people. Its server names the person who asks; whether they may is
 * decided in Rights and nowhere here, so no method may take `by` from the body.
 */
@Controller("registry")
@UseGuards(FromDashboard)
export class RightsController {
  constructor(@Inject(Rights) private readonly rights: Rights) {}
  /** Where this person has anything, with the names for a menu. */
  @Post("mine") @HttpCode(200)
  async mine(@Who() who: Who, @Body(new Shape(nothing)) _: object) { return { platform: await this.rights.isPlatform(who.id), held: await this.rights.mine(who.id) } }
  @Post("people") @HttpCode(200)
  people(@Who() who: Who, @Body(new Shape(where)) x: z.output<typeof where>) { return this.rights.peopleFor(who.id, x.at) }
  @Post("people/give") @HttpCode(200)
  give(@Who() who: Who, @Body(new Shape(gives)) x: z.output<typeof gives>) { return this.rights.give(x.person, x.at, x.holds, who.id) }
  @Post("people/take") @HttpCode(204)
  take(@Who() who: Who, @Body(new Shape(whom)) x: z.output<typeof whom>) { return this.rights.take(x.person, x.at, who.id) }
  /** The platform's own staff. Without any rights the person is no longer one of them. */
  @Post("staff") @HttpCode(204)
  staff(@Who() who: Who, @Body(new Shape(staff)) x: z.output<typeof staff>) { return this.rights.staff(x.person, x.rights, who.id, x.lastDay) }
}
