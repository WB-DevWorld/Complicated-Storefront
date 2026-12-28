import { forStaff } from "../called"
import type { AdminViewServerProps } from "payload"
import { idOf, isOwner, isStopped } from "../access"
import { OF_SELLERS, whole } from "../permissions"
import { lastEnd, madeRoles, roleIn, type Row, works } from "../rights"
import { marketsAmong } from "../sellers"
import { MayDo } from "./people"
import { dayOf } from "./when"
import { Badge, Card, Work } from "./work"

/** For everybody who works here: what they themselves may do, in each of their shops. So nobody has to guess why a button is missing. */
export async function MinePage(props: AdminViewServerProps) {
  const { req: { payload, user } } = props.initPageResult, frame = (inside: React.ReactNode) => <Work props={props} title="What you may do">{inside}</Work>
  if (isOwner(user)) return frame(<p>You are a platform owner. You may do everything in every shop, also what nobody of a shop may: payments, countries, addresses, connections, keys, brands and opening a shop.</p>)
  const rows = Object.groupBy((user?.shops ?? []) as Row[], (r) => String(idOf(r.shop))), ids = Object.keys(rows).map(Number)
  const [{ docs }, made] = await Promise.all([payload.find({ collection: "shops", draft: true, depth: 0, pagination: false, select: { name: true, called: true, key: true }, overrideAccess: true, where: { id: { in: ids } } }), madeRoles(payload, ids)])
  if (!docs.length) return frame(<p>You have no role in any shop now. Ask the person who runs your shop for an invitation.</p>)
  const markets = await marketsAmong(docs.map((s) => s.key))
  return frame(<>
    <p>What you may do in one shop gives you nothing in another. If something is missing, ask an owner of that shop.</p>
    {forStaff(docs).map((s) => { const mine = rows[s.id]!, on = mine.filter(works), of = (list: Row[]) => list.flatMap((r) => roleIn(made, r.shop, r.role, r.custom) ?? []), roles = of(on), end = lastEnd(on)
      return <Card key={s.id} title={s.name} icon="shops">
        <p>{on.length ? <>{roles.map((r) => r.name).join(" and ") || "No role"} {end && <Badge tone="part">Until {dayOf(end)}</Badge>}</> : <Badge tone="off">{mine.every((r) => r.off) ? "Switched off" : "Your last day has passed"}</Badge>}</p>
        {isStopped(user, s.id) && <p className="desk-bad">The platform has suspended this brand. You can look at everything here and change nothing.</p>}
        {on.length > 0 && <MayDo may={whole(roles.flatMap((r) => r.may))} from={roles} without={markets.includes(s.key) ? [] : OF_SELLERS} />}</Card> })}
  </>)
}
