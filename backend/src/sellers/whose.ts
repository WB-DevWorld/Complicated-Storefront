import { Inject, Injectable } from "@nestjs/common"
import { type BusinessId, Database, type StoreId, type Tx } from "../platform/index.js"

export type Where = { business: BusinessId; store: StoreId }
export type Mine = Where & { id: string; role: "owner" | "helper" }

/**
 * Whose work a question is about, before anybody works for that store. A person who sells is of no business here: they
 * only have a number at AccessLobby, and a link names nobody. So this file alone looks over all stores, and it gives
 * out nothing but where to look next.
 */
@Injectable()
export class Whose {
  constructor(@Inject(Database) private readonly db: Database) {}

  /** The applications in which this person works, with their role. */
  async of(person: string, id?: string): Promise<Mine[]> {
    return this.db.as("sellers", (tx) => tx.query<Mine>("select application as id, business, store, role from sellers.people where person = $1 and ($2::text is null or application = $2) order by since", [person, id ?? null]))
  }
  async link(print: string): Promise<Where | null> { return (await this.db.as("sellers", (tx) => tx.query<Where>("select business, store from sellers.invitations where print = $1", [print])))[0] ?? null }
  /** The business that this person had approved before, with these very facts, in any store. It is the same one, so it gets no second id. */
  async known(person: string, facts: { name: string; company: string | null; country: string; registration: string | null }): Promise<BusinessId | null> {
    return (await this.db.as("sellers", (tx) => tx.query<{ seller: BusinessId }>(`select a.seller from sellers.applications a join sellers.people w on w.application = a.id and w.role = 'owner'
      where a.status = 'approved' and w.person = $1 and coalesce(a.company, a.name) = $2 and a.country = $3 and a.registration is not distinct from $4 order by a.approved_at limit 1`, [person, facts.company ?? facts.name, facts.country, facts.registration])))[0]?.seller ?? null
  }
  /** Approved sellers who haven't agreed to terms whose day is past. */
  async late(): Promise<(Where & { id: string })[]> {
    return this.db.as("sellers", (tx) => tx.query<Where & { id: string }>(`select id, business, store from sellers.applications p where status = 'approved' and not closed and not lapsed
      and exists (select 1 from sellers.terms t where t.store = p.store and t.due_at < now() and t.version > coalesce((select max(v.version) from sellers.agreed g join sellers.terms v on v.id = g.terms where g.application = p.id), 0))`))
  }
  history<T>(work: (tx: Tx) => Promise<T>) { return this.db.as("sellers", work) }
}
