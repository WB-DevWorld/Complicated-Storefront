import { Inject, Injectable } from "@nestjs/common"
import { type BusinessId, Database, type PlaceId, type StoreId, type Tx } from "../platform/index.js"

export type Where = { business: BusinessId; store: StoreId }
export type Mine = Where & { id: string }

/**
 * Whose work a question is about, before anybody works for that store. A person who sells is of no business here: they
 * only have a number at AccessLobby, and a link names nobody. So this file alone looks over all stores, and it gives
 * out nothing but where to look next.
 */
@Injectable()
export class Whose {
  constructor(@Inject(Database) private readonly db: Database) {}

  /** Where an application is. Whether the person who asks may see it is asked there. */
  async one(id: string): Promise<Where | null> { return (await this.db.as("sellers", (tx) => tx.query<Where>("select business, store from sellers.applications where id = $1", [id])))[0] ?? null }
  /** What this person has applied for, until it is approved. After that, what is in the places and of the businesses that the registry gives them. */
  async of(person: string, places: string[], sellers: string[]): Promise<Mine[]> {
    return this.db.as("sellers", (tx) => tx.query<Mine>("select id, business, store from sellers.applications where (place is null and person = $1) or place = any($2::text[]) or seller = any($3::text[]) order by created_at", [person, places, sellers]))
  }
  async link(print: string): Promise<Where | null> { return (await this.db.as("sellers", (tx) => tx.query<Where>("select business, store from sellers.invitations where print = $1", [print])))[0] ?? null }
  /** The businesses that this person had approved before, with these very facts, in any store, and their places. */
  async known(person: string, facts: { name: string; company: string | null; country: string; registration: string | null }): Promise<{ seller: BusinessId; place: PlaceId }[]> {
    return this.db.as("sellers", (tx) => tx.query<{ seller: BusinessId; place: PlaceId }>(`select a.seller, a.place from sellers.applications a where a.status = 'approved' and a.person = $1 and coalesce(a.company, a.name) = $2 and a.country = $3 and a.registration is not distinct from $4 order by a.approved_at`, [person, facts.company ?? facts.name, facts.country, facts.registration]))
  }
  /** Approved sellers who haven't agreed to terms whose day is past. */
  async late(): Promise<(Where & { id: string })[]> {
    return this.db.as("sellers", (tx) => tx.query<Where & { id: string }>(`select id, business, store from sellers.applications p where status = 'approved' and not closed and not lapsed
      and exists (select 1 from sellers.terms t where t.store = p.store and t.due_at < now() and t.version > coalesce((select max(v.version) from sellers.agreed g join sellers.terms v on v.id = g.terms where g.application = p.id), 0))`))
  }
  /** Disputes in which time has decided something. */
  async dueDisputes(): Promise<(Where & { id: string })[]> {
    return this.db.as("sellers", (tx) => tx.query<Where & { id: string }>("select id, business, store from sellers.disputes where (state = 'answering' and answer_by <= now()) or (state = 'decided' and due_at <= now()) order by opened_at limit 500"))
  }
  /** Disputes whose seller has a day or less left to answer, or half of the time where the store gives less than two days. Each once. */
  async almostLate(): Promise<(Where & { id: string })[]> {
    return this.db.as("sellers", (tx) => tx.query<Where & { id: string }>(`select d.id, d.business, d.store from sellers.disputes d left join sellers.stores s on s.store = d.store where d.state = 'answering' and d.answer_by > now()
      and d.answer_by <= now() + least(interval '1 day', make_interval(days => coalesce(s.answer_days, 3)) / 2) and not exists (select 1 from sellers.dispute_letters l where l.dispute = d.id and l.what = 'reminder') order by d.answer_by limit 500`))
  }
  /** Stores with an address for staff, or for the platform, that had no email since yesterday. */
  async toTell(): Promise<(Where & { side: "store" | "platform" })[]> {
    return this.db.as("sellers", (tx) => tx.query<Where & { side: "store" | "platform" }>(`select business, store, 'store' side from sellers.stores where store_inbox is not null and (store_told_at is null or store_told_at <= now() - interval '1 day')
      union all select business, store, 'platform' from sellers.stores where platform_inbox is not null and (platform_told_at is null or platform_told_at <= now() - interval '1 day')`))
  }
  /** Letters about disputes that weren't given to the mail service yet, or of which nobody knows whether they went out. */
  async openLetters(): Promise<(Where & { key: string; part: string })[]> {
    return this.db.as("sellers", (tx) => tx.query<Where & { key: string; part: string }>(`select l.key, l.business, l.store, d.part from sellers.dispute_letters l join sellers.disputes d on d.id = l.dispute
      where l.told_at is null and l.problem is null and (l.handed_at is null or l.made_at > now() - interval '60 days') order by l.handed_at is not null, l.made_at limit 500`))
  }
  history<T>(work: (tx: Tx) => Promise<T>) { return this.db.as("sellers", work) }
}
