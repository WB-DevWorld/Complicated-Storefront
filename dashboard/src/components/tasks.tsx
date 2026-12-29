import Link from "next/link"
import type { Payload } from "payload"
import { Suspense } from "react"
import { may, sees, somewhere } from "../access"
import { requestJourney, TODO, wantJourney } from "../journeys"
import { connected, type Queue, queuesOf, Say, shopOf } from "../orders"
import { listOf, pulseOf } from "../requests"
import { waiting } from "../reviews"
import { NOT_REACHED, NotReached } from "../service"
import { erpnextOf } from "../want-lines"
import { type WantView, wantsOf } from "../wants"
import { KIND } from "./request-words"
import { lasting } from "./requests"
import { n } from "./work"

/**
 * What waits for this person, in every shop where they may do it: the first ones by name, each a link to the
 * work itself. Only what is somebody's turn here. What a person may not do doesn't show, and an empty list says so.
 */
type Job = { key: string; to: string; name: string; more?: string }
type User = { id?: unknown } | null | undefined
const FIRST = 3
const Group = ({ title, shop, all, link, list }: { title: string; /** Only when the person has several. */ shop?: string | null; all: string; /** Where the whole list is. */ link: string; list: Job[] }) => <section className="panel tasks__group">
  <h2>{title}</h2>{shop && <p className="soft">{shop}</p>}
  {list.length > 0 && <ol>{list.map((j) => <li key={j.key}><Link href={j.to}>{j.name}</Link>{j.more && <span className="soft">{j.more}</span>}</li>)}</ol>}
  <p><Link className="desk-act" href={link}>{all}</Link></p>
</section>
const page = (name: string, ask: Record<string, string>) => `/admin/${name}?${new URLSearchParams(ask)}`

export async function Tasks({ payload, user, shops }: { payload: Payload; user: User; shops: { id: number; key: string; name: string; /** Customers can find it, so it can have orders. */ open: boolean }[] }) {
  const several = shops.length > 1, answers = shops.filter((s) => may(user, s.id, "support.answer")), buys = shops.filter((s) => may(user, s.id, "wants.manage")), packs = connected() ? shops.filter((s) => s.open && sees(user, s.id, "orders.see")) : []
  let away = false
  /** While the back end is away the rest still shows. */
  const orNone = <T,>(list: Promise<T[]>) => list.catch((error: unknown): T[] => { if (!(error instanceof NotReached)) throw error; away = true; return [] })
  const [asked, back, decide, tell, looks] = await Promise.all([
    orNone(Promise.all(answers.map(async (s) => ({ s, ...await listOf(payload, user ?? null, s.id, {}), count: (await pulseOf(payload, user, s.id)).waiting })))),
    // Goods that somebody has to look out for, or that came and are not paid back yet.
    orNone(Promise.all(answers.map(async (s) => ({ s, list: (await listOf(payload, user ?? null, s.id, { view: "returns" })).list.filter((r) => r.state !== "waiting") })))),
    orNone(Promise.all(buys.map(async (s) => { const x = await wantsOf(payload, user, s.id, { view: "decide" }); return { s, ...x, /* ERPNext gets the others by itself. */ list: erpnextOf(s.key) ? x.list.filter((w) => w.outside) : x.list } }))),
    orNone(Promise.all(answers.map(async (s) => ({ s, ...await wantsOf(payload, user, s.id, { view: "tell" }) })))), waiting(payload, user as never),
  ])
  const wishes = (view: WantView, title: string, say: (x: string, one: boolean) => string) => (view === "tell" ? tell : decide).filter((x) => x.list.length).map(({ s, list, more }) => <Group key={`${view}${s.id}`} title={title} shop={several ? s.name : null} link={page("wants", { shop: s.key, view })} all={say(`${n(list.length)}${more ? "+" : ""}`, list.length === 1)}
    list={list.slice(0, FIRST).map((w) => ({ key: String(w.id), to: page("wants", { shop: s.key, view, want: String(w.id) }), name: w.title, more: view === "tell" ? wantJourney({ ...w, auto: false }).short : `${n(w.people)} ${w.people === 1 ? "customer" : "customers"}` }))} />)
  const here = [
    ...asked.filter((x) => x.list.length).map(({ s, list, count }) => <Group key={`q${s.id}`} title="Customers to answer" shop={several ? s.name : null} link={page("requests", { shop: s.key })} all={`${count === 1 ? "1 question waits" : `${n(count)} questions wait`} for an answer`}
      list={list.slice(0, FIRST).map((r) => ({ key: r.ref, to: page("requests", { shop: s.key, request: r.ref }), name: `${r.urgent ? "Urgent: " : ""}${requestJourney(r).short}`, more: [KIND[r.kind], r.ref, r.waits && `waits for ${lasting(Date.now() - Date.parse(r.waits))}`, r.who].filter(Boolean).join(", ") }))} />),
    ...wishes("tell", "Customers to tell that we can’t get it", (x, one) => `${x} ${one ? "product" : "products"} we can’t get`),
    ...wishes("decide", "Asked for: decide whether to buy", (x, one) => `${x} ${one ? "product" : "products"} you don't have`),
    ...back.filter((x) => x.list.length).map(({ s, list }) => <Group key={`r${s.id}`} title="Returns under way" shop={several ? s.name : null} link={page("requests", { shop: s.key, view: "returns" })} all={`${n(list.length)} ${list.length === 1 ? "return" : "returns"} under way`}
      list={list.slice(0, FIRST).map((r) => ({ key: r.ref, to: page("requests", { shop: s.key, view: "returns", request: r.ref }), name: requestJourney(r).short, more: r.order ? `${r.ref}, order ${r.order}` : r.ref }))} />),
    ...(looks && somewhere(user, "reviews.decide") ? [<Group key="reviews" title="Reviews to look at" link="/admin/collections/reviews?where[state][equals]=waiting" all={`${looks === 1 ? "1 review waits" : `${n(looks)} reviews wait`} for a look`} list={[]} />] : []),
  ]
  return <section className="tasks" aria-label="What waits for you">
    {away && <p role="alert">{NOT_REACHED}</p>}
    {here}
    {packs.length ? packs.map((s) => <Suspense key={s.id} fallback={<p className="soft" role="status">Looking for orders{several ? ` in ${s.name}` : ""}…</p>}><Packing payload={payload} user={user} shop={s} several={several} /></Suspense>)
      : here.length === 0 && !away && somewhere(user, ["support.answer", "wants.manage", "reviews.decide"]) && <p className="work-none">No customer waits for you now. New work shows here when you load this page again.</p>}
  </section>
}
const WORK: [Queue, string][] = [["pack", "Orders to pack"], ["send", "Orders to send or hand over"], ["money", "Payments to check"], ["look", "Orders that need a look"]]
/** Medusa may be slow or away. The rest of the page is there already, and this says so. */
async function Packing({ payload, user, shop, several }: { payload: Payload; user: User; shop: { id: number; key: string; name: string }; several: boolean }) {
  let q: Awaited<ReturnType<typeof queuesOf>>
  try { q = await queuesOf(await shopOf(payload, user, shop.id)) } catch (error) {
    if (!(error instanceof Say)) throw error
    return <p className="desk-shop__note">Orders{several ? ` of ${shop.name}` : ""} can’t be read now. {error.message}</p>
  }
  const some = WORK.filter(([w]) => q[w].length)
  return some.length ? some.map(([w, title]) => <Group key={w} title={title} shop={several ? shop.name : null} link={page("orders", { shop: shop.key, do: w })} all={`${n(q[w].length)}${q.all ? "" : "+"} under “${TODO[w]}”`}
    list={q[w].slice(0, FIRST).map((o) => ({ key: o.id, to: page("orders", { shop: shop.key, do: w, order: o.id }), name: `Order #${o.number ?? "?"}`, more: [o.choices[0], `ordered ${lasting(Date.now() - Date.parse(o.at))} ago`].filter(Boolean).join(", ") }))} />)
    : <p className="work-none">No order{several ? ` of ${shop.name}` : ""} waits to be packed, checked or handed over.</p>
}
