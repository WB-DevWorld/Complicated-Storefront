import type { AdminViewServerProps } from "payload"
import { redirect } from "next/navigation"
import { may } from "../access"
import { requestJourney } from "../journeys"
import { deskShops, listOf, nextRequest, pulseOf, standsNow, type Request, requestOf, type View, VIEWS } from "../requests"
import { NotReached } from "../service"
import { stepLink } from "../todo"
import { Answer, Button, Decide, Give, Stage } from "./request-actions"
import { BUYER, CHANNEL, KIND, MISSING_WORDS, STEP_WORDS, TOPIC } from "./request-words"
import { Trade, Trades } from "./trade"
import { Receipt, Way } from "./way"
import { Badge, Card, Facts, n, Pick, PickShop, Table, Tiles, type Tone, Work } from "./work"

/** What customers of a shop ask, and answering them. The server's side is requests.ts, which asks for the permission again and writes down who looked. */
const time = (at: string) => new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "UTC" }).format(new Date(at))
/** "3 hours", as somebody would say it. */
export function lasting(ms: number) {
  const minutes = Math.max(0, Math.round(ms / 60_000)), [count, unit] = minutes < 60 ? [minutes, "minute"] : minutes < 48 * 60 ? [Math.round(minutes / 60), "hour"] : [Math.round(minutes / 1440), "day"]
  return `${n(count as number)} ${unit}${count === 1 ? "" : "s"}`
}
const STATE: Record<Request["state"], [Tone, string]> = { waiting: ["part", "Waiting for us"], answered: ["on", "Answered"], closed: ["off", "Closed"] }
const State = ({ of }: { of: Request["state"] }) => <Badge tone={STATE[of][0]}>{STATE[of][1]}</Badge>
const about = (r: { kind: Request["kind"]; topic: Request["topic"]; product: string | null; order: string | null }) => [r.kind === "question" ? TOPIC[r.topic] : KIND[r.kind], r.product, r.order && `order ${r.order}`].filter(Boolean).join(", ")

/** Without an answer from the back end the page says so. A way on to another page is no fault. */
export const RequestsPage = (props: AdminViewServerProps) => show(props).catch((error: unknown) => {
  if (!(error instanceof NotReached)) throw error
  return <Work props={props} title="Customers' questions"><p role="alert">{error.message}</p></Work>
})
async function show(props: AdminViewServerProps) {
  const { initPageResult: { req }, searchParams } = props, { payload, user } = req, asked = (name: string) => String([searchParams?.[name]].flat()[0] ?? "").trim() || undefined
  // The person's own shops and no other.
  const shops = await deskShops(payload, user), shop = shops.find((s) => s.key === asked("shop")) ?? shops[0], find = asked("find")?.slice(0, 120), ref = asked("request"), trade = asked("trade")
  if (!shop) return <Work props={props} title="Customers' questions"><p>You don't answer customers in any shop. Ask the person who runs yours.</p></Work>
  const link = (more: Record<string, string | number | undefined> = {}) => `/admin/requests?${new URLSearchParams(Object.entries({ shop: shop.key, ...more }).flatMap(([k, v]) => (v === undefined || v === "" ? [] : [[k, String(v)]])))}`
  const view = asked("view"), now: View = view && Object.hasOwn(VIEWS, view) ? view as View : "waiting", page = /^[1-9]\d{0,3}$/.test(asked("page") ?? "") ? Number(asked("page")) : 1, hours = shop.support?.answerHours
  // The list the person came from, just as it was, goes along to each question and back.
  const list_ = { view: now === "waiting" ? undefined : now, find, page: page > 1 ? page : undefined }, after = asked("after")?.toUpperCase()
  // Something is finished, or skipped: on to the next one, without a way through the list.
  if (after && !ref) { const next = await nextRequest(payload, user, shop.id, after, now); redirect(link({ ...list_, request: next ?? after, after })) }
  if (ref) return <Work props={props} title={`Customers' questions of ${shop.name}`}><p className="work-back"><a href={link(list_)}>← Back to “{find ? `Found: ${find}` : VIEWS[now]}”</a></p>{await one()}</Work>
  if (trade) return <Work props={props} title={`Customers' questions of ${shop.name}`}><p className="work-back"><a href={link(list_)}>← Back to the list</a></p><Trade req={req} shop={shop.id} id={trade} back={link(list_)} /></Work>

  const [{ list, more }, pulse] = await Promise.all([listOf(payload, user, shop.id, { view: now, find, page }), pulseOf(payload, user, shop.id, hours)])
  return <Work props={props} title={`Customers' questions of ${shop.name}`}>
    {shops.length > 1 && <div className="work-picks"><PickShop shops={shops} now={shop.key} page="/admin/requests" link={(key) => link({ shop: key })} /></div>}
    {!(shop.support?.on && shop.support.list) && <p role="note">This shop doesn't keep new messages here yet. {may(user, shop.id, "shop.edit") ? <a href={stepLink(shop.id, { tab: "help" })}>Switch it on under Help, in the shop’s settings</a> : "Whoever changes this shop’s settings can switch it on, under Help"}.</p>}
    <Tiles list={[{ name: "Waiting for us", value: n(pulse.waiting) }, ...(pulse.late === null ? [] : [{ name: `Longer than the ${hours} hours we promise`, value: <span className={pulse.late ? "desk-bad" : undefined}>{n(pulse.late)}</span> }]),
      { name: "Usual time to a first answer", value: pulse.middle === null ? "–" : lasting(pulse.middle * 1000), more: pulse.answered ? `Half of ${n(pulse.answered)} got one sooner, in the last 30 days` : "Nothing answered in the last 30 days" },
      { name: "Said it helped", value: pulse.rated ? `${Math.round((pulse.yes / pulse.rated) * 100)}%` : "–", more: pulse.rated ? `${n(pulse.yes)} of ${n(pulse.rated)} customers who said` : "Nobody has said yet" }]} />
    {pulse.lost?.length ? <p role="note"><b className="warn">{pulse.lost.length === 1 ? "One answer" : `${n(pulse.lost.length)} answers`} may not have reached the customer.</b> Open {pulse.lost.length === 1 ? "it" : "each"} to send it again, or to write a note when you called them: {pulse.lost.slice(0, 10).map((r, i) => <span key={r}>{i > 0 && ", "}<a href={link({ request: r })}>{r}</a></span>)}{pulse.lost.length > 10 && ` and ${n(pulse.lost.length - 10)} more`}.</p> : null}
    <div className="work-bar">
      <Pick label="Which" list={Object.entries(VIEWS).map(([to, name]) => ({ name, to: link({ view: to === "waiting" ? "" : to }), now: !find && to === now })).map((x) => (x.name === VIEWS.returns && pulse.returns ? { ...x, name: `${x.name} (${n(pulse.returns)})` } : x))} />
      <form className="ask" action="/admin/requests" role="search"><input type="hidden" name="shop" value={shop.key} />
        <label>Number, order, email or phone<input name="find" defaultValue={find} size={18} maxLength={120} /></label><button>Find</button></form>
    </div>
    {list.length === 0 ? <p className="work-none">{find ? "No question fits. Write the whole number, email or phone, as the customer gave it." : now === "waiting" ? "Nobody waits for an answer." : "Nothing here."}</p>
      : <Table columns={[{ name: "Number" }, { name: "About" }, { name: "What to do" }, { name: "Waits", label: true }, { name: "Who has it", label: true }, { name: "State" }]} rows={list.map((r) => ({ key: r.ref, cells: [<a key="r" href={link({ ...list_, request: r.ref })}>{r.ref}</a>, <>{r.urgent && <Badge tone="bad">Urgent</Badge>} {about(r)}</>, requestJourney(r).short,
        r.waits ? <span className={hours && Date.now() - Date.parse(r.waits) > hours * 3_600_000 ? "warn" : undefined}>{lasting(Date.now() - Date.parse(r.waits))}</span> : "–", r.who ?? "Nobody", <State key="s" of={r.state} />] }))} />}
    {(page > 1 || more) && <nav className="work-on" aria-label="Pages">{page > 1 && <a className="desk-act" href={link({ view: now, find, page: page - 1 })}>Before</a>}{more && <a className="desk-act" href={link({ view: now, find, page: page + 1 })}>More</a>}</nav>}
    <p className="soft">Urgent ones come first, then whoever has waited longest. Opening one shows the customer's name and contacts, and the shop's history says who opened it.</p>
    <Trades req={req} shop={shop.id} find={find} link={(id) => link({ ...list_, trade: id })} />
  </Work>

  async function one() {
    const r = await requestOf(req, shop!.id, ref!.toUpperCase())
    if (!r) return <p role="alert">There is no such question in this shop.</p>
    // The answer to a return counts as told only when it was written after the yes.
    const told = r.agreedAt ? r.list.some((m) => m.from === "staff" && Date.parse(m.at) > Date.parse(r.agreedAt!)) : undefined, way = requestJourney({ kind: r.kind, state: r.state, stage: r.stage ?? null, told })
    const did = after && after !== r.ref ? await standsNow(payload, user, shop!.id, after) : null, next = link({ ...list_, after: r.ref }), theirs = r.assigned !== undefined && r.assigned !== user!.id ? r.staff.find((s) => s.id === r.assigned)?.name ?? "a colleague" : null
    const back = r.kind === "return" && r.stage !== "asked" && r.stage !== null && r.stage !== undefined
    const deciding = r.may && r.kind === "return" && (r.stage ?? "asked") === "asked" && r.state !== "closed"
    const early = r.list.length > 5 ? r.list.length - 4 : 0, words = (list: typeof r.list) => <ol className="talk">{list.map(message)}</ol>
    const path = `/shops/${shop!.id}/requests/${r.ref}`, digits = r.phone?.startsWith("+") ? r.phone.replace(/\D/g, "") : null
    const message = (m: (typeof r.list)[number]) => <li key={m.id} data-from={m.from}>
              <p className="soft"><b>{m.from === "customer" ? r.name : m.from === "note" ? `Note by ${m.who}, only for staff` : m.who}</b>, <time dateTime={m.at}>{time(m.at)} UTC</time></p>
              <p className="talk__words">{m.words}</p>
              {m.mail && <p className="soft">{m.mail === "sent" ? "Sent by email" : m.mail === "failed" ? <span className="warn">The email did not go out.</span> : m.mail === "unsure" ? <span className="warn">Nobody knows whether this email went out.</span> : "The shop's server sends the email within a minute"}
                {r.may && (m.mail === "failed" || m.mail === "unsure") && <> <Button path={path} body={{ do: "again", message: m.id }} label="Send it again" /></>}</p>}
            </li>
    const refund = <ol className="steps"><li>Check the goods against what the customer wrote.</li><li>In Medusa: open the order, then Payments, the payment’s menu, Refund. Type the amount, with {r.ref} and the reason in the note. Press it once: it can’t be undone. Record no return there. When nothing was sent yet, cancel the whole order instead, which pays everything back.</li><li>In ERPNext: put the goods back in stock and make the credit note.</li></ol>
    return <>
      {did && did.state !== "waiting" && <Receipt to={link({ ...list_, request: did.ref })} back={`Go back to ${did.ref}`}><b>{did.ref} is {did.state === "closed" ? "closed" : "answered"}.</b> This is the next one that waits.</Receipt>}
      {after === r.ref && r.state !== "waiting" && <Receipt to={link(list_)} back="Back to the list"><b>{r.ref} is {r.state === "closed" ? "closed" : "answered"}.</b> Nothing else waits for you in this shop.</Receipt>}
      <header className="work-head"><h2>{r.ref}</h2><State of={r.state} />{r.urgent && <Badge tone="bad">Urgent</Badge>}{r.waits && <span className="soft">Waits for {lasting(Date.now() - Date.parse(r.waits))}</span>}</header>
      <Way of={way} at={`${r.ref}|${way.say}`} arrived={Boolean(after)} label="Where this stands">
        {theirs && way.turn === "you" && <p className="warn">{theirs} has this one. Ask before you go on with it.</p>}
        {r.may && r.kind === "return" && r.state !== "closed" && r.stage === "agreed" && !way.steps.some((s) => s.name === "We tell the customer" && s.mark === "now") && <Button path={path} body={{ do: "stage", to: "arrived" }} label="The goods are here, and checked" first={r.state !== "waiting"} />}
        {deciding && <><Decide path={path} /><p className="soft">The customer sees your decision on their page at once. The next step is to write to them.</p></>}
        {r.may && r.stage === "arrived" && r.state !== "closed" && <>{refund}<Button path={path} body={{ do: "stage", to: "refunded" }} label="It is paid back" first /></>}
        {r.may && way.turn !== "you" && r.state === "answered" && <Button path={path} body={{ do: "close" }} label="Close it" to={next} />}
        {way.turn !== "you" && after !== r.ref && <a className="btn btn--style-secondary btn--size-small" href={next}>Go to the next one that waits</a>}
      </Way>
      <div className="split">
        <div className="split__main">
          <Card title={about({ ...r, product: r.productTitle ?? null, order: r.order ?? null })}>
            {early > 0 && <details><summary>{n(early)} earlier messages</summary>{words(r.list.slice(0, early))}</details>}
            {words(r.list.slice(early))}
          </Card>
          {r.may ? <Card title={deciding ? "Something unclear? Ask the customer" : way.turn === "you" && r.state === "waiting" && r.stage !== "arrived" ? "Your answer" : "Write to the customer"}><Answer key={r.ref} path={path} me={user!.id as number} next={next} last={r.stage === "refunded"} side={way.turn !== "you" || deciding || r.stage === "arrived"} seen={r.list.at(-1)?.id ?? 0} ready={r.ready} email={Boolean(r.email)} whatsapp={digits} language={r.lang === "fr" ? "French" : "English"} /></Card>
            : <p>You can read this and not answer it now: the platform has suspended this brand.</p>}
        </div>
        <div className="split__side">
          <Card title="Customer" icon="customers"><Facts list={[["Name", r.name], ["Email", r.email && <a href={`mailto:${encodeURIComponent(r.email)}`}>{r.email}</a>], ["Phone", r.phone && <a href={`tel:${r.phone.replace(/[^+\d]/g, "")}`}>{r.phone}</a>], ["WhatsApp", digits && <a href={`https://wa.me/${digits}`} target="_blank" rel="noreferrer">Open a chat</a>], ["Reads", r.lang === "fr" ? "French" : "English"], ["Country", r.country.toUpperCase()],
            ["Asked before", r.others > 0 && (r.email || r.phone) ? <a href={link({ find: r.email ?? r.phone! })}>{n(r.others)} more</a> : null], ["Did it help?", r.helped === true ? "Yes" : r.helped === false ? "No" : null]]} /></Card>
          {r.order && <Card title="Order" icon="orders"><p><strong>{r.order}</strong> {may(user, shop!.id, "orders.see") && /^\d+$/.test(r.order) && <a href={`/admin/orders?${new URLSearchParams({ shop: shop!.key, number: r.order })}`}>Look it up</a>}</p>
            <p className={r.orderOwn ? "soft" : "warn"}>{r.orderOwn ? "Sent from the order's own page." : "Typed by the customer. Make sure it is theirs before you say anything about it."}</p></Card>}
          {r.kind === "wanted" && r.missing && <Card title="What they want" icon="wants"><Facts list={[["Missing", MISSING_WORDS[r.missing]], ["How many", n(r.quantity ?? 1)], ["For", r.buyer && BUYER[r.buyer]], ["Town or store", r.place], ["Needed by", r.neededBy], ["Asked", r.channel && CHANNEL[r.channel]], ["How far", r.wish && STEP_WORDS[r.wish.step]], ["Told that it is back", r.told ? "Yes" : null], ["Still needed", r.gone ? "No, says the customer" : null]]} />
            {r.wish && <p><a href={`/admin/wants?${new URLSearchParams({ shop: shop!.key, want: String(r.wish.id) })}`}>See everybody who asked for this</a></p>}</Card>}
          {back && <Card title="This return">{r.agreedAt && <p>We agreed on <strong>{new Date(r.agreedAt).toLocaleDateString("en-GB", { dateStyle: "long", timeZone: "UTC" })}</strong>.</p>}
            <details><summary>Correct a step</summary><Stage path={path} now={r.stage ?? "asked"} agreed={Boolean(r.agreedAt)} back={r.wayBack ?? null} may={r.may} /><p className="soft">The customer sees every change on their page. It moves no goods and no money: what was paid back in Medusa stays paid back.</p></details></Card>}
          {r.kind === "quote" && <Card title="How to make the price"><p className="soft">Unless its first line says that the email address is confirmed, nobody has checked who this is.</p><ol className="steps"><li>Look up the stock, and make a quotation in ERPNext. The prices beside the goods are what the shop charges everybody, unless it says otherwise.</li><li>Answer here with the price, what it is for, and until when it holds.</li><li>When the customer agrees, make the order in ERPNext. The shop’s checkout can’t charge an agreed price.</li></ol></Card>}
          {r.may && <Card title="Who has it"><Give path={path} now={r.assigned ?? null} staff={r.staff} me={user!.id as number} />
            <div className="people-do"><Button path={path} body={{ do: "urgent", on: !r.urgent }} label={r.urgent ? "Not urgent" : "Mark as urgent"} />
              {r.state === "closed" ? <Button path={path} body={{ do: "open" }} label="Open it again" /> : <Button path={path} body={{ do: "close" }} label="Close without an answer" />}
              {r.remove && <Button path={path} body={{ do: "remove" }} label="Delete" ask="Delete this question with all its messages? Nobody can bring it back." to={link()} />}</div></Card>}
        </div>
      </div>
    </>
  }
}
