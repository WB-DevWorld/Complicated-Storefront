import { Inject, Injectable, type OnModuleInit } from "@nestjs/common"
import { Database, historyOf, newId, refuse, Rounds, type Tx } from "../platform/index.js"
import { inPlace, one, type Row, seesTo, step } from "./disputes.service.js"
import { Letters } from "./letters.js"
import { Sellers, sideOf } from "./sellers.service.js"
import type { Seller, Staff } from "./shapes.js"

type Side = "customer" | "seller"
/** `most`: at the same time, for each side. `ever`: with those they took away again, because each stands in what was said. */
const MOST = 6, EVER = 20, LARGEST = 3_000_000, HOUR = 3600
/** How long after the end of a dispute its pictures stay, for whoever asks again about it. */
export const PICTURE_DAYS = 90
const GONE = "This picture isn't here any more.", history = historyOf("sellers")

/**
 * Pictures in a dispute. They can show a home, a face or an address label, so only those see them who decide or answer:
 * the customer who bought, the seller's people with the right `seller.disputes`, and staff who may judge. They are in this
 * database alone, so that they go with one step.
 */
@Injectable()
export class DisputePictures implements OnModuleInit {
  constructor(@Inject(Database) private readonly db: Database, @Inject(Sellers) private readonly sellers: Sellers, @Inject(Letters) private readonly letters: Letters, @Inject(Rounds) private readonly rounds: Rounds) {}
  onModuleInit() { this.rounds.every("sellers.pictures", () => HOUR, () => this.clear()) }

  /** Whoever asks here has bought what the dispute is about, or it looks like one that doesn't exist. */
  private async bought<T>(shop: string, email: string, id: string, work: (tx: Tx, d: Row) => Promise<T>) {
    const part = await this.sellers.at(shop, async (tx) => (await one(tx, id)).part)
    return this.sellers.bought(shop, email, part, async (tx) => work(tx, await one(tx, id, true)))
  }
  addByCustomer(shop: string, email: string, id: string, data: string) { return this.bought(shop, email, id, (tx, d) => this.add(tx, d, "customer", null, data)) }
  dropByCustomer(shop: string, email: string, id: string, picture: string) { return this.bought(shop, email, id, (tx, d) => this.drop(tx, d, "customer", null, picture)) }
  forCustomer(shop: string, email: string, id: string, picture: string) { return this.bought(shop, email, id, (tx) => bytesOf(tx, id, picture)) }

  addBySeller(person: Seller, application: string, id: string, data: string) { return this.sellers.own(person, application, "seller.disputes", async (tx, a) => this.add(tx, await inPlace(tx, a.place, id, true), "seller", person.name, data)) }
  dropBySeller(person: Seller, application: string, id: string, picture: string) { return this.sellers.own(person, application, "seller.disputes", async (tx, a) => this.drop(tx, await inPlace(tx, a.place, id, true), "seller", person.name, picture)) }
  forSeller(person: Seller, application: string, id: string, picture: string) { return this.sellers.own(person, application, undefined, async (tx, a, has) => { seesTo(has); await inPlace(tx, a.place, id); return bytesOf(tx, id, picture) }) }

  forStore(shop: string, id: string, picture: string) { return this.sellers.at(shop, (tx) => bytesOf(tx, id, picture)) }
  /** Something that nobody may keep, at any time. That it was there stays in what was said. */
  dropByStore(shop: string, person: Staff, id: string, picture: string) {
    return this.sellers.at(shop, async (tx) => {
      const d = await one(tx, id, true)
      await this.sellers.apart(tx, person, { place: d.place }); await gone(tx, id, picture, null)
      await step(tx, id, sideOf(person), person.name, "unpictured", null); await history.note(tx, shop, person, "sellers", `Deleted a picture in dispute ${d.number}`)
      return { done: true }
    })
  }

  private async add(tx: Tx, d: Row, side: Side, who: string | null, data: string) {
    if (d.state === "over") refuse("This dispute is over.", 409)
    const bytes = Buffer.from(data, "base64")
    // The dashboard makes WebP of whatever came. Anything else didn't come from there.
    if (bytes.length > LARGEST || bytes.toString("latin1", 0, 4) !== "RIFF" || bytes.toString("latin1", 8, 12) !== "WEBP") refuse("This isn't a picture we can keep.")
    const [n] = await tx.query<{ now: number; ever: number }>("select (select count(*)::int from sellers.dispute_pictures where dispute = $1 and side = $2) now, (select count(*)::int from sellers.dispute_steps where dispute = $1 and side = $2 and what = 'pictured') ever", [d.id, side])
    if (n!.now >= MOST || n!.ever >= EVER) refuse(`${MOST} pictures are the most.`, 429)
    const id = newId("pic"), said = await step(tx, d.id, side, who, "pictured", null)
    await tx.query("insert into sellers.dispute_pictures (id, dispute, side, bytes) values ($1, $2, $3, $4)", [id, d.id, side, bytes])
    // Pictures come right after words, whose letter has just gone. They need none of their own then.
    if (!(await tx.query("select 1 from sellers.dispute_letters where dispute = $1 and side <> $2 and made_at > now() - interval '1 hour'", [d.id, side])).length) await this.letters.tell(tx, d.id, side, "said", said)
    return { id }
  }
  /** Only their own, and only until somebody has decided with it. */
  private async drop(tx: Tx, d: Row, side: Side, who: string | null, picture: string) {
    if (d.state !== "answering" && d.state !== "judging") refuse("It was decided with this picture, so it can't be taken away now.", 409)
    await gone(tx, d.id, picture, side); await step(tx, d.id, side, who, "unpictured", null)
    return { done: true }
  }

  /** The database looks over all stores here, because only the clock asks. */
  async clear() { await this.db.as("sellers", (tx) => tx.query("delete from sellers.dispute_pictures p using sellers.disputes d where d.id = p.dispute and d.ended_at < now() - make_interval(days => $1)", [PICTURE_DAYS])) }
}

const bytesOf = async (tx: Tx, dispute: string, id: string) => { const [p] = await tx.query<{ bytes: Buffer }>("select bytes from sellers.dispute_pictures where id = $1 and dispute = $2", [id, dispute]); return p ? { data: p.bytes.toString("base64") } : refuse(GONE, 404) }
async function gone(tx: Tx, dispute: string, id: string, side: Side | null) { if (!(await tx.query("delete from sellers.dispute_pictures where id = $1 and dispute = $2 and ($3::text is null or side = $3) returning 1", [id, dispute, side])).length) refuse(GONE, 404) }
