import { notFound } from "next/navigation"
import type { AdminViewServerProps } from "payload"
import { type Offer, offerIn, offersOn, type Shown, waitingIn } from "../offers"
import { shopsWithOrders } from "../orders"
import { NotReached } from "../part"
import { major } from "../profit"
import { DecideOffer } from "./offer-actions"
import { Back, price } from "./orders"
import { ago } from "./when"
import { Badge, Card, Facts, n, PickShop, Table, Work } from "./work"

/** What other businesses want to sell in a shop, and the page where a person of the shop looks at one of them. */
const amount = (minor: number | null, currency: string) => (minor === null ? "–" : price(major(minor, currency), currency))

export async function OffersPage(props: AdminViewServerProps) {
  if (!offersOn()) notFound()
  const { initPageResult: { req: { payload, user } }, searchParams } = props, asked = (name: string) => String([searchParams?.[name]].flat()[0] ?? "").trim()
  // The person's own shops and no other.
  const shops = await shopsWithOrders(payload, user, "offers.decide"), shop = shops.find((s) => s.key === asked("shop")) ?? shops[0], offer = asked("offer")
  const link = (key: string, one?: string) => `/admin/offers?${new URLSearchParams({ shop: key, ...(one ? { offer: one } : {}) })}`
  let content: React.ReactNode
  try {
    content = !shop ? <p>You don't see this for any shop. Ask the person who runs yours.</p> : offer ? <One shop={shop} back={link(shop.key)} {...await offerIn(payload, shop.id, offer)} /> : <List offers={await waitingIn(payload, shop.id)} link={(one) => link(shop.key, one)} />
  } catch (error) {
    // The shop isn't in the back end's list of stores, or somebody was faster with this offer.
    if ((error as { status?: number }).status === 404) content = offer ? <><Back to={link(shop!.key)}>All offers that wait</Back><p role="note">This offer doesn't wait any more. Somebody has decided, or the seller took it back.</p></> : <p className="work-none">No other business sells in this shop.</p>
    else if (error instanceof NotReached) content = <p role="alert" className="desk-bad">{error.message}</p>
    else throw error
  }
  return <Work props={props} title={`Sellers’ offers${shop ? ` in ${shop.name}` : ""}`}>
    {shop && !offer && shops.length > 1 && <div className="work-picks"><PickShop shops={shops} now={shop.key} page="/admin/offers" link={(key) => link(key)} /></div>}
    {content}
  </Work>
}

function List({ offers, link }: { offers: Offer[]; link: (offer: string) => string }) {
  return <>
    {!offers.length ? <p className="work-none">Nothing waits for you. When a seller wants to show something new here, it comes to this page.</p>
      : <Table columns={[{ name: "Product" }, { name: "Seller", label: true }, { name: "Waiting since", label: true }, { name: "Versions", num: true, label: true }, { name: "Price", num: true }]} rows={offers.map((o) => { const open = o.versions.filter((v) => !v.off), prices = open.flatMap((v) => v.price ?? []), least = prices.length ? Math.min(...prices) : null
        return { key: o.id, cells: [<a key="o" href={link(o.id)}>{o.name}</a>, o.seller, <time key="t" dateTime={o.asked}>{ago(o.asked)}</time>, n(open.length), <span key="p">{prices.some((p) => p !== least) && "from "}{amount(least, o.currency)}</span>] } })} />}
    <p className="soft">Whoever has waited longest comes first. New words, pictures and versions of an offer wait here too, and shoppers go on seeing the old ones. A new price or number of pieces counts at once.</p>
  </>
}

function One({ shop, back, offer: o, shown }: { shop: { id: number; key: string }; back: string; offer: Offer; shown: Shown | null }) {
  const picture = (hash: string, i: number) => <a key={hash} href={`/api/shops/${shop.id}/offers/${o.id}/pictures/${hash}`}><img src={`/api/shops/${shop.id}/offers/${o.id}/pictures/${hash}`} alt={`Picture ${i + 1}`} /></a>
  /** What it is, and under it what shoppers see now if that is something else. */
  const both = (now: string | undefined, was: string | null | undefined) => (!shown || (now ?? null) === (was ?? null) ? now : <>{now ?? <i>Taken away</i>}<br /><small className="soft">Now in the shop: {was ?? "nothing"}</small></>)
  const pictures = o.pictures ?? [], same = shown && JSON.stringify(shown.pictures) === JSON.stringify(pictures)
  return <><Back to={back}>All offers that wait</Back>
    <header className="work-head"><h2>{o.name}</h2><Badge tone="part">{shown ? "Wants to change" : "New"}</Badge></header>
    <div className="split">
      <div className="split__main">
        <Card title="What shoppers would read" icon="products"><Facts list={[["Name", both(o.name, shown?.title)], ["Brand", both(o.brand, shown?.brand)], ["Description", <span key="d" className="as-written">{both(o.description, shown?.description)}</span>], ["Sold by", o.seller]]} /></Card>
        <Card title={same || !shown ? "Pictures" : "New pictures"} icon="pictures"><div className="offer-pictures">{pictures.map(picture)}</div>{shown && !same && <><p className="soft">Now in the shop:</p><div className="offer-pictures">{shown.pictures.map(picture)}</div></>}</Card>
        <Card title="Versions and prices"><Table columns={[{ name: "Version" }, { name: "Seller’s code", label: true }, { name: "Barcode", label: true }, { name: "Pieces", num: true, label: true }, { name: "Price", num: true }]} rows={o.versions.filter((v) => !v.off).map((v) => { const was = shown?.versions.find((x) => x.id === v.id)
          return { key: v.id, cells: [<span key="v">{both(v.choice ?? "The only one", was ? was.choice ?? "The only one" : v.choice ?? "The only one")}{shown && !was && <> <Badge tone="part">New</Badge></>}</span>, v.code ?? "–", v.barcode ?? "–", v.stock === null ? "–" : n(v.stock), amount(v.price, o.currency)] } })} /></Card>
      </div>
      <div className="split__side"><Card title="Your decision">
        <ul><li>Do the words and pictures show the same thing, and is it new?</li><li>May it be sold here? Not medicine, pesticide, alcohol, tobacco, adult goods, weapons or live animals.</li><li>Is it real? A well-known brand at a very low price is often a copy.</li><li>Do the pictures belong to the seller, without another shop’s name on them?</li></ul>
        <DecideOffer path={`/shops/${shop.id}/offers`} offer={o.id} revision={o.revision} to={back} />
      </Card></div>
    </div></>
}
