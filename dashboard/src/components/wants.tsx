import { forStaff } from "../called"
import type { AdminViewServerProps } from "payload"
import { redirect } from "next/navigation"
import { isOwner, may, shopsWith } from "../access"
import { type Journey, wantJourney } from "../journeys"
import { countryName } from "@/lib/countries"
import { shopCountries } from "../publish"
import { NotReached } from "../service"
import { SEEING, type Want, nextWant, WANT_VIEWS, wantOf, wantsOf, wantView, wishNow } from "../wants"
import { Button } from "./request-actions"
import { stepLink } from "../todo"
import { erpnextOf } from "../want-lines"
import { BUYER, CHANNEL, LINE_WORDS, MISSING_WORDS, STEP_WORDS } from "./request-words"
import { Far, Join, Next, TellAll, WriteDown } from "./want-actions"
import { Receipt, Way } from "./way"
import { Badge, Card, Facts, n, Pick, PickShop, Table, type Tone, Work } from "./work"

/** What customers ask for that a shop doesn't have, one line for each thing. No names: whoever may answer customers finds them behind each request. */
const TONE: Record<Want["step"], Tone> = { asked: "part", buying: "part", coming: "part", here: "on", declined: "off" }
const Far_ = ({ of }: { of: Want["step"] }) => <Badge tone={TONE[of]}>{STEP_WORDS[of]}</Badge>
const day = (x: string) => new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }).format(new Date(x))
const people = (x: number) => `${n(x)} ${x === 1 ? "customer" : "customers"}`

/** Without an answer from the back end the page says so. A way on to another page is no fault. */
export const WantsPage = (props: AdminViewServerProps) => show(props).catch((error: unknown) => {
  if (!(error instanceof NotReached)) throw error
  return <Work props={props} title="Asked for"><p role="alert">{error.message}</p></Work>
})
async function show(props: AdminViewServerProps) {
  const { req } = props.initPageResult, { payload, user } = req, asked = (k: string) => { const v = props.searchParams?.[k]; return typeof v === "string" ? v : undefined }
  const ids = shopsWith(user, SEEING), shops = !isOwner(user) && !ids.length ? [] : forStaff((await payload.find({ collection: "shops", overrideAccess: true, depth: 0, draft: false, pagination: false, where: isOwner(user) ? {} : { id: { in: ids } }, select: { key: true, name: true, called: true, support: true, selling: true } })).docs)
  const shop = shops.find((s) => s.key === asked("shop")) ?? shops[0]
  if (!shop) return <Work props={props} title="Asked for"><p>You don't look after what customers of a shop ask for. The owner of a shop can give you that.</p></Work>
  const link = (more: Record<string, string | number | undefined> = {}) => `/admin/wants?${new URLSearchParams(Object.entries({ shop: shop.key, ...more }).flatMap(([k, v]) => (v === undefined || v === "" ? [] : [[k, String(v)]])))}`
  const want = Number(asked("want")), path = `/shops/${shop.id}/wants`, on = Boolean(shop.support?.on && shop.support.list && shop.support.wanted), answers = may(user, shop.id, "support.answer"), countries = shopCountries(shop as Parameters<typeof shopCountries>[0]).map((code) => ({ code, name: countryName(code, "en") }))
  const view = wantView(asked("view")), find = asked("find")?.slice(0, 100), page = /^[1-9]\d{0,3}$/.test(asked("page") ?? "") ? Number(asked("page")) : 1
  // The list the person came from, just as it was, goes along to each wish and back.
  const list_ = { view: view === "open" ? undefined : view, find, page: page > 1 ? page : undefined }, after = /^\d{1,15}$/.test(asked("after") ?? "") ? Number(asked("after")) : undefined
  if (after && !asked("want")) redirect(link({ ...list_, want: await nextWant(payload, user, shop.id, after, view) ?? after, after }))
  if (asked("want")) return <Work props={props} title={`Asked for in ${shop.name}`}><p className="work-back"><a href={link(list_)}>← Back to “{WANT_VIEWS[view]}”</a></p>{await one()}</Work>

  const { list, more } = await wantsOf(payload, user, shop.id, { view, find, page })
  return <Work props={props} title={`Asked for in ${shop.name}`}>
    {shops.length > 1 && <div className="work-picks"><PickShop shops={shops} now={shop.key} page="/admin/wants" link={(key) => link({ shop: key })} /></div>}
    {!on && <p role="note">Customers of this shop can't ask for missing products yet. {may(user, shop.id, "shop.edit") ? <a href={stepLink(shop.id, { tab: "help" })}>Switch it on under Help, in the shop’s settings</a> : "Whoever changes this shop’s settings can switch it on, under Help"}.</p>}
    <div className="work-bar">
      <Pick label="Which" list={Object.entries(WANT_VIEWS).map(([to, name]) => ({ name, to: link({ view: to === "open" ? "" : to, find }), now: to === view }))} />
      <form className="ask" action="/admin/wants" role="search"><input type="hidden" name="shop" value={shop.key} />{view !== "open" && <input type="hidden" name="view" value={view} />}<label>Name, item or Material Request<input name="find" defaultValue={find} size={18} maxLength={100} /></label><button>Find</button></form>
      <a className="desk-act" href={`/api${path}.csv`}>Download the open ones</a>
    </div>
    {list.length === 0 ? <p className="work-none">{find ? "Nothing fits." : view === "open" ? "Nobody asks for something you don't have." : view === "decide" ? "There is nothing to decide." : view === "tell" ? "Every customer knows." : "Nothing here."}</p>
      : <Table columns={[{ name: "What" }, { name: "Missing", label: true }, { name: "Customers", num: true, label: true }, { name: "Pieces", num: true, label: true }, { name: "Needed by", label: true }, { name: "Material Request", label: true }, { name: "What to do", label: true }, { name: "How far" }]} rows={list.map((w) => ({ key: String(w.id), cells: [<a key="w" href={link({ ...list_, want: w.id })}>{w.title}</a>, MISSING_WORDS[w.missing], n(w.people), n(w.pieces), w.needed ? day(w.needed) : "–", w.material ?? "–", wantJourney({ ...w, auto: Boolean(erpnextOf(shop.key)) && !w.material && !w.outside }).short, <Far_ key="f" of={w.step} />] }))} />}
    {(page > 1 || more) && <nav className="work-on" aria-label="Pages">{page > 1 && <a className="desk-act" href={link({ view, find, page: page - 1 })}>Before</a>}{more && <a className="desk-act" href={link({ view, find, page: page + 1 })}>More</a>}</nav>}
    <p className="soft">What most customers ask for comes first. Somebody who asked twice counts once. Buying itself happens in ERPNext{erpnextOf(shop.key) ? ", which gets the open ones by itself" : ""}. What another business sells is not in the file, because that business buys it itself.</p>
    {on && answers && <Card title="Asked for in the store or on the phone" icon="answers"><WriteDown path={path} countries={countries} /></Card>}
  </Work>

  async function one() {
    const w = Number.isSafeInteger(want) ? await wantOf(payload, user, shop!.id, want) : null
    if (!w) return <p role="alert">There is no such wish in this shop.</p>
    const at = `${path}/${w.id}`, places = [...Map.groupBy(w.list.filter((r) => r.place && !r.gone), (r) => r.place!.toLowerCase()).values()].map((l) => `${l[0]!.place} (${l.length})`), waits = w.list.filter((r) => !r.gone && !r.told), needed = waits.flatMap((r) => r.by ?? []).sort()[0], open = w.step !== "here" && w.step !== "declined", left = (l: Want["lines"][number]) => w.step === "here" && w.people > 0 && waits.length === 0 && l.status === "on_order" && Boolean(l.problem), byHand = w.outside || !erpnextOf(shop!.key) || (Boolean(w.material) && w.lines.every((l) => l.status === "new"))
    const known = Boolean(w.variant || w.code), next = link({ ...list_, after: w.id }), toCall = w.list.filter((r) => r.told && !r.gone && !r.email && r.state === "waiting"), was = after && after !== w.id ? await wishNow(payload, user, shop!.id, after) : null
    const sent = !byHand && w.lines.some((l) => l.status !== "new" && l.status !== "lost")
    const plain = wantJourney({ step: w.step, known, auto: !byHand, sent, outside: w.outside, untold: waits.length, toCall: toCall.length }), telling = w.step === "declined" || w.step === "here", mine = telling ? w.answers : w.may
    // The step is right for everybody. Whose turn it is depends on what this person may do.
    const way: Journey = plain.turn === "you" && !mine ? { ...plain, turn: "other", who: telling ? "Whoever answers customers" : "Whoever buys for this shop" } : plain, decide = w.step === "asked" && byHand && w.may, need = needed ? `, needed by ${day(needed)}` : ""
    const buying = !open ? null : w.outside ? <p className="soft">Another business sells this and buys it itself, so nothing goes to ERPNext. {known ? "" : "Once that business has put it on sale, write its own number for it here. "}When it can be bought in the shop, customers are told automatically.</p> : byHand ? <p className="soft">{w.variant || w.code ? "When it can be bought in the shop, customers are told automatically." : "Once ERPNext has an item for it, write its number here. When it can be bought in the shop, customers are told automatically."}</p>
      : <p className="soft">This goes to ERPNext by itself, within a few minutes, and so does every change. There it stands on a draft Material Request, which a buyer checks and submits. Don't make another one by hand. {w.variant || w.code ? "" : "It is a product ERPNext may not have yet: once it has an item, write its number here. "}When it can be bought in the shop, customers are told automatically.</p>
    return <>
      {was && was.step !== "asked" && <Receipt to={link({ ...list_, want: was.id })} back={`Go back to “${was.title}”`}><b>“{was.title}”: {STEP_WORDS[was.step]}.</b> This is the next one.</Receipt>}
      {after === w.id && w.step !== "asked" && <Receipt to={link(list_)} back="Back to the list"><b>Saved: {STEP_WORDS[w.step]}.</b> No other wish waits for a decision{view === "tell" ? ", and every customer knows" : ""}.</Receipt>}
      <header className="work-head"><h2>{w.title}</h2>{w.step === "asked" && sent ? <Badge tone="part">ERPNext has it</Badge> : <Far_ of={w.step} />}</header>
      <Way of={way} at={`${w.id}|${way.say}`} arrived={Boolean(after)} label="Where this stands">
        {decide && w.outside && <><ol className="steps"><li>Ask the business that sells this whether more is coming, for {n(w.pieces)} {w.pieces === 1 ? "piece" : "pieces"}{need}. Don’t make a Material Request in ERPNext: these are not its goods.</li><li>Say here what you heard.</li></ol>
          <Next path={at} ask={["expected"]} next={next} ways={[{ to: "buying", label: "More is ordered" }, { to: "coming", label: "It is on its way", stay: !known }, { to: "declined", label: "We can’t get it", stay: w.answers && waits.length > 0 }]} /></>}
        {decide && !w.outside && <><ol className="steps"><li>Look in ERPNext whether another store or warehouse has it.</li><li>If not, make a Material Request there{w.code ? <> for item <b>{w.code}</b></> : ""}, for {n(w.pieces)} {w.pieces === 1 ? "piece" : "pieces"}{need}. Write its number here, so that nobody buys it twice.</li><li>Say here what you decided.</li></ol>
          <Next path={at} ask={["material", "expected"]} next={next} ways={[{ to: "buying", label: "We are buying it" }, { to: "coming", label: "Another store has it, it is on its way", stay: !known }, { to: "declined", label: "We can’t get it", stay: w.answers && waits.length > 0 }]} /></>}
        {w.step === "buying" && w.may && <Next path={at} ask={w.expected ? [] : ["expected"]} next={next} ways={[{ to: "coming", label: "It is on its way to us", stay: !known }]} />}
        {w.step === "coming" && !known && w.may && <Next path={at} ask={[w.outside ? "theirs" : "code"]} next={next} ways={[{ to: "coming", label: "Save the item number" }]} />}
        {w.step === "here" && w.answers && toCall.length > 0 && <ul className="steps">{toCall.map((r) => <li key={r.ref}><a href={`/admin/requests?${new URLSearchParams({ shop: shop!.key, request: r.ref })}`}>Open {r.ref} for the phone number</a></li>)}</ul>}
        {w.step === "declined" && w.answers && waits.length > 0 && <TellAll path={at} me={user!.id as number} next={next} seen={w.seen} people={waits.length} />}
        {(way.turn !== "you" || w.step === "buying") && after !== w.id && <a className="btn btn--style-secondary btn--size-small" href={next}>Go to the next one {view === "tell" ? "to tell" : "to decide"}</a>}
      </Way>
      <div className="split">
        <div className="split__main">
          <Card title={`${people(w.people)}, ${n(w.pieces)} ${w.pieces === 1 ? "piece" : "pieces"}`}>
            <Table columns={[{ name: "Request" }, { name: "Pieces", num: true, label: true }, { name: "For", label: true }, { name: "Needed by", label: true }, { name: "Now" }]} rows={w.list.map((r) => ({ key: r.ref, cells: [w.answers ? <a key="r" href={`/admin/requests?${new URLSearchParams({ shop: shop!.key, request: r.ref })}`}>{r.ref}</a> : r.ref, n(r.quantity), [r.buyer === "wholesale" ? "A business" : BUYER[r.buyer], r.place].filter(Boolean).join(", "), r.by ? day(r.by) : "–",
              <span key="s">{r.channel === "web" ? "" : `${CHANNEL[r.channel]}. `}{r.gone ? "No longer needed" : r.told ? "Was told" : r.state === "waiting" ? "Waits for an answer" : r.email ? "Waits" : "Waits, has to be called"}{w.may && w.list.length > 1 && <> <Button path={at} body={{ do: "split", ref: r.ref }} label="Take out" /></>}</span>] }))} />
            {w.may && w.list.length > 1 && <p className="soft">"Take out" is for a request that means something else. It becomes a line of its own.</p>}
          </Card>
          {w.answers && w.step !== "declined" && waits.length > 0 && <Card title="Write to everybody"><TellAll path={at} me={user!.id as number} next={link({ ...list_, want: w.id })} seen={w.seen} people={waits.length} /></Card>}
          {on && w.answers && open && <Card title="One more customer asked for this" icon="answers"><WriteDown path={path} countries={countries} into={w.id} /></Card>}
        </div>
        <div className="split__side">
          {w.may && <Card title="Buying it">{!decide && <><Facts list={[["Material Request", w.material], ["Expected on", w.expected && day(w.expected)], ["Item", w.code]]} />{buying}</>}
            <details><summary>Correct something, or go back a step</summary><Far key={w.updatedAt} path={at} now={{ step: w.step, title: w.title, code: w.code ?? null, material: w.material ?? null, expected: w.expected ?? null }} /></details></Card>}
          {w.lines.length > 0 && <Card title="In ERPNext"><Table columns={[{ name: "Line" }, { name: "Pieces", num: true, label: true }, { name: "Now" }]} rows={w.lines.map((l) => ({ key: l.ref, cells: [l.ref, n(l.quantity), <span key="s">{LINE_WORDS[l.status]}{l.material && ` ${l.material}`}{l.due && `, asked for by ${day(l.due)}`}{l.problem && !left(l) && <><br />ERPNext doesn't take the change: {l.problem} We try again every hour.</>}{l.status === "closed" && l.quantity > 0 && open && <><br />Its staff closed it, so nothing more is bought. If you can't get it, choose “{STEP_WORDS.declined}”.</>}{left(l) && <><br />Every customer was told, but ERPNext still counts pieces for them, because none of this order has come in there. Somebody there presses “The Shop Has Told Them” or closes the line, so that they are free for others.</>}</span>] }))} />
            <p className="soft">The day is the one the Material Request asks for, not a supplier's promise, so customers don't see it.</p></Card>}
          <Card title="About it"><Facts list={[["Missing", MISSING_WORDS[w.missing]], ["Item", w.code], ["Needed by", needed && day(needed)], ["Where", places.join(", ")]]} /></Card>
          {w.may && open && w.others.length > 0 && <Card title="The same as another?"><Join path={at} others={w.others} to={link({ want: "" }) + "&want="} /></Card>}
        </div>
      </div>
    </>
  }
}
