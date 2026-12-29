import type { AdminViewServerProps } from "payload"
import { isOwner, isStopped, owns } from "../access"
import { forStaff } from "../called"
import { platformDomain } from "../hosts"
import { brandsToOpen, digitsOf, type Held, type Money, moneyOf, openingOn, type Plan, plansOffered, plansWritten, type Rates, ratesSaid, SAYS, type Waiting, type Way, wayOf, whatWaits } from "../opening"
import { accountsOn, justProven } from "../receiving"
import { whoAsks } from "../auth"
import { setupLink } from "../setup"
import { ACCOUNT, Confirm, nameOf } from "./accounts"
import { InviteOpener, NewAccount, NewShop, PlanChoice, PlanForm, RateForm, Settle, type Written } from "./opening-actions"
import { price } from "./orders"
import { Button } from "./request-actions"
import { dayOf } from "./when"
import { Badge, Card, Facts, PickShop, Table, Work } from "./work"

/** Opening a shop without the platform owner, and a shop's money and plan. What happens is in src/opening.ts and the back end. */
export const minor = (amount: number, currency: string) => price(amount / 10 ** digitsOf(currency), currency)
const share = (percent: number) => `${(percent / 100).toLocaleString("en", { maximumFractionDigits: 2 })}%`
/** What a plan costs, in one line. */
export const costs = (p: Pick<Plan["terms"], "price" | "percent" | "fixed" | "currency">) => [p.price ? `${minor(p.price, p.currency)} a month` : "Nothing each month", p.percent || p.fixed ? `${[p.percent && share(p.percent), p.fixed && minor(p.fixed, p.currency)].filter(Boolean).join(" and ")} of each sale` : "nothing of each sale"].join(", and ")
const most = (l: Plan["terms"]["limits"]) => ([["products", "products"], ["people", "people who work in it"], ["domains", "web domains of its own"]] as const).flatMap(([k, words]) => (l[k] === null ? [] : [`${l[k].toLocaleString("en")} ${words}`]))
/** Shopify's way: some days for nothing, then some months for little. */
const begins = (t: Plan["terms"]) => {
  if (!t.price) return ""
  const cheap = t.introMonths ? `${t.introMonths === 1 ? "the next month costs" : `the next ${t.introMonths} months cost`} ${minor(t.introPrice, t.currency)}${t.introMonths === 1 ? "" : " each"}` : ""
  return t.trialDays ? `The first ${t.trialDays} days cost nothing each month${cheap && `, and ${cheap}`}.` : cheap && `${cheap.replace("the next", "The first")}.`
}
const shown = (p: Plan) => ({ id: p.id, name: p.name, words: p.words, costs: costs(p.terms), trial: begins(p.terms), most: most(p.terms.limits), way: wayOf(p.terms), market: p.terms.marketplace })
export const Trouble = ({ error }: { error: unknown }) => { if (!(error instanceof Error && "status" in error)) throw error; return <p role="alert" className="desk-bad">{error.message}</p> }

export async function OpenPage(props: AdminViewServerProps) {
  const { req } = props.initPageResult, { payload, user } = req, owner = isOwner(user), brands = await brandsToOpen(payload, user)
  const frame = (inside: React.ReactNode) => <Work props={props} title="Open a new shop">{inside}</Work>
  if (!openingOn()) return frame(<p>{owner ? "Not switched on. The back end, a VAULT_KEY and a PLATFORM_DOMAIN come first: docs/architecture/OPENING-A-STORE.md." : "This isn't switched on here. Ask the platform owner for a new shop."}</p>)
  const plans: Record<number, Plan[]> = {}
  try { const of = new Map(await Promise.all([...new Set(brands.map((b) => b.country!))].map(async (c) => [c, await plansOffered(req, c)] as const))); for (const b of brands) plans[b.id] = of.get(b.country!)! } catch (error) { return frame(<Trouble error={error} />) }
  return frame(<>
    {!brands.length ? <p>{owner ? "No company may open shops by itself yet. Under Brands, open a company, tick “May open its own shops” and choose its country." : "You can’t open a shop now. The platform approves a company first, and then invites somebody who opens its shops."}</p>
      : !brands.some((b) => plans[b.id]!.length) ? <p>{owner ? "There is no plan to choose yet. The platform’s owner writes the plans and their prices first." : "Shops can’t be opened yet, because there is no plan to choose. The platform owner knows."}</p>
        : <Card title="A new shop" icon="shops"><p>You get a shop with an address of its own. Nobody sees it until you publish it.</p><NewShop brands={brands.filter((b) => plans[b.id]!.length).map((b) => ({ id: b.id, name: b.name, plans: plans[b.id]!.map(shown) }))} domain={platformDomain()!} /></Card>}
    {owner && brands.length > 0 && <Card title="Who may open shops" icon="brands"><p>These companies are approved. Invite the person who opens a company’s shops. They own every shop that they open.</p><InviteOpener brands={brands.map((b) => ({ id: b.id, name: b.name }))} /></Card>}
  </>)
}

export const typed = (amount: number, digits: number) => (amount ? (amount / 10 ** digits).toFixed(digits).replace(/\.0+$/, "") : "")
const WAY: Record<Way, string> = { month: "Each month", share: "Share of sales", both: "Both" }
const asTyped = (p: Plan): Written => { const t = p.terms, d = digitsOf(t.currency), n = (x: number | null) => (x === null ? "" : String(x)); return { id: p.id, name: p.name, words: p.words, currency: t.currency, price: typed(t.price, d), percent: typed(t.percent, 2), fixed: typed(t.fixed, d), trialDays: String(t.trialDays), introMonths: t.introMonths ? String(t.introMonths) : "", introPrice: typed(t.introPrice, d), marketplace: t.marketplace, products: n(t.limits.products), people: n(t.limits.people), domains: n(t.limits.domains) } }
/** The platform owner's: what businesses choose from, and what stands still until somebody of the platform looks. */
export async function PlansPage(props: AdminViewServerProps) {
  const { req } = props.initPageResult, { user } = req, frame = (inside: React.ReactNode) => <Work props={props} title="Plans">{inside}</Work>
  if (!isOwner(user)) return frame(<p>Only the platform owner writes the plans.</p>)
  if (!openingOn()) return frame(<p>Not switched on. The back end, a VAULT_KEY and a PLATFORM_DOMAIN come first: docs/architecture/OPENING-A-STORE.md.</p>)
  let plans: Plan[], waits: Waiting, money: Rates
  try { [plans, waits, money] = await Promise.all([plansWritten(req), whatWaits(req), ratesSaid(req)]) } catch (error) { return frame(<Trouble error={error} />) }
  const at = (key: string) => `/admin/money?shop=${encodeURIComponent(key)}`
  return frame(<>
    {(waits.stores.length > 0 || waits.accounts.length > 0) && <Card title="Waits for you" icon="setup"><ul>
      {waits.accounts.map((a) => <li key={a.id}><b>{a.business}</b> added an account at {a.bank} that ends in {a.last}, in the name of <b>{a.nameThere}</b>. {a.stores[0] ? <a href={at(a.stores[0].key)}>Look at it</a> : a.sells[0] && accountsOn() ? <><a href={`/business/${a.sells[0].place}/account`}>Look at it</a>. It sells in a store of somebody else.</> : "It has no shop yet."}</li>)}
      {waits.stores.map((s) => <li key={s.key}><b>{s.key}</b> of {s.business} stands still: {s.why.join(" ")} <a href={at(s.key)}>Look at it</a></li>)}
    </ul></Card>}
    <Card title="What businesses choose from" icon="setup">{plans.length ? <Table columns={[{ name: "Plan" }, { name: "Way to pay" }, { name: "Costs", label: true }, { name: "State" }, { name: "Do" }]} rows={plans.map((p) => ({ key: p.id, cells: [p.name, ((w) => (w ? WAY[w] : "Free"))(wayOf(p.terms)), `${costs(p.terms)}. ${begins(p.terms)}${p.terms.marketplace ? " For marketplaces." : ""}`, <Badge key="s" tone={p.offered ? "on" : "part"}>{p.offered ? "Offered" : "Not offered"}</Badge>, <Button key="d" path="/opening/plans" body={{ do: "offer", plan: p.id, offered: !p.offered }} label={p.offered ? "Stop offering" : "Offer it"} />] }))} /> : <p>No plan yet. Nobody can open a shop before there is one.</p>}
      <p className="soft">Shops keep the terms they agreed to. A change counts for whoever chooses the plan afterwards.</p>
      {plans.map((p) => <details key={p.id}><summary>Change {p.name}</summary><PlanForm plan={asTyped(p)} /></details>)}
    </Card>
    {(money.rates.length > 0 || money.missing.length > 0) && <Card title="Prices in a country’s own money" icon="money">
      <p>In Ghana a price may not stand in a foreign currency, so businesses there see and pay cedis. Each price is worked out from the plan’s own, in whole cedis. A plan with a price and no rate isn’t offered there, and neither is one with a fixed amount of each sale.</p>
      {[...money.missing.map((m) => ({ ...m, rate: null, at: null })), ...money.rates].map((r) => <div key={`${r.base} ${r.currency}`}><p>{r.rate ? <><b>1 {r.base} is {r.rate} {r.currency}</b>, since {dayOf(r.at)}. A new rate counts for every month that is charged after it.</> : <b role="status">Nobody has said yet how many {r.currency} one {r.base} is.</b>}</p><RateForm base={r.base} currency={r.currency} /></div>)}
    </Card>}
    <Card title="A new plan" icon="setup"><p>Nobody sees it until you offer it.</p><PlanForm /></Card>
  </>)
}

/** The shop that a page of its owner is about, and the frame with the others to choose from. */
export async function ownShop(props: AdminViewServerProps, title: string, page: string) {
  const { initPageResult: { req }, searchParams } = props, { payload, user } = req, asked = String([searchParams?.shop].flat()[0] ?? "")
  const found = openingOn() ? (await payload.find({ collection: "shops", where: { brand: { exists: true } }, draft: true, depth: 0, pagination: false, overrideAccess: true, sort: "name" })).docs.filter((s) => owns(user, s.id)) : []
  const shops = forStaff(found), shop = shops.find((s) => s.key === asked) ?? shops[0]
  const frame = (inside: React.ReactNode) => <Work props={props} title={shop ? `${title} of ${shop.name}` : title}>{shop && <div className="work-picks"><PickShop shops={shops.map((s) => ({ key: s.key, name: s.name }))} now={shop.key} page={page} link={(key) => `${page}?shop=${key}`} /></div>}{inside}</Work>
  return { frame, shop: shop && found.find((s) => s.id === shop.id)! }
}

export async function MoneyPage(props: AdminViewServerProps) {
  const { req } = props.initPageResult, { user } = req, { frame, shop } = await ownShop(props, "Money and plan", "/admin/money")
  if (!shop) return frame(<p>You own no shop that keeps its money and plan here.</p>)
  let m: Money | null
  try { m = await moneyOf(req, shop) } catch (error) { return frame(<Trouble error={error} />) }
  if (!m) return frame(<p>This shop was set up by the platform owner, who looks after its money.</p>)
  const path = `/shops/${shop.id}/opening`, stopped = isStopped(user, shop.id), may = !stopped, fresh = justProven(await whoAsks(req.headers)), now = m.choices.find((c) => c.counts), next = m.choices.find((c) => !c.counts), account = (id?: string) => m.accounts.find((a) => a.id === id), at = account(now?.account), then = account(next?.account)
  return frame(<>
    {stopped && <p className="desk-bad">The platform has suspended this company. You can look at everything here, and change nothing.</p>}
    {m.state.stuck && <p role="alert" className="desk-bad">Something couldn’t be made for this shop. {isOwner(user) ? <Button path={path} body={{ do: "again" }} label="Try again" /> : "The platform sees it and looks at it. You have nothing to do."}</p>}
    <p role="status" className={m.state.pays ? "receipt" : "soft"}>{m.state.pays ? "Customers can pay in this shop." : m.state.missing.length ? `Customers can’t pay yet. ${SAYS[m.state.missing[0]!]}` : m.state.ready ? "Everything is there. Customers can pay as soon as the shop is public." : "The shop is still being made. That takes about a minute."}{!m.state.pays && m.state.ready && <> <a href={setupLink(shop.key, "publish")}>Publish it</a></>}</p>
    <Card title="Where your money goes" icon="money">
      {at ? <Facts list={[["Now", `${nameOf(at)}`], ["Name on it", at.nameThere], ["State", <Badge key="s" tone={ACCOUNT[at.status][1]}>{ACCOUNT[at.status][0]}</Badge>], ["", at.test ? "Made for trying: no real money goes there." : null]]} /> : <p>Nobody can pay in your shop before you say where the money goes.</p>}
      {then && next && <div className="people-says"><p><b>From {dayOf(next.countsFrom)} your money goes to {nameOf(then)}.</b> It waits, so that you notice when somebody else did this. Wasn’t it you? Take it back, and tell the platform owner.</p>{may && <Button path={path} body={{ do: "take-back" }} label="Take it back" />}</div>}
      {m.accounts.length > 0 && (m.accounts.length > 1 || isOwner(user)) && <Table columns={[{ name: "Account" }, { name: "Name on it", label: true }, { name: "State" }, { name: "Do" }]} rows={m.accounts.map((a) => ({ key: a.id, cells: [nameOf(a), a.nameThere ?? "–", <Badge key="s" tone={ACCOUNT[a.status][1]}>{ACCOUNT[a.status][0]}</Badge>,
        <span key="d" className="people-do">{may && fresh && !next && a.id !== now?.account && a.status !== "stopped" && <Button path={path} body={{ do: "choose", account: a.id }} label="Use this one" ask={now ? "Your money goes there in a few days, and until then to the account of now. Go on?" : undefined} />}{isOwner(user) && a.status !== "usable" && <Button path={path} body={{ do: "allow", account: a.id }} label="Allow" ask={`Did you check that “${a.nameThere}” belongs to this company?`} />}{isOwner(user) && a.status !== "stopped" && <Button path={path} body={{ do: "stop", account: a.id }} label="Stop" ask="Nobody can pay in shops with this account from now on. Stop it?" />}</span>] }))} />}
      {may && (!fresh ? <Confirm to={`/admin/money?shop=${shop.key}`} /> : m.currency && m.banks.length ? <details open={!m.accounts.length}><summary>{m.accounts.length ? "Add another account" : "Add an account"}</summary><NewAccount path={path} currency={m.currency} banks={m.banks} /></details> : <p className="soft">{m.currency ? "The list of banks can’t be read now, so no account can be added. Try again later." : "The payment service doesn’t pay out in your company’s country yet, so no account can be added. The platform owner can help."}</p>)}
    </Card>
    <Card title="Plan" icon="setup">
      {m.plan.now ? <Facts list={[["Now", m.plan.now.name], ["Costs", costs(m.plan.now)], ["First month to pay", first(m.plan.now)], ["Lower price", m.plan.now.introUntil && Date.parse(m.plan.now.introUntil) > Date.now() ? `${minor(m.plan.now.introPrice, m.plan.now.currency)} a month until ${dayOf(m.plan.now.introUntil)}` : null], ["At most", most(m.plan.now.limits).join(", ")], ["Next", m.plan.next && `${m.plan.next.name}, from ${dayOf(m.plan.next.countsFrom)}`]]} /> : <p>No plan yet.</p>}
      {may && m.plan.offered.some((p) => p.id !== m.plan.now?.plan || m.plan.next) && <details><summary>Change the plan</summary><PlanChoice path={path} plans={m.plan.offered.map((p) => { const x = shown(p); return { ...x, trial: m.plan.trialUsed ? "" : x.trial } })} now={m.plan.now?.plan ?? null} /></details>}
      {m.plan.charges.length > 0 && <Table columns={[{ name: "Month from" }, { name: "Amount", num: true }, { name: "State" }, ...(isOwner(user) ? [{ name: "Do" }] : [])]} rows={m.plan.charges.map((c) => ({ key: c.id, cells: [dayOf(c.firstDay), minor(c.amount, c.currency), c.test ? "Only a trial, nothing to pay" : { open: "To pay", paid: "Paid", waived: "Let go" }[c.status], ...(isOwner(user) ? [c.status === "open" && !c.test ? <Settle key="d" path={path} charge={c.id} /> : ""] : [])] }))} />}
    </Card>
  </>)
}
const first = (p: Held) => (!p.price ? null : Date.parse(p.paysFrom) > Date.now() ? `From ${dayOf(p.paysFrom)}. Until then you try it for nothing` : dayOf(p.paysFrom))
