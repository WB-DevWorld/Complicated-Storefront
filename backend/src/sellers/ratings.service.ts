import { Inject, Injectable } from "@nestjs/common"
import { type Fact, Parts } from "../parts/index.js"
import { type BusinessId, Database, Events, historyOf, newId, type PlaceId, refuse, type StoreId, type Tx } from "../platform/index.js"
import { ratingChanged } from "./events.js"
import { Sellers, typed } from "./sellers.service.js"
import type { Seller, Staff } from "./shapes.js"

/** Why staff may refuse words. Few stars is not a reason, and there is no such choice. */
export const REASONS = ["off-topic", "insult", "private", "advert", "fake", "unlawful"] as const
type Shown = "waiting" | "shown" | "refused"
type Row = { id: string; part: string; place: PlaceId; stars: number; words: string | null; words_state: Shown | null; words_reason: string | null; reply: string | null; reply_state: Shown | null; reply_reason: string | null; at: Date }
export type Rating = { /** How many buyers. */ count: number; /** Their stars together: divide by `count`. */ stars: number }

const COLUMNS = "id, part, place, stars, words, words_state, words_reason, reply, reply_state, reply_reason, at"
const DAY = 86_400_000, DAYS = 90, WORDS = 1000, PAGE = 20, NONE = "There is no such rating here."
const history = historyOf("sellers")

/**
 * What real buyers say about a seller, once for each delivered part of an order. Their stars always count. Staff read
 * the words before anybody else does, and can refuse them only for the reasons above.
 */
@Injectable()
export class Ratings {
  constructor(@Inject(Database) private readonly db: Database, @Inject(Events) private readonly events: Events, @Inject(Parts) private readonly parts: Parts, @Inject(Sellers) private readonly sellers: Sellers) {}

  // ---- For the customer

  async ofPart(tx: Tx, part: Fact) { const [r] = await tx.query<Row>(`select ${COLUMNS} from sellers.ratings where part = $1`, [part.id]); return { mayRate: whyNot(part) === null, rating: r ? { stars: r.stars, words: r.words, state: r.words_state, reason: r.words_reason, reply: r.reply_state === "shown" ? r.reply : null } : null } }
  /** Again for the same part: the new one takes the old one's place. */
  rate(shop: string, email: string, id: string, x: { stars: number; words?: string | null | undefined }) {
    const words = typed(x.words, WORDS, "The text")
    return this.sellers.bought(shop, email, id, async (tx, part) => {
      const no = whyNot(part)
      if (no) refuse(no, 409)
      // Changed words are read again, and an answer to the old ones would make no sense.
      await tx.query(`insert into sellers.ratings (id, part, place, seller, stars, words, words_state) values ($1, $2, $3, $4, $5, $6, case when $6::text is not null then 'waiting' end)
        on conflict (part) do update set stars = excluded.stars, changed_at = now(), words = excluded.words,
          words_state = case when excluded.words is not distinct from ratings.words then ratings.words_state else excluded.words_state end, words_reason = case when excluded.words is not distinct from ratings.words then ratings.words_reason end,
          reply = case when excluded.words is not distinct from ratings.words then ratings.reply end, reply_state = case when excluded.words is not distinct from ratings.words then ratings.reply_state end, reply_reason = case when excluded.words is not distinct from ratings.words then ratings.reply_reason end`,
        [newId("rat"), id, part.place, part.business, x.stars, words])
      await this.events.say(tx, ratingChanged, { place: part.place })
      return { done: true }
    })
  }
  /** Theirs to take back, at any time. */
  unrate(shop: string, email: string, id: string) {
    return this.sellers.bought(shop, email, id, async (tx, part) => {
      if ((await tx.query("delete from sellers.ratings where part = $1 returning id", [id])).length) await this.events.say(tx, ratingChanged, { place: part.place })
      return { done: true }
    })
  }

  // ---- For everybody who looks at the store

  /** What a page of the shop shows beside a seller: the figures of all, and the words that staff let through. */
  shown(shop: string, place: PlaceId, page: number) {
    return this.sellers.at(shop, async (tx) => ({ ...(await sums(tx, [place]))[place] ?? { count: 0, stars: 0 },
      words: await tx.query("select stars, words, case when reply_state = 'shown' then reply end reply, at from sellers.ratings where place = $1 and words_state = 'shown' order by at desc, id limit $2 offset $3", [place, PAGE, (page - 1) * PAGE]) }))
  }
  /** For other areas, such as search. A place that nobody has rated isn't in the answer. */
  of(whom: { business: BusinessId; store: StoreId }, places: PlaceId[]): Promise<Record<string, Rating>> { return this.db.within(whom, "sellers", (tx) => sums(tx, places)) }

  // ---- For the people who sell

  listOf(person: Seller, application: string) {
    return this.sellers.own(person, application, "seller.see", async (tx, a) => a.place ? { ...(await sums(tx, [a.place]))[a.place] ?? { count: 0, stars: 0 },
      // Words that staff haven't read may hold anything, so the seller doesn't read them either.
      ratings: await tx.query("select id, stars, case when words_state = 'shown' then words end words, case when words_state = 'shown' then reply end reply, reply_state, reply_reason, at from sellers.ratings where place = $1 order by at desc, id limit 200", [a.place]) } : { count: 0, stars: 0, ratings: [] })
  }
  reply(person: Seller, application: string, id: string, given: string | null) {
    const words = typed(given, WORDS, "The answer")
    return this.sellers.own(person, application, "seller.disputes", async (tx, a) => {
      const r = await one(tx, id)
      if (r.place !== a.place) refuse(NONE, 404)
      if (r.words_state !== "shown") refuse("There are no words to answer here.", 409)
      if (r.reply !== words) await tx.query("update sellers.ratings set reply = $2, reply_state = case when $2::text is not null then 'waiting' end, reply_reason = null where id = $1", [id, words])
      return { done: true }
    })
  }

  // ---- For a store's staff

  /** What waits to be read comes first. */
  forStore(shop: string) {
    return this.sellers.at(shop, async (tx) => ({ ratings: await tx.query(`select ${COLUMNS}, (select a.name from sellers.applications a where a.place = r.place order by a.closed, a.approved_at desc limit 1) seller_name from sellers.ratings r
      order by (words_state = 'waiting' or reply_state = 'waiting') is true desc, at desc, id limit 200`) }))
  }
  read(shop: string, person: Staff, id: string, x: { what: "words" | "reply"; text: string; reason?: (typeof REASONS)[number] | null | undefined }) {
    return this.sellers.at(shop, async (tx) => {
      const r = await one(tx, id)
      // The very text that staff read, and not one that was put there meanwhile.
      if (r[x.what] === null || r[x.what] !== x.text) refuse("This was changed meanwhile. Load the page again.", 409)
      await this.sellers.apart(tx, person, { place: r.place })
      await tx.query(`update sellers.ratings set ${x.what}_state = $2, ${x.what}_reason = $3 where id = $1`, [id, x.reason ? "refused" : "shown", x.reason ?? null])
      await history.note(tx, shop, person, "sellers", `${x.reason ? "Refused" : "Let through"} ${x.what === "words" ? "a buyer's words about a seller" : "a seller's answer to a buyer"}`)
      return { done: true }
    })
  }
}

const one = async (tx: Tx, id: string): Promise<Row> => (await tx.query<Row>(`select ${COLUMNS} from sellers.ratings where id = $1 for update`, [id]))[0] ?? refuse(NONE, 404)
const sums = async (tx: Tx, places: PlaceId[]) => Object.fromEntries((await tx.query<Rating & { place: PlaceId }>("select place, count(*)::int count, sum(stars)::int stars from sellers.ratings where place = any($1) group by place", [places])).map(({ place, ...r }) => [place, r]))
function whyNot(p: Fact): string | null {
  if (p.business === p.host) return "The store sells this itself."
  if (!p.deliveredAt) return "You can rate this seller once everything has arrived."
  if (p.refunded >= p.goods + p.delivery) return "All of this was paid back."
  return Date.parse(p.deliveredAt) + DAYS * DAY < Date.now() ? "The days to rate this are over." : null
}
