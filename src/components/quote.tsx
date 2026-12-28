import Link from "next/link"
import { Notice } from "@/components"
import { shownCode } from "@/lib/catalogue"
import { money } from "@/lib/money"
import type { place } from "@/lib/page"
import { type Contact, type Draft, LONGEST_NOTE, type Wanted } from "@/lib/quotes"
import { newMark } from "@/lib/requests"
import { MOST_PIECES, writeShared } from "@/lib/shared-basket"
import { Once } from "./catalogue/once"
import { Email } from "./email"
import { PageLinks } from "./page-links"

type Props = { w: ReturnType<typeof place>; currency: string; list: Wanted[]; gone: number; error?: string; draft?: Draft; /** Of the signed-in customer. */ known: Partial<Contact> }
export function QuoteForm({ w, currency, list, gone, error, draft, known }: Props) {
  const { shop, lang, t, path } = w, typed = { ...known, ...draft?.fields }, { phone, email } = shop.brand
  const box = (name: keyof Contact, label: string, autoComplete: string, type = "text", required = true, most = 140) =>
    <label>{label}<input name={name} type={type} autoComplete={autoComplete} required={required} maxLength={most} defaultValue={typed[name]} /></label>
  return <>
    <h1>{t.quoteTitle}</h1>
    <Notice t={t} code={error} />{error && draft && <p>{draft.noteLost ? t.quoteNoteLost : t.quoteKept}</p>}
    {/^quote_(failed|enough)$/.test(error ?? "") && <p>{t.quoteContact} {phone && <a href={`tel:${phone}`}>{phone}</a>} {email && <Email to={email} />}</p>}
    {gone > 0 && <p className="notice" role="status">{t.quoteGone} {gone}</p>}
    <Once className="panel form returning" method="post" action={`${path}/quote/send`}>
      <input type="hidden" name="mark" value={draft?.mark || newMark()} />
      <p>{t.quoteIntro}</p>
      <input type="hidden" name="p" value={writeShared(list.map((l) => ({ variant_id: l.v.id, quantity: l.quantity }))) ?? ""} />
      <fieldset><legend>{t.quoteGoods}</legend><p className="soft">{t.quoteZero}</p>
        {list.map(({ p, v, quantity, name, each }) => <div className="many" key={v.id}>
          <span><Link href={`${path}/products/${encodeURIComponent(p.handle)}?v=${encodeURIComponent(v.id)}`} prefetch={false}>{name}</Link>{shownCode(v) && <span className="soft"> {shownCode(v)}</span>}<br /><span className="soft">{each === null ? t.quoteNoPrice : `${t.quoteNow}: ${money(each, currency, lang)}`}</span></span>
          <input type="number" name={`q.${v.id}`} aria-label={`${t.quotePieces}, ${name}`} min={0} max={MOST_PIECES} inputMode="numeric" defaultValue={quantity} />
        </div>)}
      </fieldset>
      <fieldset><legend>{t.quoteWho}</legend>
        {box("name", t.quoteName, "name")}{box("business", t.quoteBusiness, "organization", "text", false)}{box("tin", t.quoteTin, "off", "text", false)}
        {box("email", t.email, "email", "email", true, 200)}{box("phone", t.phone, "tel", "tel")}{box("town", t.city, "address-level2")}
      </fieldset>
      <label>{t.quoteNote}<textarea name="note" rows={4} maxLength={LONGEST_NOTE} defaultValue={typed.note} /></label>
      <PageLinks w={w} of={["privacy"]} />
      <button>{t.quoteSend}</button>
    </Once>
  </>
}
