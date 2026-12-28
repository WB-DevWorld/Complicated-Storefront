import type { Payload } from "payload"
import { major } from "../profit"
import type { ForSeller } from "../sellers"
import { mayWrite, type Mine, offerFor, offersFor, writtenIn } from "../selling-offers"
import { Button } from "./request-actions"
import { OfferForm } from "./selling-offer-form"
import { price } from "./orders"
import { timeOf } from "./when"
import { Badge, Facts, n, type Tone } from "./work"

/** A seller's own offers in one store: the list, and the page of one. */
const stateOf = (o: Mine): [Tone, string] => (o.state === "ended" ? ["off", "Ended"] : o.asked ? ["part", "The store is looking"] : o.answer ? ["bad", "Sent back to you"] : o.state === "draft" ? ["off", "Draft"] : o.state === "paused" ? ["part", "Paused"] : o.changed ? ["part", "On sale, with changes to send"] : ["on", "On sale"])
const Box = ({ title, tone, children }: { title: string; tone?: "bad" | "part"; children: React.ReactNode }) => <section className="box" data-tone={tone}><h2>{title}</h2>{children}</section>

export async function SellingOffers({ payload, x, offer }: { payload: Payload; x: ForSeller; offer: string }) {
  const id = x.seller.id, place = x.seller.place!, list = `/selling/${id}?see=offers`, writes = mayWrite(x)
  if (!offer) return <List offers={await offersFor(place)} writes={writes} link={(o) => `${list}&offer=${o}`} />
  const back = <p><a href={list}>← All your offers</a></p>, money = await writtenIn(payload, x.store.key)
  if (offer === "new" && writes) return <>{back}{money.currencies.length ? <Box title="A new offer"><p className="soft">Only you see it until you ask {x.store.name} to look at it. Only new goods, sold by the piece.</p><OfferForm id={id} currencies={money.currencies} /></Box> : <p role="alert" className="desk-bad">{x.store.name} hasn’t said yet in which countries it sells. Ask its staff.</p>}</>
  const o = await offerFor(place, offer).catch((error: { status?: number }) => { if (error.status === 404) return null; throw error })
  if (!o) return <>{back}<p role="note">There is no such offer here.</p></>
  const [tone, state] = stateOf(o), act = (to: string) => ({ offer: o.id, revision: o.revision, to }), path = `/selling/${id}/offers/move`
  return <>{back}
    <div className="head"><h2>{o.name}</h2><Badge tone={tone}>{state}</Badge></div>
    {o.answer && <Box title={`${x.store.name} sent it back`} tone="bad"><p>“{o.answer}”</p><p>{writes ? "Change it below, save it, and ask again." : "Somebody who may change the offers has to answer this."}</p></Box>}
    {o.stuck && <Box title="It can’t be bought yet" tone="part"><p>Something went wrong while it was put into the shop. The people who run this website look at it.</p></Box>}
    {["live", "paused"].includes(o.state) && o.leftAt && known(o).length > 0 && <Box title="Left to sell"><Facts list={known(o).map((v): [string, string] => [v.choice ?? "Pieces", v.left === 0 ? "Sold out" : n(v.left!)])} />
      <p className="soft">As the shop had it on {timeOf(o.leftAt)}, Ghana time. Pieces in orders not yet sent are already taken off.{writes && " Got new ones? Count your shelf again and type the number below."}</p></Box>}
    {!writes ? <><Box title="What is sold"><Facts list={[["Description", o.description], ["Brand", o.brand], ...o.versions.filter((v) => !v.off).map((v): [string, string] => [v.choice ?? "Price and pieces", `${v.price === null ? "No price yet" : price(major(v.price, o.currency), o.currency)}, ${v.stock === null ? "not counted yet" : `${n(v.stock)} at the last count`}`])]} />
      {o.pictures && <ul className="offer-pictures">{o.pictures.map((hash, i) => <li key={hash}><img src={`/api/selling/${id}/offers/${o.id}/pictures/${hash}`} alt={`Picture ${i + 1}`} /></li>)}</ul>}</Box><p className="soft">You may look at the offers here, and not change them.</p></>
      : o.state === "ended" ? <Box title="Ended"><p>Nobody can buy it any more. Orders already paid still have to be delivered.</p><p><a className="btn" href={`${list}&offer=new`}>Make a new offer</a></p></Box> : <>
      {o.asked ? <Box title="The store is looking" tone="part"><p>{x.store.name} decides about it, and you read the answer here. {o.state === "live" ? "Until then customers see it as it was." : "Until then nobody can buy it."}</p></Box>
        : (o.state === "draft" || o.changed) && <Box title={o.state === "draft" ? "Ready?" : "Changes that customers don’t see yet"} tone="part"><p>{x.store.name} looks at words, pictures and versions before customers see them. Press “Save and ask the store to look” under the form.</p></Box>}
      <Box title="What you sell"><OfferForm asked={o.asked !== null} id={id} now={{ ...o, versions: o.versions.map((v) => ({ ...v, price: v.price === null ? "" : typed(v.price, o.currency) })) }} currencies={[o.currency]} /></Box>
      <Box title="Stopping">{o.state === "live" && <><p>Pause it when you can’t deliver for a while. For a holiday, pause your whole place instead.</p><Button path={path} body={act("pause")} label="Pause this offer" /></>}
        {o.state === "paused" && <><p>Nobody can buy it now.</p><Button first path={path} body={act("resume")} label="Put it back on sale" /></>}
        <Button path={path} body={act("end")} label="End it for good" ask="End this offer for good? To sell this product again you make a new one." /></Box></>}
  </>
}
/** The versions on sale of which the shop has told us how many are left. */
const known = (o: Mine) => o.versions.filter((v) => !v.off && v.left !== null)
/** As a person writes it: 12.50. */
const typed = (minor: number, currency: string) => major(minor, currency).toFixed(new Intl.NumberFormat("en", { style: "currency", currency }).resolvedOptions().maximumFractionDigits)

function List({ offers, writes, link }: { offers: Mine[]; writes: boolean; link: (offer: string) => string }) {
  return <Box title="Your offers">
    {writes && <p><a className="btn" href={link("new")}>Make a new offer</a></p>}
    {!offers.length ? <p>There are none yet. An offer is one product with your price: write it, add pictures, and ask the store to look at it.</p>
      : <ul className="plain">{offers.map((o) => { const [tone, state] = stateOf(o), open = o.versions.filter((v) => !v.off), out = o.state === "live" ? known(o).filter((v) => v.left === 0).length : 0, prices = open.flatMap((v) => v.price ?? []), least = prices.length ? Math.min(...prices) : null
        return <li key={o.id}><a href={link(o.id)}><b>{o.name}</b></a> <Badge tone={tone}>{state}</Badge> <span className="soft">{least === null ? "No price yet" : `${prices.some((p) => p !== least) ? "from " : ""}${price(major(least, o.currency), o.currency)}`}{open.length > 1 && `, ${n(open.length)} versions`}</span>{out > 0 && <> <Badge tone="bad">{out === open.length ? "Sold out" : `${n(out)} of ${n(open.length)} sold out`}</Badge></>}</li> })}</ul>}
  </Box>
}
