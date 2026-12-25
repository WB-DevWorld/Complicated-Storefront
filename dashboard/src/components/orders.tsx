import { DefaultTemplate } from "@payloadcms/next/templates"
import type { AdminViewServerProps } from "payload"
import { countries } from "countries-list"
import { money } from "@/lib/money"
import { runs } from "../access"
import { countsOf, customersOf, noted, orderOf, ordersOf, PAID, PERIODS, productsOf, Say, SENT, type Shop, shopOf, shopsWithOrders, STATES, wish } from "../orders"

/** A shop's orders, customers and products, as Medusa has them at this moment. Nothing can be changed here. */
const price = (amount: number | null, currency: string) => { try { return amount === null ? "–" : money(amount, currency, "en") } catch { return "–" } }
const time = (at: string) => new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "UTC" }).format(new Date(at))
const n = (x: number) => x.toLocaleString("en")
const countryOf = (c: string) => countries[c.toUpperCase() as keyof typeof countries]?.name ?? c.toUpperCase()

const STYLE = `.orders { display: grid; gap: 24px; max-width: 70rem; padding-bottom: 60px } .orders > *, .orders section { min-width: 0 } .orders p, .orders h1, .orders h2, .orders dl, .orders dd { margin: 0 } .orders h2 { font-size: 18px; padding-bottom: 8px }
.orders nav { display: flex; flex-wrap: wrap; gap: 8px 16px } .orders nav a[aria-current] { font-weight: 600; text-decoration: none } .orders .soft { color: var(--theme-elevation-650) }
.orders form { display: flex; flex-wrap: wrap; gap: 8px; align-items: end } .orders label { display: grid; gap: 4px; font-size: 13px } .orders input, .orders select { font: inherit; font-size: 16px; padding: 7px 10px; min-height: 40px; border: 1px solid var(--theme-elevation-250); border-radius: 6px; background: var(--sheet); color: inherit } .orders form button { font: inherit; font-weight: 600; min-height: 40px; padding: 7px 14px; border: 1px solid var(--theme-elevation-250); border-radius: 6px; background: var(--sheet); color: inherit; cursor: pointer }
.orders table { border-collapse: collapse; width: 100% } .orders th, .orders td { text-align: left; font-weight: 400; vertical-align: top; padding: 8px 14px 8px 0; border-bottom: 1px solid var(--theme-elevation-100); overflow-wrap: anywhere } .orders thead th { color: var(--theme-elevation-650) } .orders .num { text-align: right; font-variant-numeric: tabular-nums; white-space: nowrap }
.orders-parts { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 18rem), 1fr)); gap: 24px } .orders-parts dl { display: grid; grid-template-columns: auto 1fr; gap: 6px 16px } .orders-parts dd { overflow-wrap: anywhere }
@media (max-width: 700px) { .orders thead { display: none } .orders tr { display: block; padding: 10px 0; border-bottom: 1px solid var(--theme-elevation-150) } .orders tbody th, .orders tbody td, .orders .num { display: flex; justify-content: space-between; gap: 16px; text-align: right; white-space: normal; padding: 3px 0; border: 0 } .orders tbody th::before, .orders tbody td::before { content: attr(data-is); color: var(--theme-elevation-650); text-align: left; flex: none } .orders nav a { padding: 6px 0 } }`

type Column = [name: string, number?: boolean]
/** On a phone each line becomes a small card, with the column's name beside each value. */
function Table({ columns, rows }: { columns: Column[]; rows: { key: string; cells: React.ReactNode[] }[] }) {
  return <table><thead><tr>{columns.map(([c, num]) => <th key={c} scope="col" className={num ? "num" : undefined}>{c}</th>)}</tr></thead>
    <tbody>{rows.map((r) => <tr key={r.key}>{r.cells.map((c, i) => { const [name, num] = columns[i]!, more = { "data-is": name, className: num ? "num" : undefined }; return i ? <td key={name} {...more}><span>{c}</span></td> : <th key={name} scope="row" {...more}><span>{c}</span></th> })}</tr>)}</tbody></table>
}
const Facts = ({ title, list }: { title: string; list: [string, React.ReactNode][] }) => <section><h2>{title}</h2><dl>{list.filter(([, x]) => x !== null && x !== "").map(([k, x]) => <div key={k} style={{ display: "contents" }}><dt className="soft">{k}</dt><dd>{x}</dd></div>)}</dl></section>

type Asked = (name: string) => string | undefined
type Link = (more?: Record<string, string | number | undefined>, page?: string) => string
type Inside = (x: { shop: Shop; asked: Asked; link: Link; props: AdminViewServerProps }) => Promise<React.ReactNode>
const PAGES: [string, string][] = [["orders", "Orders"], ["customers", "Customers"], ["shop-products", "Products"]]
async function frame(props: AdminViewServerProps, page: string, title: string, inside: Inside) {
  const { initPageResult: { req, permissions, visibleEntities, locale }, params, searchParams } = props, { payload, user } = req
  const asked: Asked = (name) => String([searchParams?.[name]].flat()[0] ?? "").trim() || undefined
  // The person's own shops and no other. shopOf() asks again for the one that is shown.
  const shops = await shopsWithOrders(payload, user), mine = shops.find((s) => s.key === asked("shop")) ?? shops[0]
  const link: Link = (more = {}, to = page) => `/admin/${to}?${new URLSearchParams(Object.entries({ shop: mine?.key, ...more }).flatMap(([k, v]) => (v === undefined || v === "" ? [] : [[k, String(v)]])))}`
  let content: React.ReactNode
  try { content = mine ? await inside({ shop: await shopOf(payload, user, mine.id), asked, link, props }) : <p>You look after no shop's orders. Ask the platform owner or the brand's owner.</p> } catch (error) {
    if (!(error instanceof Say)) throw error
    content = <p role="alert">{error.message}</p>
  }
  return <DefaultTemplate i18n={req.i18n} locale={locale} params={params} payload={payload} permissions={permissions} req={req} searchParams={searchParams} user={user ?? undefined} visibleEntities={visibleEntities}>
    <div className="gutter--left gutter--right orders"><style>{STYLE}</style><h1>{title}{mine && ` of ${mine.name}`}</h1>
      {mine && <div style={{ display: "grid", gap: 12 }}>
        {shops.length > 1 && <nav aria-label="Shop">{shops.map((s) => <a key={s.key} href={link({ shop: s.key })} aria-current={s === mine ? "true" : undefined}>{s.name}</a>)}</nav>}
        <nav aria-label="What to see">{PAGES.map(([to, name]) => <a key={to} href={link({}, to)} aria-current={to === page && !asked("see") ? "page" : undefined}>{name}</a>)}<a href={link({ see: "days" }, "orders")} aria-current={asked("see") === "days" ? "page" : undefined}>Day by day</a></nav>
      </div>}
      {content}
    </div></DefaultTemplate>
}

const Orders: Inside = async ({ shop, asked, link, props }) => {
  const typed = asked("number"), number = wish.number(typed), status = wish.status(asked("status")), before = wish.before(asked("before")), user = props.initPageResult.req.user
  const wrong = typed && !number, { orders, older } = wrong ? { orders: [], older: null } : await ordersOf(shop, { number, status, before })
  return <>
    <form action="/admin/orders"><input type="hidden" name="shop" value={shop.key} />
      <label>Order number<input name="number" inputMode="numeric" defaultValue={typed} size={10} /></label>
      <label>Status<select name="status" defaultValue={status ?? ""}><option value="">All</option>{Object.entries(STATES).map(([v, name]) => <option key={v} value={v}>{name}</option>)}</select></label>
      <button>Show</button></form>
    {wrong ? <p role="alert">An order number has only digits.</p> : orders.length === 0 ? <p>{older ? `Not among the orders looked at so far.` : number || status || before ? "No order fits." : "No orders yet."}</p>
      : <Table columns={[["Order"], ["Time"], ["Customer"], ["Status"], ["Payment"], ["Delivery"], ["Total", true]]} rows={orders.map((o) => ({ key: o.id, cells: [<a key="o" href={link({ order: o.id })}>#{o.number ?? "?"}</a>, time(o.at), o.name ?? o.email ?? "–", STATES[o.status] ?? o.status, PAID[o.payment] ?? o.payment, SENT[o.delivery] ?? o.delivery, price(o.total, o.currency)] }))} />}
    {(before || older) && <nav aria-label="Pages">{before && <a href={link({ status, number: typed })}>Newest</a>}{older && <a href={link({ status, number: typed, before: older })}>Older orders</a>}</nav>}
    {runs(user, shop.id) && <section><h2>Download</h2><nav aria-label="Download">{PERIODS.map((d) => <a key={d} href={`/api/shops/${shop.id}/orders.csv?days=${d}`} download>Last {d} days (CSV)</a>)}</nav><p className="soft">The file holds customers' names, emails and phone numbers. Keep it safe, and delete it when you are done.</p></section>}
    <p className="soft">Times are in UTC. To send, cancel or pay back an order, ask whoever works in Medusa: it can't be done here.</p>
  </>
}

const Order: Inside = async ({ shop, asked, link, props }) => {
  const o = await orderOf(shop, asked("order")!), back = <nav aria-label="Back"><a href={link()}>All orders</a></nav>
  if (!o) return <>{back}<p role="alert">There is no such order in this shop.</p></>
  await noted(props.initPageResult.req, { shop: shop.id, what: "order", order: o.id })
  const { amounts: a } = o, sum = (x: number | null) => price(x, o.currency)
  return <>{back}
    <h2 style={{ fontSize: 22 }}>Order #{o.number ?? "?"}</h2>
    {!o.marked && <p role="note">This order doesn't say in which shop it was made. {shop.shared ? "Several shops use this sales channel, so only the platform owner sees it." : "It shows here because of its sales channel."}</p>}
    <div className="orders-parts">
      <Facts title="State" list={[["Made", `${time(o.at)} UTC`], ["Status", STATES[o.status] ?? o.status], ["Payment", PAID[o.payment] ?? o.payment], ["Delivery", SENT[o.delivery] ?? o.delivery]]} />
      <Facts title="Customer" list={[["Name", o.name], ["Email", o.email && <a href={`mailto:${encodeURIComponent(o.email)}`}>{o.email}</a>], ["Phone", o.phone && <a href={`tel:${o.phone.replace(/[^+\d]/g, "")}`}>{o.phone}</a>]]} />
      <Facts title="Where it goes" list={[["How", o.choices.map((c) => <div key={c.name}>{c.name}</div>)], ["Address", <>{o.address.map((l, i) => <div key={i}>{l}</div>)}{o.country && <div>{countryOf(o.country)}</div>}</>]]} />
      <Facts title="Money" list={[["Products", sum(a.items)], ["Delivery", sum(a.delivery)], ["Discount", a.discount ? <>{sum(a.discount)}{o.codes.length > 0 && ` (${o.codes.join(", ")})`}</> : null], ["Total", <strong key="t">{sum(a.total)}</strong>], ["Taxes in it", a.tax ? sum(a.tax) : null], ["Way to pay", o.ways.join(", ")], ["Received", sum(a.paid)], ["Paid back", a.refunded ? sum(a.refunded) : null]]} />
    </div>
    <section><h2>Products</h2><Table columns={[["Product"], ["Code"], ["How many", true], ["Packed", true], ["Each", true], ["Together", true]]} rows={o.items.map((i, x) => ({ key: String(x), cells: [<>{i.name}{i.kind && i.kind !== i.name && <span className="soft"> {i.kind}</span>}</>, i.code ?? "–", i.quantity === null ? "–" : n(i.quantity), i.packed === null ? "–" : n(i.packed), sum(i.each), sum(i.total)] }))} /></section>
    <p className="soft">This is the order as Medusa has it now. Sending, cancelling and paying back are done in Medusa.</p>
  </>
}

const Days: Inside = async ({ shop, asked, link }) => {
  const days = wish.days(asked("days")), { days: list, all } = await countsOf(shop, days), sums = new Map<string, { orders: number; amount: number; cancelled: number }>()
  for (const d of list) { const s = sums.get(d.currency) ?? { orders: 0, amount: 0, cancelled: 0 }; sums.set(d.currency, { orders: s.orders + d.orders, amount: s.amount + d.amount, cancelled: s.cancelled + d.cancelled }) }
  const columns = (first: string): Column[] => [[first], ["Orders", true], ["Ordered for", true], ["Cancelled", true]], line = (c: string, x: { orders: number; amount: number; cancelled: number }) => [n(x.orders), price(x.amount, c), n(x.cancelled)]
  return <><nav aria-label="Days">{PERIODS.map((d) => <a key={d} href={link({ see: "days", days: d })} aria-current={d === days ? "true" : undefined}>Last {d} days</a>)}</nav>
    {!all && <p role="alert">There are more orders in this time than can be counted at once. These are only the newest. Choose fewer days.</p>}
    {list.length === 0 ? <p>No orders in this time.</p> : <><section><h2>Together</h2><Table columns={columns("Currency")} rows={[...sums].map(([c, s]) => ({ key: c, cells: [c.toUpperCase(), ...line(c, s)] }))} /></section>
      <section><h2>Each day</h2><Table columns={columns("Day")} rows={list.map((d) => ({ key: d.day + d.currency, cells: [d.day, ...line(d.currency, d)] }))} /></section></>}
    <p className="soft">What customers ordered, delivery included, whether or not they have paid. Cancelled orders are left out and money paid back is not taken off. The books are in ERPNext. A day is a day in UTC.</p></>
}

export const OrdersPage = (props: AdminViewServerProps) => frame(props, "orders", "Orders", (x) => (x.asked("order") ? Order : x.asked("see") === "days" ? Days : Orders)(x))

const PEOPLE = 50
export const CustomersPage = (props: AdminViewServerProps) => frame(props, "customers", "Customers", async ({ shop, asked, link }) => {
  await noted(props.initPageResult.req, { shop: shop.id, what: "customers" })
  const page = wish.page(asked("page")), { customers, all, orders } = await customersOf(shop), shown = customers.slice((page - 1) * PEOPLE, page * PEOPLE)
  return <>{!all && <p>From the newest {n(orders)} orders. Older ones are not counted.</p>}
    {shown.length === 0 ? <p>No customers here yet.</p> : <Table columns={[["Name"], ["Email"], ["Orders", true], ["Last order"]]} rows={shown.map((c) => ({ key: c.email, cells: [c.name ?? "–", c.email, n(c.orders), time(c.last)] }))} />}
    {customers.length > PEOPLE && <nav aria-label="Pages">{page > 1 && <a href={link({ page: page - 1 })}>Earlier</a>}{page * PEOPLE < customers.length && <a href={link({ page: page + 1 })}>More</a>}</nav>}
    <p className="soft">People who ordered in this shop, by email. What somebody bought from another brand never shows here. An order is no permission to send adverts: the newsletter has its own list of people who said yes.</p></>
})

const SOLD: Record<string, string> = { published: "On sale", draft: "Not on sale yet", proposed: "Waits for a yes", rejected: "Turned down" }
export const ProductsPage = (props: AdminViewServerProps) => frame(props, "shop-products", "Products", async ({ shop, asked, link }) => {
  const q = asked("q")?.slice(0, 100), { products, page, more } = await productsOf(shop, { page: wish.page(asked("page")), q })
  return <><form action="/admin/shop-products"><input type="hidden" name="shop" value={shop.key} /><label>Name or code<input name="q" defaultValue={q} /></label><button>Search</button></form>
    {products.length === 0 ? <p>{q || page > 1 ? "No product fits." : "This shop has no products in Medusa yet."}</p> : <Table columns={[["Product"], ["State"], ["Kinds", true], ["Price for one", true], ["In stock", true]]} rows={products.map((p) => ({ key: p.id, cells: [p.title, SOLD[p.status] ?? p.status, n(p.kinds), Object.entries(p.prices).map(([c, x]) => <div key={c}>{price(x.from, c)}{x.to > x.from && ` to ${price(x.to, c)}`}</div>), p.stock === null ? "Not counted" : n(p.stock)] }))} />}
    {(page > 1 || more) && <nav aria-label="Pages">{page > 1 && <a href={link({ q, page: page - 1 })}>Earlier</a>}{more && <a href={link({ q, page: page + 1 })}>More</a>}</nav>}
    <p className="soft">Names and texts come from the PIM, prices and stock from ERPNext. Change them there. Sale prices and prices for larger quantities don't show here.</p></>
})
