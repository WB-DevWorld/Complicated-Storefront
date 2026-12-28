import { Body, Controller, HttpCode, Inject, Post, UseGuards } from "@nestjs/common"
import { z } from "zod"
import { businessId, FromDashboard, placeId, Shape, storeId, Who } from "../platform/index.js"
import { People } from "./people.js"
import { Registry } from "./registry.service.js"
import { ALL_RIGHTS, Rights } from "./rights.js"

const at = z.union([z.strictObject({ place: placeId }), z.strictObject({ store: storeId }), z.strictObject({ business: businessId })])
const person = z.string().regex(/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/), rights = z.array(z.enum(ALL_RIGHTS)).max(ALL_RIGHTS.length), lastDay = z.iso.date().nullable().default(null)
const holds = z.union([z.strictObject({ owner: z.literal(true) }), z.strictObject({ rights, lastDay })])
const ours = z.strictObject({ business: businessId, ours: z.boolean() }), asked = z.strictObject({ keys: z.array(z.string().max(60)).max(500) })
/** From the person's own session, which the dashboard's server has read. */
const name = z.string().max(1000).nullable()
const mine = z.strictObject({ name }), where = z.strictObject({ at }), whom = z.strictObject({ at, person }), gives = z.strictObject({ at, person, holds }), staff = z.strictObject({ person, rights, lastDay })
const note = z.string().trim().max(80).transform((x) => x || null), token = z.string().max(200)
const invites = z.strictObject({ name, at, holds, note }), withdraws = z.strictObject({ at, id: z.int().min(1) }), looks = z.strictObject({ token }), accepts = z.strictObject({ name, token })
const lists = z.strictObject({ find: z.string().trim().max(100), page: z.int().min(1).max(10_000) })

/**
 * Who may do what, for the dashboard's pages about people. Its server names the person who asks; whether they may is
 * decided in Rights and nowhere here, so no method may take `by` from the body.
 */
@Controller("registry")
@UseGuards(FromDashboard)
export class RightsController {
  constructor(@Inject(Rights) private readonly rights: Rights, @Inject(People) private readonly people: People, @Inject(Registry) private readonly registry: Registry) {}
  /** Where this person has anything, with the names for a menu. */
  @Post("mine") @HttpCode(200)
  mine(@Who() who: Who, @Body(new Shape(mine)) x: z.output<typeof mine>) { return this.people.mine({ id: who.id, name: x.name }) }
  /** Every business. Only for the platform's own people. */
  @Post("businesses") @HttpCode(200)
  businesses(@Who() who: Who, @Body(new Shape(lists)) x: z.output<typeof lists>) { return this.people.businesses({ id: who.id, name: null }, x.find, x.page) }
  /** For somebody who works there, whatever they may do. Anybody else hears that there is no such page. */
  @Post("here") @HttpCode(200)
  here(@Who() who: Who, @Body(new Shape(where)) x: z.output<typeof where>) { return this.people.here({ id: who.id, name: null }, x.at) }
  @Post("people") @HttpCode(200)
  team(@Who() who: Who, @Body(new Shape(where)) x: z.output<typeof where>) { return this.people.team({ id: who.id, name: null }, x.at) }
  @Post("people/give") @HttpCode(200)
  give(@Who() who: Who, @Body(new Shape(gives)) x: z.output<typeof gives>) { return this.rights.give(x.person, x.at, x.holds, who.id) }
  @Post("people/take") @HttpCode(204)
  take(@Who() who: Who, @Body(new Shape(whom)) x: z.output<typeof whom>) { return this.rights.take(x.person, x.at, who.id) }
  @Post("people/invite") @HttpCode(200)
  invite(@Who() who: Who, @Body(new Shape(invites)) x: z.output<typeof invites>) { return this.people.invite({ id: who.id, name: x.name }, x.at, x.holds, x.note) }
  @Post("people/withdraw") @HttpCode(204)
  withdraw(@Who() who: Who, @Body(new Shape(withdraws)) x: z.output<typeof withdraws>) { return this.people.withdraw({ id: who.id, name: null }, x.at, x.id) }
  /** Whoever has a link may read what it offers, before they sign in: it names nobody who asks. */
  @Post("invitation/look") @HttpCode(200)
  look(@Body(new Shape(looks)) x: z.output<typeof looks>) { return this.people.look(x.token) }
  @Post("invitation/accept") @HttpCode(200)
  accept(@Who() who: Who, @Body(new Shape(accepts)) x: z.output<typeof accepts>) { return this.people.accept({ id: who.id, name: x.name }, x.token) }
  /** Only for the platform's owner. */
  @Post("ours") @HttpCode(204)
  setOurs(@Who() who: Who, @Body(new Shape(ours)) x: z.output<typeof ours>) { return this.people.setOurs({ id: who.id, name: null }, x.business, x.ours) }
  /** For the dashboard's server: which of these stores belong to a company of the platform's owner. */
  @Post("ours/among") @HttpCode(200)
  async among(@Body(new Shape(asked)) x: z.output<typeof asked>) { return { keys: await this.registry.oursAmong(x.keys) } }
  /** The platform's own staff. Without any rights the person is no longer one of them. */
  @Post("staff") @HttpCode(204)
  staff(@Who() who: Who, @Body(new Shape(staff)) x: z.output<typeof staff>) { return this.rights.staff(x.person, x.rights, who.id, x.lastDay) }
}
