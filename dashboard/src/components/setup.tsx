import Link from "next/link"
import type { AdminViewServerProps } from "payload"
import { APIError } from "payload"
import { isOwner, isStopped, may, owns } from "../access"
import { personNow } from "../businesses"
import { deliveriesOf, deliveryOn } from "../delivery"
import { openingOn, stateOf, storeOfShop } from "../opening"
import { forStaff, staffName } from "../called"
import { PUBLISHES } from "../permissions"
import { draftLink, openRecords, recordOf, standing } from "../publish"
import { ownOf, ownOn } from "../selling-offers"
import { leftIn, nextOf, type Own, type Part, PARTS, partsOf, setupJourney, setupLink, type Task } from "../setup"
import { askedFor, settingUp, waitingIn } from "../setup-steps"
import { Making } from "./opening-actions"
import { AskToOpen, BeginIt, PublishAll, Remember, StartShop } from "./setup-actions"
import { Way } from "./way"
import { ago } from "./when"
import { LookAgain } from "./setup-look"
import { Badge, Card, PickShop, Work } from "./work"

/** Undefined for a company of the platform's owner: its goods come from the PIM. Whoever may not see them, and a back end that is away, leave the task out. */
async function productsOf(headers: Headers, { store, kind }: { store: string; kind: "single" | "marketplace" }): Promise<Own["products"]> {
  const { person } = await personNow(headers)
  const own = person && (await ownOf(person, { store }).catch((error: unknown) => { if (error instanceof APIError) return null; throw error }))
  return own && !own.ours ? { done: own.sells, to: `/business/${store}/products`, market: kind === "marketplace" } : undefined
}

/** From an empty shop to one that customers can open, one step at a time: src/setup.ts has the steps. */
export async function SetupPage(props: AdminViewServerProps) {
  const { initPageResult: { req }, searchParams } = props, { payload, user } = req, owner = isOwner(user)
  const asked = (name: string) => String([searchParams?.[name]].flat()[0] ?? ""), mine = settingUp(user)
  const frame = (inside: React.ReactNode, title = "Set up and publish") => <Work props={props} title={title}>{inside}</Work>
  const shops = owner || mine.length ? forStaff((await payload.find({ collection: "shops", draft: true, depth: 0, pagination: false, overrideAccess: true, where: owner ? {} : { id: { in: mine } } })).docs) : []
  if (owner && (asked("new") || !shops.length)) return frame(<Card title="Make a shop" icon="shops">
    <p>Begin with its name. Then five steps lead you to a shop that customers can open. Nobody sees anything until you publish.</p><StartShop like={shops.map((s) => ({ id: s.id, name: s.name }))} /></Card>, "A new shop")
  if (!shops.length) return frame(<p>You don’t set up any shop. Ask the person who runs yours.</p>)
  const now = await openRecords(payload), isOpen = (key: string) => now.some((r) => r.id === key)
  const shop = shops.find((s) => s.key === asked("shop") || String(s.id) === asked("shop")) ?? (shops.length === 1 ? shops[0] : undefined)
  const pagesOf = async (id: number) => (await payload.find({ collection: "pages", draft: true, depth: 0, pagination: false, locale: "all", overrideAccess: true, where: { shop: { equals: id } }, sort: "id" })).docs as { id: number; name?: string | null; body?: unknown; parts?: unknown }[]
  if (!shop) {
    const rows = await Promise.all(shops.map(async (s) => { const record = await recordOf(payload, s.id, true); return { s, parts: record ? partsOf(record, s.id, await pagesOf(s.id)) : [] } }))
    return frame(<>
      <p>Choose a shop. You can stop at any step and go on another day.</p>
      <ul className="setup-shops">{rows.map(({ s, parts }) => { const at = nextOf(parts, owner), n = PARTS.indexOf(at) + 1, name = parts.find((p) => p.id === at)?.name ?? ""; return <li key={s.id} className="panel"><h2><Link href={setupLink(s.key)}>{s.name}</Link></h2><p><Badge tone={isOpen(s.key) ? "on" : "off"}>{isOpen(s.key) ? "Published" : "Not published"}</Badge> <span className="soft">Next: step {n} of {PARTS.length}, {name.toLowerCase()}</span></p></li> })}</ul>
      {owner && <p><Link className="btn btn--style-secondary btn--size-medium" href="/admin/setup?new=1">Set up another shop</Link></p>}</>)
  }
  const record = await recordOf(payload, shop.id, true)
  if (!record) return frame(<p>This shop can’t be read now. Load the page again in a minute.</p>)
  // A shop that its business opens by itself. While the back end is away nobody can open it, and this page says why.
  let state: Awaited<ReturnType<typeof stateOf>> | null = null, away = "", delivery: boolean | undefined, products: Own["products"]
  if (openingOn() && shop.brand) try { const of = await storeOfShop(req, shop); state = of && await stateOf(of) } catch (error) { if (!(error instanceof APIError)) throw error; away = error.message }
  // Only its owner sets this, and without an answer the page leaves it out.
  if (state && deliveryOn() && owns(user, shop.id)) delivery = await deliveriesOf(req, shop).then((d) => d?.options.some((o) => o.live), () => undefined)
  if (state && ownOn() && owns(user, shop.id)) products = await productsOf(req.headers, state)
  const self = state !== null && owns(user, shop.id), made = Boolean(record.medusa?.publishableKeyEnv) && Boolean(state && Object.values(state.made).every(Boolean))
  const open = isOpen(shop.key), parts = partsOf(record, shop.id, await pagesOf(shop.id), state ? { key: shop.key, made, money: !state.missing.length, delivery, products } : undefined), at = parts.find((p) => p.id === asked("step"))?.id ?? nextOf(parts, owner), part = parts.find((p) => p.id === at)!, after = parts[PARTS.indexOf(at) + 1]
  const texts = at === "publish" ? await waitingIn(payload, user, shop.id) : [], finished = open && shop._status === "published" && !texts.length, needs = parts.flatMap((p) => p.tasks).filter((t) => t.needed && !t.done), stopped = isStopped(user, shop.id)
  return frame(<>
    <div className="work-bar"><PickShop shops={shops.map((s) => ({ key: s.key, name: s.name }))} now={shop.key} page="/admin/setup" link={(key) => setupLink(key)} />{owner && <Link className="desk-act" href="/admin/setup?new=1">Set up another shop</Link>}</div>
    <Remember to={setupLink(shop.key, at)} />
    {stopped && <p className="desk-bad">The platform has suspended this brand. You can look at everything here and change nothing.</p>}
    {away && <p role="alert" className="desk-bad">{away}</p>}
    {self && !made && !state!.stuck && <Making shop={shop.id} />}
    {self && state!.stuck && <p role="alert" className="desk-bad">Something couldn’t be made for this shop. The platform sees it and looks at it. You can go on with the other steps.</p>}
    <Way of={setupJourney(parts, at, shop.key, { open, owner, blocked: !owner && !self && !open, finished })} at={`${shop.key} ${at}`} label="Setting up the shop">
      {at === "publish" ? await Publishing() : <Tasks part={part} shop={shop.id} owner={owner} may={!stopped} can={(t) => can(t.id, at)} />}
    </Way>
    {after && <p className="setup-on"><Link className={`btn btn--size-medium btn--style-${leftIn(part, owner).length ? "secondary" : "primary"}`} href={setupLink(shop.key, after.id)}>{leftIn(part, owner).length ? "Do the rest later, and go on to" : "Go on to"} “{after.name}”</Link></p>}
    {at === "address" && owner && !state && <p className="soft">Does a brand run this shop? <Link href={`/admin/people?shop=${shop.key}`}>Invite its people</Link>. They see the same five steps.</p>}
  </>, `Set up ${shop.name}`)

  function can(id: string, at: Part["id"]) {
    if (id === "links") return may(user, shop!.id, "menus.edit") || may(user, shop!.id, "shop.edit")
    if (id === "search") return may(user, shop!.id, "search.edit")
    return may(user, shop!.id, at === "pages" ? "content.edit" : "shop.edit")
  }
  async function Publishing() {
    const s = shop!, all = texts, stands = standing(now.find((r) => r.id === s.key)), look = draftLink(s, undefined), changed = s._status !== "published", mayShop = PUBLISHES.some((p) => p !== "content.publish" && may(user, s.id, p))
    const at = changed && (owner || self || (open && mayShop)) ? String(s.updatedAt) : null, address = record!.publicOrigin ? `${record!.publicOrigin}${record!.publicPath ?? ""}` : null, some = at !== null || all.some((w) => w.may && !w.unfinished)
    const seen = look && <p><a className="btn btn--style-secondary btn--size-small" href={look} target="_blank" rel="noopener">Look at the draft as a customer<span className="hide">, in a new tab</span></a></p>
    if (finished) return <><p role="status" className="receipt">{staffName(s)} is public. {address && <a href={address} target="_blank" rel="noopener">Open the shop</a>}</p><Stands say={stands.say} state={stands.state} /></>
    if (!open && !owner && !self) {
      const was = (await askedFor(payload, [s.id])).get(s.id)
      return <>{seen}<p>The platform owner publishes a shop the first time. After that you publish your own changes here{PUBLISHES.some((p) => may(user, s.id, p)) ? "" : ", if your role allows it"}.</p>
        {was ? <p role="status" className="receipt">{was.who} asked the platform owner to open this shop, {ago(was.at)}. You can go on changing things.</p> : may(user, s.id, ["shop.edit", "content.edit", "menus.edit", "search.edit"]) && <AskToOpen shop={s.id} />}
        {all.some((w) => w.unfinished) && <><h3>Not finished yet</h3><ul className="setup-tasks">{all.filter((w) => w.unfinished).map((w) => <li key={`${w.kind}${w.id}`}><div><b>{w.name}</b><p className="soft">{w.unfinished}</p></div><a className="desk-act" href={`/admin/collections/${w.kind}/${w.id}`}>Open</a></li>)}</ul></>}</>
    }
    return <>
      {asked("done") && <p role="status" className="receipt">That is public now. {address && <a href={address} target="_blank" rel="noopener">Open the shop</a>}</p>}{asked("done") && <Stands say={stands.say} state={stands.state} />}
      {!open && needs.length > 0 ? <><p className="desk-bad">The shop can’t open yet. This is still missing:</p><Tasks part={{ ...part, tasks: needs }} shop={s.id} owner={owner} may can={() => true} /></> : <>
        {seen}
        {!some && <p>{all.length || changed ? "You may write here, and not publish. Ask somebody who runs the shop: its owner, administrator, manager or publisher." : "Nothing waits to be published."}</p>}
        {(some || all.length > 0) && <PublishAll key={`${at}${all.map((w) => w.at).join()}`} shop={s.id} name={s.name} at={at} first={!open} list={all} done={`${setupLink(s.key, "publish")}&done=1`} />}</>}
    </>
  }
}
const Stands = ({ say, state }: { say: string; state: string }) => <LookAgain say={say} waits={state === "waiting"} />

function Tasks({ part, shop, owner, may, can }: { part: Part; shop: number; owner: boolean; may: boolean; can: (t: Task) => boolean }) {
  const first = part.tasks.find((t) => !t.done && !t.waits && (owner || !t.owners) && can(t))
  return <ul className="setup-tasks">{part.tasks.map((t) => { const mine = may && !t.waits && (owner || !t.owners) && can(t); return <li key={t.id} data-done={t.done || undefined}>
    <div><b>{t.say}</b> {t.done ? <Badge tone="on">Done</Badge> : t.begun ? <Badge tone="part">Begun</Badge> : t.needed ? <Badge tone="part">Needed to open</Badge> : null}
      <p className="soft">{t.why}{!t.done && !mine && !t.waits && (t.owners ? " The platform owner does this." : " Somebody with another role in this shop does this.")}</p></div>
    {mine && (t.begin && !t.done ? <BeginIt shop={shop} what={t.begin} label={t.begin === "links" ? "Make the menu" : "Begin this page"} main={t === first} /> : <a className={t.done ? "desk-act" : `btn btn--size-small btn--style-${t === first ? "primary" : "secondary"}`} href={t.to}>{t.done ? "Change" : t.begun ? "Go on writing" : "Do this"}<span className="hide">: {t.say}</span></a>)}
  </li> })}</ul>
}
