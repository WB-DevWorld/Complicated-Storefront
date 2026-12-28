import { WithEmail } from "@/components/email"
import type { Metadata } from "next"
import { notFound } from "next/navigation"
import { customerId, mayDo, NoCustomer } from "@/auth/customer"
import { Area } from "@/auth/area"
import { CantCheck, customerPart } from "@/auth/parts"
import { signedIn } from "@/auth/session"
import { draftOf, provenEmail, tradeForm, tradeStands } from "@/auth/trade-request"
import { Notice } from "@/components"
import { one, type Params, type Search, where } from "@/lib/page"
import { unseal } from "@/lib/session"

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  return { title: (await where(params)).t.tradeTitle, robots: { index: false } }
}
export default async function Trade({ params, searchParams }: { params: Params; searchParams: Search }) {
  const w = await where(params)
  const { shop, t, path } = w, here = `${path}/account/trade`
  if (!tradeForm(w)) notFound()
  const s = await signedIn(w, here)
  if (s.state !== "active") return <CantCheck w={w} path={here} />
  const { sent, kept, error } = await searchParams, reference = unseal(`${shop.id}|trade|${s.person.id}`, one(sent)), number = unseal(`${shop.id}|trade-kept|${s.person.id}`, one(kept))
  const done = (reference: string) => <Area w={w} title={t.tradeSent} at="/trade"><div className="panel" role="status"><p>{t.tradeSentBody}</p><p>{t.tradeReference}: <strong>{reference}</strong></p></div></Area>
  if (reference) return done(reference)
  // Our back end has it. How far it is, is asked anew each time: the address only says which one it is.
  if (number) {
    const now = await tradeStands(shop, number).catch(() => undefined)
    if (now?.state === "sent" && now.reference) return done(now.reference)
    return <Area w={w} title={now === null ? t.tradeTitle : t.tradeSent} at="/trade"><div className="panel" role="status"><p>{now === null ? t.tradeGone : now ? { received: t.tradeReceived, waiting: t.tradeWaits, stopped: t.tradeStopped, sent: t.tradeSentBody }[now.state] : t.tradeUnseen}</p></div></Area>
  }
  const typed = draftOf(shop, s.person)
  const box = (name: string, label: string, autoComplete = "off", type = "text", required = true) =>
    <label>{label}<input name={name} type={type} autoComplete={autoComplete} required={required} maxLength={140} defaultValue={typed[name]} /></label>
  const words = (name: string, label: string) => <label>{label}<textarea name={name} rows={4} required maxLength={2000} defaultValue={typed[name]} /></label>
  return <Area w={w} title={t.tradeTitle} at="/trade">
    {one(error) === "not_sent" ? <p className="notice" role="alert">{t.tradeNotSent}</p> : <Notice t={t} code={one(error)} />}
    {await customerPart(w, async () => { if (!(await mayDo(shop, s.person, "trade"))) throw new NoCustomer("closed"); await customerId(shop, s.person); return provenEmail(s.person) }, (email) => <form className="panel form" method="post" action={`${here}/send`}>
      <p className="soft">{t.tradeNote}</p><p>{t.email}: <strong><WithEmail>{email}</WithEmail></strong></p><input type="hidden" name="request_id" value={typed.request_id} />
      {box("business_name", t.tradeBusiness, "organization")}{box("contact_name", t.tradeContact, "name")}{box("phone", t.phone, "tel", "tel")}
      {box("town", t.city, "address-level2")}{box("region", t.province, "address-level1")}{box("tin", t.tradeTin)}{box("registration_number", t.tradeRegistration, "off", "text", false)}
      {words("what_the_business_does", t.tradeDoes)}{words("what_and_how_much", t.tradeBuys)}
      <button>{t.tradeSend}</button>
    </form>)}
  </Area>
}
