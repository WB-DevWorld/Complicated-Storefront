import type { AdminViewServerProps } from "payload"
import { countries } from "countries-list"
import { money } from "@/lib/money"
import { isOwner, may } from "../access"
import type { Permission } from "../permissions"
import { connected, countsOf, customersOf, type Goods, inMedusa, noted, orderName, orderOf, ordersOf, PAID, pageFactsOf, PERIODS, productOf, productsOf, type Queue, QUEUE_DAYS, QUEUES, queuesOf, Say, SENT, type Shop, shopOf, shopsWithOrders, STATES, wish } from "../orders"
import { FACTS, GROUPS, leftFor, scoreOf, type State, sumOf } from "../page-facts"
import { recordOf } from "../publish"
import { Badge, Card, Columns, type Column, dayName, Facts, inTime, n, Pick, PickShop, Table, Tiles, type Tone, Work } from "./work"
import { Glyph } from "./icons"
import { LookAgain } from "./look-again"
import { orderJourney, type Sold, TODO, type Todo, todoOf } from "../journeys"
import { Receipt, Way } from "./way"

/** A shop's orders, customers and products, as Medusa has them at this moment, and what comes next with an order. Nothing can be changed here. */
export const price = (amount: number | null, currency: string) => { try { return amount === null ? "–" : money(amount, currency, "en") } catch { return "–" } }
export const time = (at: string) => new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "UTC" }).format(new Date(at))
const countryOf = (c: string) => countries[c.toUpperCase() as keyof typeof countries]?.name ?? c.toUpperCase()

/** Green: done. Yellow: somebody has something to do. Red: it went wrong. */
const TONE: Record<string, Tone> = { pending: "part", completed: "on", canceled: "off", requires_action: "bad",
  captured: "on", authorized: "part", not_paid: "part", awaiting: "part", partially_authorized: "part", partially_captured: "part",
  not_fulfilled: "part", partially_fulfilled: "part", fulfilled: "part", partially_shipped: "part", shipped: "on", partially_delivered: "part", delivered: "on" }
const Said = ({ what, words, off }: { what: string; words: Record<string, string>; /** The order was cancelled, so nobody has anything to do. */ off?: boolean }) => <Badge tone={off ? "off" : TONE[what] ?? "off"}>{words[what] ?? what}</Badge>
/** The shop's own name for a way to pay comes first. Medusa's is a code, such as pp_paystack_paystack. */
const wayOf = (code: string) => (!code.startsWith("pp_") ? code : code.startsWith("pp_system") ? "By hand, in Medusa" : (code.split("_")[1] ?? code).replace(/^./, (c) => c.toUpperCase()))

type Asked = (name: string) => string | undefined
type Link = (more?: Record<string, string | number | undefined>, page?: string) => string
type Inside = (x: { shop: Shop; asked: Asked; link: Link; props: AdminViewServerProps }) => Promise<React.ReactNode>
/** The parts of a page that belong together, such as the list of orders and the same day by day. */
const VIEWS: Record<string, [string, string][]> = { orders: [["", "All orders"], ["days", "Day by day"]], "shop-products": [["", "All products"], ["pages", "What their pages lack"]] }
export async function frame(props: AdminViewServerProps, page: string, title: string, inside: Inside, need: Permission | readonly Permission[] = "orders.see") {
  const { initPageResult: { req }, searchParams } = props, { payload, user } = req
  const asked: Asked = (name) => String([searchParams?.[name]].flat()[0] ?? "").trim() || undefined
  // The person's own shops and no other. shopOf() asks again for the one that is shown.
  const shops = await shopsWithOrders(payload, user, need), mine = shops.find((s) => s.key === asked("shop")) ?? shops[0], see = asked("see") ?? ""
  const link: Link = (more = {}, to = page) => `/admin/${to}?${new URLSearchParams(Object.entries({ shop: mine?.key, ...more }).flatMap(([k, v]) => (v === undefined || v === "" ? [] : [[k, String(v)]])))}`
  let content: React.ReactNode
  try { content = mine ? await inside({ shop: await shopOf(payload, user, mine.id, need), asked, link, props }) : <p>You don't see this for any shop. Ask the person who runs yours.</p> } catch (error) {
    if (!(error instanceof Say)) throw error
    content = connected(need) ? <p role="alert" className="desk-bad">{error.message}</p>
      : isOwner(user) ? <Card title="Connect Medusa, and this page fills by itself"><p>Orders, customers and products come from Medusa. You connect it once, for all shops.</p><ol className="steps"><li>In Medusa, make a user only for this dashboard, and with it a secret API key under Settings. Don’t use one that another system has.</li><li>Where this dashboard’s own settings are kept on its server, fill in <code>MEDUSA_URL</code> with Medusa’s address and <code>MEDUSA_ADMIN_KEY</code> with the key. Never send the key in a message.</li><li>Start the dashboard again, and load this page.</li></ol><p className="soft">Until then you find orders in Medusa itself. The shops sell without this connection.</p></Card>
      : <p role="note">This page isn’t connected to Medusa yet. The platform owner does that. You have nothing to do here.</p>
  }
  const one = asked("order") || asked("product") || asked("part")
  return <Work props={props} title={`${title}${mine ? ` of ${mine.name}` : ""}`}>
    {mine && !one && (shops.length > 1 || VIEWS[page]) && <div className="work-picks">
      <PickShop shops={shops} now={mine.key} page={`/admin/${page}`} more={see ? { see } : {}} link={(key) => link({ shop: key, see })} />
      {VIEWS[page] && <Pick label="What to see" list={VIEWS[page].map(([to, name]) => ({ name, to: link({ see: to }), now: to === see }))} />}
    </div>}
    {content}
  </Work>
}
export const Back = ({ to, children }: { to: string; children: string }) => <p className="work-back"><a href={to}>← {children}</a></p>
/** A list that goes on. */
const On = ({ list }: { list: [string, string | false | null | undefined][] }) => { const all = list.filter((x): x is [string, string] => Boolean(x[1])); return all.length ? <nav className="work-on" aria-label="Pages">{all.map(([name, to]) => <a key={name} className="desk-act" href={to}>{name}</a>)}</nav> : null }

const queueOf = (x?: string) => QUEUES.find((q) => q === x)
const EMPTY: Record<Queue, string> = { pack: "Nothing to pack. Paid orders come here by themselves.", money: "No payment has to be checked.", send: "Nothing is packed and still here.", look: "Nothing unusual.", way: "Nothing is on its way." }
const Orders: Inside = async ({ shop, asked, link, props }) => {
  const typed = asked("number"), number = wish.number(typed), status = wish.status(asked("status")), before = wish.before(asked("before")), user = props.initPageResult.req.user, queue = typed ? undefined : queueOf(asked("do"))
  const wrong = typed && !number, queues = queue && await queuesOf(shop), { orders, older } = queues ? { orders: queues[queue!], older: null } : wrong ? { orders: [], older: null } : await ordersOf(shop, { number, status, before })
  return <>
    <div className="work-bar">
      <Pick label="What to do" list={[{ name: "All", to: link(), now: !typed && !queue && !status }, ...QUEUES.map((q) => ({ name: queues ? `${TODO[q]} (${n(queues[q].length)}${queues.all ? "" : "+"})` : TODO[q], to: link({ do: q }), now: q === queue })), { name: STATES.canceled!, to: link({ status: "canceled" }), now: !typed && status === "canceled" }]} />
      <form className="ask" action="/admin/orders" role="search"><input type="hidden" name="shop" value={shop.key} />
        <label>Order number<input name="number" inputMode="numeric" defaultValue={typed} size={9} placeholder="1041" /></label><button>Find</button></form>
    </div>
    {wrong ? <p role="alert">An order number has only digits.</p> : orders.length === 0 ? <p className="work-none">{queue ? EMPTY[queue] : older ? "Not among the orders looked at so far." : number || status || before ? "No order fits." : "No orders yet."}</p>
      : <Table columns={[{ name: "Order" }, { name: "Customer" }, { name: "Time (UTC)" }, ...(queue ? [] : [{ name: "What to do" }]), { name: "Payment" }, { name: "Delivery" }, ...(shop.money ? [{ name: "Total", num: true }] : [])]} rows={orders.map((o) => ({ key: o.id, cells: [<a key="o" href={link({ do: queue, status, before, number: typed, order: o.id })}>#{o.number ?? "?"}</a>, o.name ?? o.email ?? "–", <time key="t" dateTime={o.at}>{time(o.at)}</time>, ...(queue ? [] : [<Next key="n" of={o} />]), <Said key="p" what={o.payment} words={PAID} off={o.status === "canceled"} />, <Said key="d" what={o.delivery} words={SENT} off={o.status === "canceled"} />, ...(shop.money ? [price(o.total, o.currency)] : [])] }))} />}
    <On list={[["Newest", before && link({ status, number: typed })], ["Older orders", older && link({ status, number: typed, before: older })]]} />
    {queue && <p className="soft">Whoever has waited longest comes first. These are the orders of the last {QUEUE_DAYS} days{queues!.all ? "" : ", as many as could be looked at at once"}.</p>}
    {!queue && may(user, shop.id, "orders.download") && <Card title="Download"><p>For a spreadsheet. The file holds customers' names, emails and phone numbers. Keep it safe, and delete it when you are done.</p><nav className="work-on" aria-label="Download">{PERIODS.map((d) => <a key={d} className="desk-act" href={`/api/shops/${shop.id}/orders.csv?days=${d}`} download>Last {d} days (CSV)</a>)}</nav></Card>}
    <p className="soft">Open an order to see what to do with it. Packing, sending, cancelling and paying back are pressed in ERPNext and Medusa: it can't be done here.</p>
  </>
}
const Next = ({ of: o }: { of: Sold }) => { const todo = todoOf(o); return <Badge tone={todo === "done" ? "on" : todo === "look" ? "bad" : ["pack", "money", "send"].includes(todo) ? "part" : "off"}>{TODO[todo]}</Badge> }

/** What to press where, for the step that comes now. From docs/runbooks/SENDING-ORDERS.md: change both together. */
const Do = ({ todo, pickup, ready, number }: { todo: Todo; pickup: boolean; ready: boolean; number: number | null }) => todo === "pack" ? <>
    <ol className="steps"><li>Look under “Where it goes”: does the address fit the way of delivery, and must it go today? If something doesn’t fit, call the customer before you pack.</li><li>In ERPNext, find the Sales Order whose “Store order number” is <b>{number ?? "this order’s number"}</b>. If it is still a draft, press “Submit the Sales Order”, or “Submit”.</li><li>Pack the products in the list below.{pickup ? " Set them aside with the order number on them." : " Write the name, phone number and address on the parcel as they are on this page. Don’t copy them from ERPNext’s Delivery Note: it can show somebody else’s."}</li>{pickup ? <li>Is there a button “Ready to Collect” on the Sales Order in ERPNext, or on its store order? Press it, and leave the Delivery Note until the customer has the goods. Pressed too early? “Not Ready After All” takes it back. If there is no “Ready to Collect”, submit the Delivery Note now: “Hand it over”, or “Submit”.</li> : <li>When the parcel leaves, submit its Delivery Note in ERPNext: “Send it out”, or “Submit”.</li>}<li>Medusa then says “Packed” by itself, within minutes. Don’t press “Fulfill items” there.</li></ol>
    <details><summary>The order isn’t in ERPNext</summary><p>It can take an hour to arrive. If it still isn’t there after two hours, ask whoever looks after ERPNext before you pack. Only when they say that ERPNext doesn’t read the shop’s orders yet: press “Fulfill items” in Medusa, pack, and send them the order number and the products at once.</p></details></>
  : todo === "send" && pickup ? <ol className="steps">{!ready && <li>Call or write to the customer: it is ready, and exactly where to come. Nothing goes out by itself.</li>}<li>At the counter, check the order number and the name.</li><li>When they have the goods: {ready && "submit the Delivery Note in ERPNext (“Hand it over”, or “Submit”), and "}press “Mark as picked up” in Medusa.</li></ol>
  : todo === "send" ? <><ol className="steps"><li>Give the rider the parcel, and the name, phone number and address as they are on this page.</li><li>When the rider leaves, press “Mark as shipped” in Medusa.</li></ol>
    <details><summary>It goes by bus</summary><p>Take it to the station named in the address on this page. The station calls the customer with its own fare. Press “Mark as shipped” only after the customer agreed to the fare: the packing can’t be undone after that.</p></details></> : null

const Order: Inside = async ({ shop, asked, link, props }) => {
  const queue = queueOf(asked("do")), from = { do: queue, status: wish.status(asked("status")), before: wish.before(asked("before")), number: wish.number(asked("number")) }
  const [o, queues] = await Promise.all([orderOf(shop, asked("order")!), queue && queuesOf(shop)]), back = <Back to={link(from)}>{queue ? `Back to “${TODO[queue]}”` : "All orders"}</Back>
  if (!o) return <>{back}<p role="alert">There is no such order in this shop.</p></>
  await noted(props.initPageResult.req, { shop: shop.id, what: "order", order: orderName(o) })
  const { amounts: a } = o, sum = (x: number | null) => price(x, o.currency), off = o.status === "canceled", todo = todoOf(o), way = orderJourney(o), medusa = inMedusa(o.id)
  // The others in the list the person came from. This one may have left it, because it is done.
  const line = queues ? queues[queue!] : [], at = line.findIndex((x) => x.id === o.id), next = at < 0 ? line[0] : line[at + 1] ?? (at > 0 ? line[0] : undefined), says = `${PAID[o.payment] ?? o.payment}, ${(SENT[o.delivery] ?? o.delivery).toLowerCase()}`
  return <>{back}
    {queue && at < 0 && <Receipt to={next ? link({ do: queue, order: next.id }) : link(from)} back={next ? `Go to order #${next.number ?? "?"}` : "Back to the list"}><b>Order #{o.number ?? "?"} is no longer under “{TODO[queue]}”.</b> {next ? `${n(line.length)} more ${line.length === 1 ? "waits" : "wait"} there.` : "Nothing else waits there."}</Receipt>}
    <header className="work-head"><h2>Order #{o.number ?? "?"}</h2><Said what={o.status} words={STATES} /><Said what={o.payment} words={PAID} off={off} /><Said what={o.delivery} words={SENT} off={off} /><time className="soft" dateTime={o.at}>{time(o.at)} UTC</time>{at >= 0 && <span className="soft">{n(at + 1)} of {n(line.length)} under “{TODO[queue!]}”</span>}</header>
    {!o.marked && <p role="note">This order doesn't say in which shop it was made. {shop.shared ? "Several shops use this sales channel, so only the platform owner sees it." : "It shows here because of its sales channel."}</p>}
    <Way of={way} at={`${o.id}|${way.say}`} label="How far this order is">
      <Do todo={todo} pickup={o.pickup} ready={o.ready} number={o.number} />
      <span className="people-do">{medusa && <a className={`btn btn--style-${way.turn === "none" ? "secondary btn--size-small" : "primary btn--size-medium"}`} href={medusa} target="_blank" rel="noopener">Open this order in Medusa</a>}
        {way.turn !== "none" && <LookAgain now={`${o.status}|${o.payment}|${o.delivery}|${o.ready}`} says={says} />}
        {at >= 0 && next && <a className="btn btn--style-secondary btn--size-small" href={link({ do: queue, order: next.id })}>Next order: #{next.number ?? "?"}</a>}</span>
      {way.turn === "you" && <p className="soft">You can’t sign in to ERPNext or Medusa? Give the order’s number to whoever can.</p>}
    </Way>
    <div className="split">
      <div className="split__main">
        <Card title="Products" icon="products"><Table columns={[{ name: "Product" }, { name: "Code" }, { name: "How many", num: true, label: true }, { name: "Packed", num: true, label: true }, ...(a ? [{ name: "Each", num: true, label: true }, { name: "Together", num: true }] : [])]} rows={o.items.map((i, x) => ({ key: String(x), cells: [<>{i.name}{i.kind && i.kind !== i.name && <small> {i.kind}</small>}</>, i.code ?? "–", i.quantity === null ? "–" : n(i.quantity), i.packed === null ? "–" : n(i.packed), ...(a ? [sum(i.each), sum(i.total)] : [])] }))} /></Card>
        {a && <Card title="Money" icon="money"><Facts list={[["Products", sum(a.items)], ["Delivery", sum(a.delivery)], ["Discount", a.discount ? <>{sum(a.discount)}{o.codes.length > 0 && ` (${o.codes.join(", ")})`}</> : null], ["Total", <strong key="t">{sum(a.total)}</strong>], ["Taxes in it", a.tax ? sum(a.tax) : null], ["Way to pay", o.ways.map(wayOf).join(", ")], ["Received", sum(a.paid)], ["Paid back", a.refunded ? sum(a.refunded) : null]]} /></Card>}
      </div>
      <div className="split__side">
        <Card title="Customer" icon="customers"><Facts list={[["Name", o.name], ["Phone", o.phone && <a href={`tel:${o.phone.replace(/[^+\d]/g, "")}`}>{o.phone}</a>], ["Email", o.email && <a href={`mailto:${encodeURIComponent(o.email)}`}>{o.email}</a>]]} /></Card>
        <Card title="Where it goes" icon="delivery"><Facts list={[["How", o.choices.map((c) => <div key={c.name}>{c.name}</div>)], ["Address", <>{o.address.map((l, i) => <div key={i}>{l}</div>)}{o.country && <div>{countryOf(o.country)}</div>}</>]]} /></Card>
      </div>
    </div>
    <p className="soft">This is the order as Medusa has it now. Looking at it here changes nothing.</p>
  </>
}

const Days: Inside = async ({ shop, asked, link }) => {
  const days = wish.days(asked("days")), { days: list, all } = await countsOf(shop, days), sums = new Map<string, { orders: number; amount: number; cancelled: number }>()
  for (const d of list) { const s = sums.get(d.currency) ?? { orders: 0, amount: 0, cancelled: 0 }; sums.set(d.currency, { orders: s.orders + d.orders, amount: s.amount + (d.amount ?? 0), cancelled: s.cancelled + d.cancelled }) }
  const columns: Column[] = [{ name: "Day" }, { name: "Orders", num: true, label: true }, { name: "Cancelled", num: true, label: true }, ...(shop.money ? [{ name: "Ordered for", num: true }] : [])]
  return <><Pick label="Days" list={PERIODS.map((d) => ({ name: `${d} days`, to: link({ see: "days", days: d }), now: d === days }))} />
    {!all && <p role="alert" className="desk-bad">There are more orders in this time than can be counted at once. These are only the newest. Choose fewer days.</p>}
    {list.length === 0 ? <p className="work-none">No orders in this time.</p> : [...sums].map(([c, s]) => <section key={c} className="panel"><h2>{sums.size > 1 ? `In ${c.toUpperCase()}` : `Last ${days} days`}</h2>
      <Tiles list={[...(shop.money ? [{ name: "Ordered for", value: price(s.amount, c) }] : []), { name: "Orders", value: n(s.orders) }, ...(shop.money ? [{ name: "An order on average", value: s.orders ? price(s.amount / s.orders, c) : "–" }] : []), { name: "Cancelled", value: n(s.cancelled) }]} />
      <Columns title={`${shop.money ? "Ordered for" : "Orders"}, ${days > 100 ? "month by month" : "day by day"}`} list={inTime(days, new Map(list.filter((d) => d.currency === c).map((d) => [d.day, d.amount ?? d.orders])), (x) => (shop.money ? price(x, c) : n(x)))} />
      <details><summary>The same as a table</summary><Table columns={columns} rows={list.filter((d) => d.currency === c).map((d) => ({ key: d.day, cells: [dayName(d.day, true), n(d.orders), n(d.cancelled), ...(shop.money ? [price(d.amount, c)] : [])] }))} /></details></section>)}
    <p className="soft">What customers ordered, delivery included, whether or not they have paid. Cancelled orders are left out and money paid back is not taken off. The books are in ERPNext. A day is a day in UTC.</p></>
}

export const OrdersPage = (props: AdminViewServerProps) => frame(props, "orders", "Orders", (x) => (x.asked("order") ? Order : x.asked("see") === "days" ? Days : Orders)(x))

const PEOPLE = 50
export const CustomersPage = (props: AdminViewServerProps) => frame(props, "customers", "Customers", async ({ shop, asked, link }) => {
  await noted(props.initPageResult.req, { shop: shop.id, what: "customers" })
  const page = wish.page(asked("page")), { customers, all, orders } = await customersOf(shop), shown = customers.slice((page - 1) * PEOPLE, page * PEOPLE), again = customers.filter((c) => c.orders > 1).length
  return <>{!all && <p>From the newest {n(orders)} orders. Older ones are not counted.</p>}
    {shown.length === 0 ? <p className="work-none">No customers here yet.</p> : <>
      <Tiles list={[{ name: "Customers", value: n(customers.length) }, { name: "Ordered more than once", value: n(again), more: `${Math.round((again / customers.length) * 100)}% of them` }]} />
      <Table columns={[{ name: "Name" }, { name: "Email" }, { name: "Orders", num: true, label: true }, { name: "Last order (UTC)" }]} rows={shown.map((c) => ({ key: c.email, cells: [c.name ?? "–", <a key="e" href={`mailto:${encodeURIComponent(c.email)}`}>{c.email}</a>, n(c.orders), <time key="t" dateTime={c.last}>{time(c.last)}</time>] }))} /></>}
    <On list={[["Earlier", page > 1 && link({ page: page - 1 })], ["More", page * PEOPLE < customers.length && link({ page: page + 1 })]]} />
    <p className="soft">People who ordered in this shop, by email. What somebody bought from another brand never shows here. An order is no permission to send adverts: the newsletter has its own list of people who said yes.</p></>
}, "customers.see")

const SOLD: Record<string, [string, Tone]> = { published: ["On sale", "on"], draft: ["Not on sale yet", "off"], proposed: ["Waits for a yes", "part"], rejected: ["Turned down", "bad"] }
const Selling = ({ p }: { p: Goods }) => <Badge tone={SOLD[p.status]?.[1] ?? "off"}>{SOLD[p.status]?.[0] ?? p.status}</Badge>
const prices = (p: Goods) => { const all = Object.entries(p.prices); return all.length ? all.map(([c, x]) => <div key={c}>{price(x.from, c)}{x.to > x.from && ` to ${price(x.to, c)}`}</div>) : "–" }
const stockOf = (p: Goods) => (p.stock === null ? "Not counted" : n(p.stock))
const Shot = ({ src }: { src?: string }) => (src ? <img src={src} alt="" loading="lazy" referrerPolicy="no-referrer" /> : <span className="shot-none"><Glyph name="pictures" /></span>)
/** How much of what a product page needs is there. */
const Score = ({ p }: { p: Goods }) => { const { good, of } = scoreOf(p.facts); return <span className="score"><meter min={0} max={of} low={of * 0.5} high={of * 0.9} optimum={of} value={good} aria-hidden="true" /> {good} of {of}</span> }
const Products: Inside = async ({ shop, asked, link }) => {
  const q = asked("q")?.slice(0, 100), { products, page, more } = await productsOf(shop, { page: wish.page(asked("page")), q })
  return <><form className="ask" action="/admin/shop-products" role="search"><input type="hidden" name="shop" value={shop.key} /><label>Name or code<input name="q" defaultValue={q} size={28} /></label><button>Search</button>{q && <a className="desk-act" href={link()}>Show all</a>}</form>
    {products.length === 0 ? <p className="work-none">{q || page > 1 ? "No product fits." : "This shop has no products in Medusa yet."}</p> : <Table columns={[{ name: "Product" }, { name: "State" }, { name: "Its page", label: true }, { name: "In stock", num: true, label: true }, { name: "Price for one", num: true }]} rows={products.map((p) => ({ key: p.id, cells: [
      <span key="p" className="goods"><Shot src={p.pictures[0]} /><span><a href={link({ product: p.id })}>{p.title}</a><small>{[p.brand, p.code, p.kinds > 1 && `${n(p.kinds)} versions`].filter(Boolean).join(" · ")}</small></span></span>,
      <Selling key="s" p={p} />, <Score key="f" p={p} />, <span key="n" className={p.stock === 0 ? "warn" : undefined}>{stockOf(p)}</span>, prices(p)] }))} />}
    <On list={[["Earlier", page > 1 && link({ q, page: page - 1 })], ["More", more && link({ q, page: page + 1 })]]} />
    <p className="soft">“Its page” counts the parts that a good product page needs. Open a product to see which are missing. Names and texts come from the PIM, prices and stock from ERPNext: change them there. Sale prices don't show here.</p></>
}

const STATE: Record<State, [string, Tone]> = { there: ["There", "on"], thin: ["Could be better", "part"], missing: ["Missing", "bad"] }
const Mark = ({ state, needed }: { state: State; needed: boolean }) => <Badge tone={state === "missing" && !needed ? "off" : STATE[state][1]}>{STATE[state][0]}</Badge>
const Product: Inside = async ({ shop, asked, link, props }) => {
  const p = await productOf(shop, asked("product")!), back = <Back to={link()}>All products</Back>
  if (!p) return <>{back}<p role="alert">There is no such product in this shop.</p></>
  const { good, of } = scoreOf(p.facts), record = await recordOf(props.initPageResult.req.payload, shop.id, false) as Record<string, any> | undefined, country = record?.checkoutCountries?.[0] ?? record?.shipsFrom ?? record?.priceCountry
  const see = record && !record.closed && country && p.handle && p.status === "published" ? `${record.publicOrigin}${record.publicPath ?? ""}/${country}/${record.defaultLanguage}/products/${encodeURIComponent(p.handle)}` : null
  return <>{back}
    <header className="work-head"><h2>{p.title}</h2><Selling p={p} />{see && <a className="desk-act" href={see} target="_blank" rel="noopener">See it in the shop <Glyph name="link" size={15} /></a>}</header>
    <div className="split">
      <div className="split__side">
        <section className="panel"><div className="shots">{p.pictures.length ? p.pictures.slice(0, 6).map((src) => <Shot key={src} src={src} />) : <Shot />}</div>
          <Facts list={[["Brand", p.brand], ["Number", p.code], ["Price for one", prices(p)], ["In stock", stockOf(p)], ["Versions", p.kinds > 1 ? n(p.kinds) : null]]} /></section>
      </div>
      <div className="split__main"><section className="panel"><h2>What its page needs</h2>
        <p><b>{good} of {of}</b> needed parts are there. {good === of ? "The page is complete. The rest makes it better." : "The shop leaves a missing part out: it never fills one in with an example."}</p>
        {FACTS.some((f) => f.bridge && p.facts[f.id]!.state === "missing") && <p className="soft">* Is it there already? Then the Commerce Bridge doesn’t send it yet: ask that team before you type it again.</p>}
        {GROUPS.map((g) => <div key={g} className="needs"><h3>{g}</h3><ul>{FACTS.filter((f) => f.group === g).map((f) => { const x = p.facts[f.id]!; return <li key={f.id}><span><b>{f.name}</b>{!f.needed && <small> Good to have</small>}{x.state !== "there" && <small className="needs__do">{x.say && `${x.say} `}{f.who}. Where: {f.from}.{f.bridge && x.state === "missing" && " *"}</small>}</span><Mark state={x.state} needed={f.needed} /></li> })}</ul></div>)}
      </section></div>
    </div>
    <p className="soft">Read from Medusa just now. Nothing can be changed here: a text goes in the PIM, a price in ERPNext, and it shows here once the Bridge has sent it.</p></>
}

/** The same for all products: where the most work is, and whose. */
const Pages: Inside = async ({ shop, asked, link }) => {
  const { all, count } = await pageFactsOf(shop), facts = all.map((p) => p.facts), one = FACTS.find((f) => f.id === asked("part"))
  if (!all.length) return <p className="work-none">This shop has no products on sale in Medusa yet.</p>
  if (one) {
    const lack = all.filter((p) => p.facts[one.id]!.state !== "there"), page = wish.page(asked("page")), shown = lack.slice((page - 1) * PEOPLE, page * PEOPLE)
    return <><Back to={link({ see: "pages" })}>What their pages lack</Back>
      <header className="work-head"><h2>{one.name}</h2><span className="soft">{lack.length ? `${n(lack.length)} of ${n(all.length)} products lack it or need it better` : `All ${n(all.length)} products have it`}</span></header>
      <p>Who fills it in: {one.who}. Where: {one.from}.{one.bridge && lack.length === all.length && " Not one product has it. Perhaps the Commerce Bridge doesn’t send it yet: ask its team before anybody types."}</p>
      {shown.length > 0 && <Table columns={[{ name: "Product" }, { name: "What to do" }, { name: "State" }]} rows={shown.map((p) => { const x = p.facts[one.id]!; return { key: p.id, cells: [<span key="p" className="goods"><Shot src={p.pictures[0]} /><span><a href={link({ product: p.id })}>{p.title}</a>{p.code && <small>{p.code}</small>}</span></span>, x.say ?? "Fill it in.", <Mark key="m" state={x.state} needed={one.needed} />] } })} />}
      <On list={[["Earlier", page > 1 && link({ see: "pages", part: one.id, page: page - 1 })], ["More", page * PEOPLE < lack.length && link({ see: "pages", part: one.id, page: page + 1 })]]} /></>
  }
  const lines = sumOf(facts), scores = facts.map(scoreOf), good = scores.reduce((sum, x) => sum + x.good, 0), table = (needed: boolean) => <Table columns={[{ name: "Part of the page" }, { name: "Who fills it in", label: true }, { name: "Where", label: true }, { name: "Products that have it", num: true }]} rows={lines.filter((l) => l.fact.needed === needed).map((l) => ({ key: l.fact.id, cells: [
    <span key="n"><a href={link({ see: "pages", part: l.fact.id })}>{l.fact.name}</a>{l.there + l.thin === 0 && l.fact.bridge && " *"}{l.thin > 0 && <small>{l.thin === 1 ? "1 could be better" : `${n(l.thin)} could be better`}</small>}</span>,
    l.fact.who, l.fact.from, <span key="c" className="score"><meter min={0} max={l.all} low={l.all * 0.5} high={l.all * 0.9} optimum={l.all} value={l.there} aria-hidden="true" /> {n(l.there)} of {n(l.all)}</span>] }))} />
  return <><Tiles list={[{ name: "Products on sale", value: n(count), more: count > all.length ? `The newest ${n(all.length)} were looked at` : undefined }, { name: "Complete pages", value: n(scores.filter((x) => x.good === x.of).length), more: `${Math.round((good / (all.length * scores[0]!.of)) * 100)}% of all needed parts are there` },
      ...leftFor(facts).map(({ who, left }) => ({ name: `Left for ${who}`, value: n(left), more: "Needed parts to fill in or improve" }))]} />
    <Card title="Give each team its list"><p>One line for every part that is missing or could be better, with the product’s number, what to do, who does it and where.{count > all.length && ` It holds the newest ${n(all.length)} products on sale, not all ${n(count)}.`}</p><nav className="work-on" aria-label="Download"><a className="desk-act" href={`/api/shops/${shop.id}/product-pages.csv`} download>Download the list (CSV)</a></nav></Card>
    {lines.some((l) => l.there + l.thin === 0 && l.fact.bridge) && <p>* Not one product has it. Perhaps the Commerce Bridge doesn’t send it yet: ask its team before anybody types.</p>}
    <div className="parts"><Card title="Needed on every page">{table(true)}</Card></div>
    <div className="parts"><Card title="Good to have">{table(false)}</Card></div>
    <p className="soft">What a customer needs to decide, taken from the design of the product page. Where most products lack something, it stands on top. Choose a part to see which products lack it. Looked at again every five minutes.</p></>
}
export const ProductsPage = (props: AdminViewServerProps) => frame(props, "shop-products", "Products", (x) => (x.asked("product") ? Product : x.asked("see") === "pages" ? Pages : Products)(x), "products.see")
