import type { AdminViewServerProps } from "payload"
import { isOwner, may, shopsWith } from "../access"
import { countryName } from "@/lib/countries"
import { shopCountries } from "../publish"
import { SEEING, type Want, WANT_VIEWS, wantOf, wantsOf, type WantView } from "../wants"
import { Button } from "./request-actions"
import { erpnextOf } from "../want-lines"
import { BUYER, CHANNEL, LINE_WORDS, MISSING_WORDS, STEP_WORDS } from "./request-words"
import { Far, Join, TellAll, WriteDown } from "./want-actions"
import { Badge, Card, Facts, n, Pick, PickShop, Table, type Tone, Work } from "./work"

/** What customers ask for that a shop doesn't have, one line for each thing. No names: whoever may answer customers finds them behind each request. */
const TONE: Record<Want["step"], Tone> = { asked: "part", buying: "part", coming: "part", here: "on", declined: "off" }
const Far_ = ({ of }: { of: Want["step"] }) => <Badge tone={TONE[of]}>{STEP_WORDS[of]}</Badge>
const day = (x: string) => new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }).format(new Date(x))
const people = (x: number) => `${n(x)} ${x === 1 ? "customer" : "customers"}`

export async function WantsPage(props: AdminViewServerProps) {
  const { req } = props.initPageResult, { payload, user } = req, asked = (k: string) => { const v = props.searchParams?.[k]; return typeof v === "string" ? v : undefined }
  const ids = shopsWith(user, SEEING), shops = !isOwner(user) && !ids.length ? [] : (await payload.find({ collection: "shops", overrideAccess: true, depth: 0, draft: false, pagination: false, sort: "name", where: isOwner(user) ? {} : { id: { in: ids } }, select: { key: true, name: true, support: true, selling: true } })).docs
  const shop = shops.find((s) => s.key === asked("shop")) ?? shops[0]
  if (!shop) return <Work props={props} title="Asked for"><p>You don't look after what customers of a shop ask for. The owner of a shop can give you that.</p></Work>
  const link = (more: Record<string, string | number | undefined> = {}) => `/admin/wants?${new URLSearchParams(Object.entries({ shop: shop.key, ...more }).flatMap(([k, v]) => (v === undefined || v === "" ? [] : [[k, String(v)]])))}`
  const want = Number(asked("want")), path = `/shops/${shop.id}/wants`, on = Boolean(shop.support?.on && shop.support.list && shop.support.wanted), answers = may(user, shop.id, "support.answer"), countries = shopCountries(shop as Parameters<typeof shopCountries>[0]).map((code) => ({ code, name: countryName(code, "en") }))
  if (asked("want")) return <Work props={props} title={`Asked for in ${shop.name}`}><p className="work-back"><a href={link()}>← Everything asked for</a></p>{await one()}</Work>

  const view: WantView = asked("view") === "over" ? "over" : "open", find = asked("find")?.slice(0, 100), page = /^[1-9]\d{0,3}$/.test(asked("page") ?? "") ? Number(asked("page")) : 1
  const { list, more } = await wantsOf(payload, user, shop.id, { view, find, page })
  return <Work props={props} title={`Asked for in ${shop.name}`}>
    {shops.length > 1 && <div className="work-picks"><PickShop shops={shops} now={shop.key} page="/admin/wants" link={(key) => link({ shop: key })} /></div>}
    {!on && <p role="note">Customers of this shop can't ask for missing products yet. Switch it on under Shops, in the part Help.</p>}
    <div className="work-bar">
      <Pick label="Which" list={Object.entries(WANT_VIEWS).map(([to, name]) => ({ name, to: link({ view: to === "open" ? "" : to }), now: to === view }))} />
      <form className="ask" action="/admin/wants" role="search"><input type="hidden" name="shop" value={shop.key} />{view === "over" && <input type="hidden" name="view" value="over" />}<label>Name, item or Material Request<input name="find" defaultValue={find} size={18} maxLength={100} /></label><button>Find</button></form>
      <a className="desk-act" href={`/api${path}.csv`}>Download the open ones</a>
    </div>
    {list.length === 0 ? <p className="work-none">{find ? "Nothing fits." : view === "open" ? "Nobody asks for something you don't have." : "Nothing here."}</p>
      : <Table columns={[{ name: "What" }, { name: "Missing", label: true }, { name: "Customers", num: true, label: true }, { name: "Pieces", num: true, label: true }, { name: "Needed by", label: true }, { name: "Material Request", label: true }, { name: "How far" }]} rows={list.map((w) => ({ key: String(w.id), cells: [<a key="w" href={link({ want: w.id })}>{w.title}</a>, MISSING_WORDS[w.missing], n(w.people), n(w.pieces), w.needed ? day(w.needed) : "–", w.material ?? "–", <Far_ key="f" of={w.step} />] }))} />}
    {(page > 1 || more) && <nav className="work-on" aria-label="Pages">{page > 1 && <a className="desk-act" href={link({ view, find, page: page - 1 })}>Before</a>}{more && <a className="desk-act" href={link({ view, find, page: page + 1 })}>More</a>}</nav>}
    <p className="soft">What most customers ask for comes first. Somebody who asked twice counts once. Buying itself happens in ERPNext{erpnextOf(shop.key) ? ", which gets the open ones by itself" : ""}.</p>
    {on && answers && <Card title="Asked for in the store or on the phone" icon="answers"><WriteDown path={path} countries={countries} /></Card>}
  </Work>

  async function one() {
    const w = Number.isSafeInteger(want) ? await wantOf(payload, user, shop!.id, want) : null
    if (!w) return <p role="alert">There is no such wish in this shop.</p>
    const at = `${path}/${w.id}`, places = [...Map.groupBy(w.list.filter((r) => r.place && !r.gone), (r) => r.place!.toLowerCase()).values()].map((l) => `${l[0]!.place} (${l.length})`), waits = w.list.filter((r) => !r.gone && !r.told), needed = waits.flatMap((r) => r.by ?? []).sort()[0], open = w.step !== "here" && w.step !== "declined", left = (l: Want["lines"][number]) => w.step === "here" && w.people > 0 && waits.length === 0 && l.status === "on_order" && Boolean(l.problem), byHand = !erpnextOf(shop!.key) || (Boolean(w.material) && w.lines.every((l) => l.status === "new"))
    return <>
      <header className="work-head"><h2>{w.title}</h2><Far_ of={w.step} /></header>
      <div className="split">
        <div className="split__main">
          <Card title={`${people(w.people)}, ${n(w.pieces)} ${w.pieces === 1 ? "piece" : "pieces"}`}>
            <Table columns={[{ name: "Request" }, { name: "Pieces", num: true, label: true }, { name: "For", label: true }, { name: "Needed by", label: true }, { name: "Now" }]} rows={w.list.map((r) => ({ key: r.ref, cells: [w.answers ? <a key="r" href={`/admin/requests?${new URLSearchParams({ shop: shop!.key, request: r.ref })}`}>{r.ref}</a> : r.ref, n(r.quantity), [r.buyer === "wholesale" ? "A business" : BUYER[r.buyer], r.place].filter(Boolean).join(", "), r.by ? day(r.by) : "–",
              <span key="s">{r.channel === "web" ? "" : `${CHANNEL[r.channel]}. `}{r.gone ? "No longer needed" : r.told ? "Was told" : r.state === "waiting" ? "Waits for an answer" : r.email ? "Waits" : "Waits, has to be called"}{w.may && w.list.length > 1 && <> <Button path={at} body={{ do: "split", ref: r.ref }} label="Take out" /></>}</span>] }))} />
            {w.may && w.list.length > 1 && <p className="soft">"Take out" is for a request that means something else. It becomes a line of its own.</p>}
          </Card>
          {w.answers && waits.length > 0 && <Card title="Write to everybody"><TellAll path={at} seen={w.seen} people={waits.length} /></Card>}
          {on && w.answers && open && <Card title="One more customer asked for this" icon="answers"><WriteDown path={path} countries={countries} into={w.id} /></Card>}
        </div>
        <div className="split__side">
          {w.may && <Card title="Buying it"><Far key={w.updatedAt} path={at} now={{ step: w.step, title: w.title, code: w.code ?? null, material: w.material ?? null, expected: w.expected ?? null }} />
            {byHand ? <ol className="steps"><li>Look in ERPNext whether another store or warehouse has it.</li><li>If not, make a Material Request there{w.code ? <> for item <b>{w.code}</b></> : ""}, for {n(w.pieces)} {w.pieces === 1 ? "piece" : "pieces"}{needed ? `, needed by ${day(needed)}` : ""}.</li><li>Write its number here, so that nobody buys it twice.</li>
              <li>{w.variant || w.code ? "When it can be bought in the shop, customers are told automatically." : "Once ERPNext has an item for it, write its number here. When it can be bought in the shop, customers are told automatically."}</li></ol>
              : <p className="soft">This goes to ERPNext by itself, within a few minutes, and so does every change. There it stands on a draft Material Request, which a buyer checks and submits. Don't make another one by hand. {w.variant || w.code ? "" : "It is a product ERPNext may not have yet: once it has an item, write its number here. "}When it can be bought in the shop, customers are told automatically.</p>}</Card>}
          {w.lines.length > 0 && <Card title="In ERPNext"><Table columns={[{ name: "Line" }, { name: "Pieces", num: true, label: true }, { name: "Now" }]} rows={w.lines.map((l) => ({ key: l.ref, cells: [l.ref, n(l.quantity), <span key="s">{LINE_WORDS[l.status]}{l.material && ` ${l.material}`}{l.due && `, asked for by ${day(l.due)}`}{l.problem && !left(l) && <><br />ERPNext doesn't take the change: {l.problem} We try again every hour.</>}{l.status === "closed" && l.quantity > 0 && open && <><br />Its staff closed it, so nothing more is bought. If you can't get it, choose “{STEP_WORDS.declined}”.</>}{left(l) && <><br />Every customer was told, but ERPNext still counts pieces for them, because none of this order has come in there. Somebody there presses “The Shop Has Told Them” or closes the line, so that they are free for others.</>}</span>] }))} />
            <p className="soft">The day is the one the Material Request asks for, not a supplier's promise, so customers don't see it.</p></Card>}
          <Card title="About it"><Facts list={[["Missing", MISSING_WORDS[w.missing]], ["Item", w.code], ["Material Request", w.material], ["Expected on", w.expected && day(w.expected)], ["Needed by", needed && day(needed)], ["Where", places.join(", ")]]} /></Card>
          {w.may && open && w.others.length > 0 && <Card title="The same as another?"><Join path={at} others={w.others} to={link({ want: "" }) + "&want="} /></Card>}
        </div>
      </div>
    </>
  }
}
