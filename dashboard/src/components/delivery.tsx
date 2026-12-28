import type { AdminViewServerProps } from "payload"
import { isStopped } from "../access"
import { deliveriesOf, deliveryOn, type Land, type Option, WEEKDAYS } from "../delivery"
import { digitsOf } from "../opening"
import { regionsOf } from "@/lib/regions"
import { setupLink } from "../setup"
import { WayForm } from "./delivery-actions"
import { minor, ownShop, Trouble, typed } from "./opening"
import { Button } from "./request-actions"
import { Badge, Card, Table, type Tone } from "./work"

/** How goods reach the customers of a shop that its business opened by itself. What happens is in src/delivery.ts and the back end. */
export const stands = (o: Option): [string, Tone] => (o.state === "refused" ? ["Couldn’t be set", "bad"] : !o.live ? ["Switched off", "part"] : o.state === "there" ? ["In the shop", "on"] : ["Not in the shop yet", "part"])
export const costs = (o: Option) => (o.way === "rider" ? "The customer pays the rider" : `${o.price ? minor(o.price, o.currency) : "Free"}${o.freeFrom ? `, free from ${minor(o.freeFrom, o.currency)}` : ""}`)

const day = (d: string) => d[0]!.toUpperCase() + d.slice(1)
export const when = (o: Option) => [o.before && `Order by ${o.before}`, o.off.length && `Not on ${new Intl.ListFormat("en", { type: "disjunction" }).format(o.off.map(day))}`].filter(Boolean).join(". ")

export const landName = (country: string) => new Intl.DisplayNames("en", { type: "region" }).of(country) ?? country
/** One way as the form takes it, or an empty form. */
export const Form = ({ path, lands, way: o, free }: { path: string; lands: Land[]; way?: Option; free?: boolean }) => <WayForm path={path} free={free} lands={(o ? [o] : lands).map((l) => ({ id: l.country, name: landName(l.country), currency: l.currency, regions: regionsOf(l.country.toLowerCase()) }))}
  way={o && { id: o.id, name: o.name, words: o.description ?? "", way: o.way, regions: o.regions, price: o.price ? typed(o.price, digitsOf(o.currency)) : "0", freeFrom: o.freeFrom ? typed(o.freeFrom, digitsOf(o.currency)) : "", before: o.before ?? "", off: o.off }} days={WEEKDAYS.map((d) => ({ id: d, name: day(d) }))} />

export async function DeliveryPage(props: AdminViewServerProps) {
  const { req } = props.initPageResult, { frame, shop } = await ownShop(props, "Deliveries", "/admin/delivery")
  if (!deliveryOn()) return frame(<p>This isn’t switched on here.</p>)
  if (!shop) return frame(<p>You own no shop that keeps its deliveries here.</p>)
  let d: Awaited<ReturnType<typeof deliveriesOf>>
  try { d = await deliveriesOf(req, shop) } catch (error) { return frame(<Trouble error={error} />) }
  if (!d) return frame(<p>This shop was set up by the platform owner, who looks after its deliveries.</p>)
  const { options, currency } = d, path = `/shops/${shop.id}/delivery`, may = !isStopped(req.user, shop.id), country = landName(d.country), form = (o?: Option) => <Form path={path} lands={currency ? [{ country: d.country, currency }] : []} way={o} />
  return frame(<>
    {!may && <p className="desk-bad">The platform has suspended this company. You can look at everything here, and change nothing.</p>}
    <Card title="How it reaches your customers" icon="delivery">
      {options.length ? <Table columns={[{ name: "What customers read", label: true }, { name: "Where" }, { name: "Price" }, { name: "State" }, ...(may ? [{ name: "Do" }] : [])]} rows={options.map((o) => ({ key: o.id, cells: [<span key="n"><b>{o.name}</b>{[o.description, when(o)].map((words) => words && <span key={words} className="soft"><br />{words}</span>)}</span>, o.regions.length ? o.regions.join(", ") : `All of ${country}`, costs(o),
        <span key="s"><Badge tone={stands(o)[1]}>{stands(o)[0]}</Badge>{o.state === "refused" && <><br />{o.problem}</>}</span>, ...(may ? [<Button key="d" path={path} body={{ do: "switch", id: o.id, live: !o.live }} label={o.live ? "Switch off" : "Switch on"} />] : [])] }))} /> : <p>Nothing yet. Customers can’t order before there is a way for it to reach them.</p>}
      <p className="soft">A change shows in the shop after about a minute, and counts for new orders. Before your first product is in the shop, it waits for that product.</p>
      {may && options.map((o) => <details key={o.id}><summary>Change “{o.name}”</summary>{form(o)}</details>)}
    </Card>
    {may && (currency ? <Card title={options.length ? "Add another way" : "Add the first way"} icon="delivery">{form()}</Card> : <p className="soft">Shops in {country} can’t sell yet, so there is nothing to set here. The platform owner can help.</p>)}
    <p><a href={setupLink(shop.key)}>Back to setting up the shop</a></p>
  </>)
}
