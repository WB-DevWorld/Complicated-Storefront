import { Inject, Injectable } from "@nestjs/common"
import { asSeen, Database, type Held, type Keeper, type Somebody, type Tx } from "../platform/index.js"

const ACCESS = { why: "It lets them work there. Whoever decides about the people there takes it away first, and then nothing of it is left.", again: true }
const SHOP = "(select s.key from registry.stores s where s.id = coalesce(x.store, (select p.store from registry.places p where p.id = x.place)))"

/** What somebody may do in businesses, stores and places, by their number alone: a name is no proof of who it is. Taking access away is a decision of its own, or a business could lose its only owner here. */
@Injectable()
export class RegistryPrivacy implements Keeper {
  constructor(@Inject(Database) private readonly db: Database) {}

  find(of: Somebody) { return this.db.as("registry", async (tx) => (await this.all(tx, of)).map((x) => x.held)) }
  erase(of: Somebody, print: string) {
    return this.db.as("registry", async (tx) => {
      const all = await this.all(tx, of), answer = asSeen(all.map((x) => x.held), print)
      await tx.query("delete from registry.invitations where id = any($1::bigint[])", [all.flatMap((x) => (x.held.stays || !x.invitation ? [] : [x.invitation]))])
      return answer
    })
  }
  private async all(tx: Tx, of: Somebody): Promise<{ invitation?: string; held: Held }[]> {
    if (!of.person) return []
    const values = [of.person, of.shop?.key ?? null]
    // A link is worth nothing once whoever wrote it may do nothing any more (people.ts).
    const [works] = await tx.query("select 1 from registry.people where person = $1 union all select 1 from registry.staff where person = $1 and rights <> '{}'", [of.person])
    const people = await tx.query<{ shop: string | null; business: string; name: string | null; owner: boolean; rights: string[]; given_at: Date }>(`select ${SHOP} shop, (select b.name from registry.businesses b where b.id = x.business) business, x.name, x.owner, x.rights, x.given_at from registry.people x where x.person = $1 and ($2::text is null or ${SHOP} = $2) order by x.id`, values)
    const staff = of.shop ? [] : await tx.query<{ rights: string[]; given_at: Date }>("select rights, given_at from registry.staff where person = $1 and rights <> '{}'", [of.person])
    const invitations = await tx.query<{ id: string; shop: string | null; by_name: string; note: string | null; made_at: Date; open: boolean }>(`select x.id, ${SHOP} shop, x.by_name, x.note, x.made_at, x.used_at is null and x.withdrawn_at is null and x.expires_at > now() as open from registry.invitations x where x.by_person = $1 and ($2::text is null or ${SHOP} = $2) order by x.id for update of x`, values)
    return [...people.map((p) => ({ held: { what: "Works for a business", shop: p.shop, stays: ACCESS, facts: { business: p.business, name: p.name, owner: p.owner, rights: p.rights, since: p.given_at } } })),
      ...staff.map((s) => ({ held: { what: "Works for the platform", shop: null, stays: ACCESS, facts: { rights: s.rights, since: s.given_at } } })),
      ...invitations.map((i) => ({ invitation: i.id, held: { what: "An invitation they wrote", shop: i.shop, stays: i.open && works ? { why: "Somebody can still use it. It goes once their own access is taken away, or the invitation is used, withdrawn or older than seven days.", again: true } : null, facts: { name: i.by_name, note: i.note, made: i.made_at } } }))]
  }
}
