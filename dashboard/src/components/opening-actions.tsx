"use client"
import { useRouter } from "next/navigation"
import { type FormEvent, useEffect, useState } from "react"
import { useDo } from "./request-actions"
import { send } from "./send"

const Bad = ({ children }: { children: string }) => (children ? <p role="alert" className="desk-bad">{children}</p> : null)
type Shown = { id: string; name: string; words: string; costs: string; /** What the first weeks and months cost, once for each company. */ trial: string; most: string[]; way: "month" | "share" | "both" | null; /** Also for a marketplace. */ market: boolean }
const WAYS = [["month", "A fixed price each month", "The same every month, whatever you sell."], ["share", "A share of each sale", "Nothing to pay until you sell."], ["both", "A lower price each month, and a smaller share of each sale", "Some of each."]] as const
/** First how to pay, then the plans of that way. Without two ways to choose from, only the plans. */
function Plans({ plans, now }: { plans: Shown[]; now?: string | null }) {
  const ways = WAYS.filter(([w]) => plans.some((p) => p.way === w)), [way, setWay] = useState(plans.find((p) => p.id === now)?.way ?? ways[0]?.[0] ?? null), these = plans.filter((p) => p.way === way || p.way === null)
  return <>
    {ways.length > 1 && <fieldset className="people-roles"><legend>How do you want to pay?</legend>{ways.map(([w, name, words]) => <label key={w}><input type="radio" name="way" value={w} checked={way === w} onChange={() => setWay(w)} /> <span><b>{name}</b> <small>{words}</small></span></label>)}</fieldset>}
    <fieldset className="people-roles" key={way}><legend>Plan</legend>{these.map((p, i) => <label key={p.id}><input type="radio" name="plan" value={p.id} required defaultChecked={these.some((x) => x.id === now) ? p.id === now : i === 0} /> <span><b>{p.name}{p.id === now ? ", the one you have" : ""}</b> <small>{p.costs}.{p.trial && ` ${p.trial}`}{p.most.length > 0 && ` At most ${p.most.join(", ")}.`} {p.words}</small></span></label>)}</fieldset>
  </>
}
const keyOf = (name: string) => name.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^[^a-z]+/, "").slice(0, 32).replace(/-+$/, "")

export function NewShop({ brands, domain }: { brands: { id: number; name: string; plans: Shown[] }[]; domain: string }) {
  // What a plan costs goes by the company's country.
  const [of, setOf] = useState(brands[0]!), [name, setName] = useState(""), [typed, setTyped] = useState<string | null>(null), [busy, setBusy] = useState(false), [bad, setBad] = useState(""), [many, setMany] = useState(false), key = typed ?? keyOf(name), forMarkets = of.plans.filter((p) => p.market), market = many && forMarkets.length > 0
  const go = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault(); const form = new FormData(event.currentTarget); setBusy(true); setBad("")
    try { location.assign((await send<{ to: string }>("/opening/start", { brand: of.id, name, key, kind: market ? "marketplace" : "single", plan: form.get("plan") })).to) } catch (e) { setBad((e as Error).message); setBusy(false) }
  }
  return <form className="people-form" onSubmit={go}>
    {brands.length > 1 && <label>Company <select value={of.id} onChange={(e) => setOf(brands.find((b) => b.id === Number(e.target.value))!)}>{brands.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}</select></label>}
    <label>The name customers see <input value={name} onChange={(e) => setName(e.target.value)} required maxLength={80} autoComplete="off" /></label>
    <label>Its short name <input value={key} onChange={(e) => setTyped(e.target.value.toLowerCase())} required maxLength={32} pattern="[a-z][a-z0-9-]{0,30}[a-z0-9]" autoComplete="off" autoCapitalize="none" spellCheck={false} /><small>{key ? `Its address: ${key}.${domain}. ` : ""}It can’t be changed once the shop is public.</small></label>
    {forMarkets.length > 0 && <fieldset className="people-roles"><legend>Who sells in it?</legend>
      <label><input type="radio" name="kind" checked={!market} onChange={() => setMany(false)} /> <span><b>Only this company</b> <small>A shop of its own. Customers see no other seller.</small></span></label>
      <label><input type="radio" name="kind" checked={market} onChange={() => setMany(true)} /> <span><b>Other businesses too</b> <small>A marketplace. You can sell in it yourself. Others can apply once the platform has opened it to sellers, and each of them is checked first.</small></span></label></fieldset>}
    <Plans key={`${of.id} ${market}`} plans={market ? forMarkets : of.plans} />
    <button className="btn btn--style-primary btn--size-medium" disabled={busy}>{busy ? "One moment…" : "Make the shop"}</button><Bad>{bad}</Bad>
  </form>
}

/** Asks until the shop is made, and then shows the page as it is now. */
export function Making({ shop }: { shop: number }) {
  const router = useRouter(), [late, setLate] = useState(false)
  useEffect(() => {
    let stop = false, tries = 0, timer: ReturnType<typeof setTimeout>
    const look = async () => {
      const said = await send<{ made: boolean; stuck: boolean }>(`/shops/${shop}/opening`, { do: "look" }).catch(() => null)
      if (stop) return
      if (said?.made || said?.stuck) return router.refresh()
      if (++tries > 5) setLate(true)
      timer = setTimeout(look, Math.min(30_000, 1500 * 2 ** Math.min(tries, 5)))
    }
    void look()
    return () => { stop = true; clearTimeout(timer) }
  }, [shop, router])
  return <p role="status" className="soft">{late ? "This takes longer than usual. You can go on with the other steps, and come back later." : "Your shop is being made. That takes about a minute, and you can go on with the other steps meanwhile."}</p>
}

type Look = { nameThere: string; bank: string; same: boolean }
/** Two steps: the bank says whose account it is, and the person says yes to that name. */
export function NewAccount({ path, currency, banks }: { path: string; currency: string; banks: { code: string; name: string; way: "bank" | "mobile_money" }[] }) {
  const [way, setWay] = useState<"bank" | "mobile_money">(banks.some((b) => b.way === "mobile_money") ? "mobile_money" : "bank"), [bank, setBank] = useState(""), [account, setAccount] = useState(""), [seen, setSeen] = useState<Look | null>(null), [asking, setAsking] = useState(false), [wrong, setWrong] = useState(""), { go, busy, bad } = useDo(path)
  const ask = async (event: FormEvent) => { event.preventDefault(); setAsking(true); setWrong(""); try { setSeen(await send<Look>(path, { do: "name", currency, bank, account })) } catch (e) { setWrong((e as Error).message) } finally { setAsking(false) } }
  if (seen) return <div className="people-form" role="group" aria-label="Is this your account?">
    <p>The account at {seen.bank} that ends in {account.replace(/\D/g, "").slice(-4)} belongs to <b>{seen.nameThere}</b>. Is that right?</p>
    {!seen.same && <p className="soft">This name is another than your business’s. You can still add it. The platform looks at it before customers can pay.</p>}
    <span className="people-do"><button type="button" className="btn btn--style-primary btn--size-medium" disabled={busy} onClick={async () => { if (await go({ do: "add", currency, bank, account, nameThere: seen.nameThere })) { setSeen(null); setAccount("") } }}>Yes, add this account</button><button type="button" className="btn btn--style-secondary btn--size-medium" disabled={busy} onClick={() => setSeen(null)}>No, go back</button></span>{bad}</div>
  return <form className="people-form" onSubmit={ask}>
    {new Set(banks.map((b) => b.way)).size > 1 && <fieldset><legend>Where is it?</legend>{([["mobile_money", "Mobile Money"], ["bank", "A bank"]] as const).map(([w, name]) => <label key={w}><input type="radio" name="way" checked={way === w} onChange={() => { setWay(w); setBank("") }} /> {name}</label>)}</fieldset>}
    <label>{way === "bank" ? "Bank" : "Network"} <select value={bank} onChange={(e) => setBank(e.target.value)} required><option value="">Choose one</option>{banks.filter((b) => b.way === way).map((b) => <option key={b.code} value={b.code}>{b.name}</option>)}</select></label>
    <label>{way === "bank" ? "Account number" : "Phone number of the wallet"} <input value={account} onChange={(e) => setAccount(e.target.value)} inputMode="numeric" autoComplete="off" required minLength={8} maxLength={30} /><small>It goes to the payment service and is not kept here. You see only its last digits afterwards.</small></label>
    <button className="btn btn--style-primary btn--size-medium" disabled={asking}>{asking ? "Asking the bank…" : "Show the name on it"}</button><Bad>{wrong}</Bad>
  </form>
}
export function PlanChoice({ path, plans, now }: { path: string; plans: Shown[]; now: string | null }) {
  const { go, busy, bad } = useDo(path)
  return <form className="people-form" onSubmit={(e) => { e.preventDefault(); void go({ do: "plan", plan: new FormData(e.currentTarget).get("plan") }) }}><Plans plans={plans} now={now} /><p className="soft">When this month is charged already, the new plan begins with the next one.</p><button className="btn btn--style-primary btn--size-medium" disabled={busy}>Choose this plan</button>{bad}</form>
}
export type Written = { id: string; name: string; words: string; currency: string; price: string; percent: string; fixed: string; trialDays: string; introMonths: string; introPrice: string; marketplace: boolean; products: string; people: string; domains: string }
/** One plan of the platform's own. The amounts go as they are typed; the server reads them. */
export function PlanForm({ plan }: { plan?: Written }) {
  const { go, busy, bad } = useDo("/opening/plans"), box = (name: keyof Written, label: string, more: React.InputHTMLAttributes<HTMLInputElement> = {}, small = "") => <label>{label} <input name={name} defaultValue={plan?.[name] as string | undefined} autoComplete="off" {...more} />{small && <small>{small}</small>}</label>
  return <form className="people-form" onSubmit={async (e) => { e.preventDefault(); const form = e.currentTarget, x = Object.fromEntries(new FormData(form)); if (await go({ ...x, marketplace: x.marketplace === "on", ...(plan ? { plan: plan.id } : {}) }) && !plan) form.reset() }}>
    {box("name", "Name", { required: true, maxLength: 80 })}{box("words", "A few words about it", { maxLength: 500 })}
    {box("currency", "Currency", { required: true, pattern: "[A-Z]{3}", maxLength: 3 }, "Three capital letters, such as USD. With a fixed amount of each sale, only shops that sell in this currency can use the plan.")}
    {box("price", "Price for each month", { inputMode: "decimal" }, "Empty: nothing. With a price only, a share only or both, the plan stands under that way to pay. Write one plan for each way you want to offer.")}{box("percent", "Share of each sale, in percent", { inputMode: "decimal" })}{box("fixed", "Fixed amount of each sale", { inputMode: "decimal" })}
    {box("trialDays", "Days without paying the monthly price", { inputMode: "numeric" }, "Once for each company.")}
    {box("introMonths", "Months at a lower price after that", { inputMode: "numeric" })}{box("introPrice", "The lower price for each of them", { inputMode: "decimal" })}
    <fieldset><legend>At most</legend>{box("products", "Products", { inputMode: "numeric" })}{box("people", "People who work in it", { inputMode: "numeric" })}{box("domains", "Web domains of its own", { inputMode: "numeric" })}<small>Empty: as many as they like. The number of products counts what the store sells itself, and not its sellers' offers.</small></fieldset>
    <fieldset><legend>Kind of shop</legend><label><input type="checkbox" name="marketplace" defaultChecked={plan?.marketplace} /> Also for a marketplace, where other businesses sell too</label></fieldset>
    <button className="btn btn--style-primary btn--size-medium" disabled={busy}>{plan ? "Save" : "Write the plan"}</button>{bad}</form>
}
/** How much of a country's money one of the plan's currency is. */
export function RateForm({ base, currency }: { base: string; currency: string }) {
  const { go, busy, bad } = useDo("/opening/plans")
  return <form className="people-form" onSubmit={async (e) => { e.preventDefault(); const form = e.currentTarget; if (await go({ do: "rate", base, currency, rate: new FormData(form).get("rate") })) form.reset() }}>
    <label>{currency} for one {base} <input name="rate" inputMode="decimal" required autoComplete="off" maxLength={16} /></label><button className="btn btn--style-secondary btn--size-medium" disabled={busy}>Use this rate</button>{bad}</form>
}
export function Settle({ path, charge }: { path: string; charge: string }) {
  const { go, busy, bad } = useDo(path), [why, setWhy] = useState(""), press = (how: "paid" | "waived") => () => void go({ do: "settle", charge, how, why })
  return <span className="people-do"><input value={why} onChange={(e) => setWhy(e.target.value)} aria-label="Why, or how it was paid" placeholder="Why, or how it was paid" maxLength={300} /><button type="button" className="btn btn--style-secondary btn--size-small" disabled={busy || !why.trim()} onClick={press("paid")}>It is paid</button><button type="button" className="btn btn--style-secondary btn--size-small" disabled={busy || !why.trim()} onClick={press("waived")}>Let it go</button>{bad}</span>
}
export function InviteOpener({ brands }: { brands: { id: number; name: string }[] }) {
  const [link, setLink] = useState(""), [bad, setBad] = useState(""), [busy, setBusy] = useState(false)
  const go = async (event: FormEvent<HTMLFormElement>) => { event.preventDefault(); const form = new FormData(event.currentTarget); setBusy(true); setBad(""); setLink(""); try { setLink((await send<{ link: string }>("/people/invite-opener", { brand: Number(form.get("brand")), note: form.get("note") })).link) } catch (e) { setBad((e as Error).message) } finally { setBusy(false) } }
  return <form className="people-form" onSubmit={go}>
    <label>Company <select name="brand">{brands.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}</select></label>
    <label>Whom it is for, as a note to yourself <input name="note" maxLength={80} autoComplete="off" /></label>
    <button className="btn btn--style-secondary btn--size-medium" disabled={busy}>Make an invitation link</button><Bad>{bad}</Bad>
    {link && <div role="status" className="people-link"><p><b>Send this link to the person yourself.</b> It shows only now, works once and for seven days.</p><input readOnly value={link} aria-label="Invitation link" onFocus={(e) => e.currentTarget.select()} /></div>}
  </form>
}
