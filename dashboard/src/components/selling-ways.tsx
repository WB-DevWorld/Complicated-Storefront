import type { Payload } from "payload"
import type { ForSeller } from "../sellers"
import { landsOf, mayWriteWays, waysOf } from "../selling-ways"
import { costs, Form, landName, stands, when } from "./delivery"
import { Button } from "./request-actions"
import { Badge } from "./work"

/** A seller's own ways of delivery in one store. Without one, nobody can pay for this seller's goods. */
export async function SellingWays({ payload, x }: { payload: Payload; x: ForSeller }) {
  const [ways, lands] = await Promise.all([waysOf(x.seller.place!), landsOf(payload, x.store.key)]), writes = mayWriteWays(x), path = `/selling/${x.seller.id}/delivery`
  return <>
    <section className="box" data-tone={ways.some((o) => o.live) ? undefined : "part"}><h2>How your goods reach customers</h2>
      {!ways.some((o) => o.live) && <p>{ways.length ? "All of them are switched off." : "Nothing yet."} Customers can’t pay for your goods before there is a way for them to arrive.</p>}
      {ways.length > 0 && <ul className="plain">{ways.map((o) => { const [state, tone] = stands(o), more = [o.description, when(o)].filter(Boolean)
        return <li key={o.id}><span><b>{o.name}</b> <Badge tone={tone}>{state}</Badge></span><span>{o.regions.length ? o.regions.join(", ") : `All of ${landName(o.country)}`}: {costs(o)}</span>{more.map((words) => <span key={words} className="soft">{words}</span>)}{o.state === "refused" && <span className="desk-bad">{o.problem}</span>}
          {writes && <><Button path={path} body={{ do: "switch", id: o.id, live: !o.live }} label={o.live ? "Switch off" : "Switch on"} /><details><summary>Change “{o.name}”</summary><Form path={path} lands={lands} way={o} free={false} /></details></>}</li> })}</ul>}
      <p className="soft">Customers pay this once for all they buy from you in one order. A change shows in the shop after about a minute, and counts for new orders. Before your first product is in the shop, it waits for that product.</p>
      {!writes && <p className="soft">You may look at the deliveries here, and not change them.</p>}</section>
    {writes && (lands.length ? <section className="box"><h2>{ways.length ? "Add another way" : "Add the first way"}</h2><Form path={path} lands={lands} free={false} /></section> : <p role="alert" className="desk-bad">{x.store.name} hasn’t said yet in which countries it sells. Ask its staff.</p>)}
  </>
}
