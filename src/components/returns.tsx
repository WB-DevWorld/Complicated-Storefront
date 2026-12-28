import { randomUUID } from "node:crypto"
import Link from "next/link"
import { Notice } from "@/components"
import { kindOf } from "@/lib/medusa"
import type { place } from "@/lib/page"
import type { Part } from "@/lib/order-parts"
import { canGoBack, CONDITIONS, draftOf, LONGEST_NOTE, mayAsk, REASONS, type Returnable, UUID, wasSent } from "@/lib/returns"
import { Once } from "./catalogue/once"
import { Email } from "./email"
import { PageLinks } from "./page-links"

type Where = ReturnType<typeof place>
/** The way from an order's page to its form. `here` is the order's own page. */
export function ReturnLink({ w: { shop, t }, o, here }: { w: Where; o: Returnable; here: string }) {
  return mayAsk(shop, o) ? <section className="again"><h2>{t.returnTitle}</h2><p><Link className="button quiet" href={`${here}/return`} prefetch={false}>{t.returnGo}</Link></p></section> : null
}
/** The form, or the answer that the request has arrived. `part`: for the goods of this seller alone, who gets it. `again`: the key of a form that may have arrived. */
export async function ReturnRequest({ w, o: whole, here, sent, error, part, again }: { w: Where; o: Returnable; here: string; sent?: string; error?: string; part?: Part; again?: string }) {
  const o = part ? { ...whole, items: canGoBack(part) } : whole
  const { shop, t } = w, { phone, email } = shop.brand, back = <p><Link href={here} prefetch={false}>{t.returnBack}</Link></p>
  const contact = <p>{t.mailAsk} {phone && <a href={`tel:${phone}`}>{phone}</a>} {email && <Email to={email} />}</p>
  if (wasSent(shop, o, sent)) return <>{back}<div className="panel" role="status"><h1>{part ? t.backSent : t.returnSent}</h1><p>{t.orderNo}: <strong>{o.display_id}</strong></p><p>{part ? t.backSentBody : t.returnSentBody}</p>{contact}</div></>
  if (part ? !part.known?.returnable || !shop.returnRequests : !mayAsk(shop, o)) return <>{back}<div className="panel"><h1>{t.returnTitle}</h1><p>{part ? t.e_return_over : t.returnNotNow}</p>{contact}</div></>
  const draft = await draftOf(shop, o), typed = draft?.fields ?? {}, only = o.items.length === 1 && o.items[0]!.quantity === 1
  return <>
    {back}<h1>{t.returnTitle}</h1>
    <Notice t={t} code={error} />{error && draft?.noteLost ? <p>{t.returnNoteLost}</p> : error === "return_failed" && draft && <p>{t.returnKept}</p>}{/^return_(failed|enough)$/.test(error ?? "") && contact}
    <Once className="panel form returning" method="post" action={`${here}/return/send`}>
      {part && <><input type="hidden" name="part" value={part.known!.id} /><input type="hidden" name="key" value={error && again && UUID.test(again) ? again : randomUUID()} /></>}
      <p>{t.orderNo} {o.display_id}. {part ? t.backIntro : t.returnIntro}</p>{part && <p>{t.soldBy} <strong>{part.seller}</strong></p>}<PageLinks w={w} of={["returns"]} />
      <fieldset><legend>{t.returnWhich}</legend><p className="soft">{t.returnZero}</p>
        {o.items.map((i) => <label key={i.id} className="many"><span>{i.product_title}{kindOf(i) && <span className="soft"> {kindOf(i)}</span>}<span className="soft"> ({t.returnOf} {i.quantity})</span></span>
          <input type="number" name={`r.${i.id}`} min={0} max={i.quantity} inputMode="numeric" defaultValue={typed[`r.${i.id}`] || (only ? 1 : 0)} /></label>)}
      </fieldset>
      <label>{t.returnReason}<select name="reason" required defaultValue={typed.reason ?? ""}><option value="">{t.returnChoose}</option>{REASONS.map((r) => <option key={r} value={r}>{t[`return_${r}`]}</option>)}</select></label>
      <label>{t.returnCondition}<select name="condition" required defaultValue={typed.condition ?? ""}><option value="">{t.returnChoose}</option>{CONDITIONS.map((c) => <option key={c} value={c}>{t[`goods_${c}`]}</option>)}</select></label>
      <label>{t.returnNote}<textarea name="note" rows={4} maxLength={LONGEST_NOTE} defaultValue={typed.note} /></label>
      <button>{t.returnSend}</button>
    </Once>
  </>
}
