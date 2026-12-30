"use client"
import { sure } from "./sure"
import { useState } from "react"
import { useDo } from "./request-actions"

/** The form of one referral partner while the back end keeps them. It and partners.ts decide what is taken. */
export function PartnerForm({ path, now, to }: { path: string; /** The partner as it is. Without it, a new one is made. */ now?: { code: string; name: string; email: string | null; until: string | null; note: string | null }; /** Where to go afterwards. */ to: string }) {
  const { go, busy, bad } = useDo(path)
  return <form className="people-form" onSubmit={(e) => { e.preventDefault(); void go({ do: now ? "change" : "make", ...(now ? { code: now.code } : {}), ...Object.fromEntries([...new FormData(e.currentTarget)].map(([k, v]) => [k, String(v)])) }, to) }}>
    <label>Partner’s name <input name="name" defaultValue={now?.name} maxLength={120} required /></label>
    {!now && <label>Code <input name="code" maxLength={8} placeholder="KOFI2345" /><small className="soft">4 to 8 letters and digits. Empty: one is made. It can't be changed later, because orders carry it.</small></label>}
    <label>Partner’s email <input name="email" type="email" defaultValue={now?.email ?? ""} maxLength={254} /><small className="soft">Orders with this email are shown apart and don't count, so that nobody is rewarded for buying from themselves.</small></label>
    <label>Last day it counts <input name="until" type="date" defaultValue={now?.until ?? ""} /><small className="soft">To stop a partner, choose a day. Orders after it don't count, and earlier ones stay. Better than deleting, which also takes the earlier orders off the list.</small></label>
    <label>Note for staff <textarea name="note" rows={3} defaultValue={now?.note ?? ""} maxLength={1000} /></label>
    <span className="people-do"><button className="btn btn--style-primary btn--size-medium" disabled={busy}>{now ? "Save" : "Add the partner"}</button></span>{bad}
  </form>
}

/** What a partner earns from some day on. Earlier terms stay beside it. */
export function TermsForm({ path, code, today }: { path: string; code: string; today: string }) {
  const { go, busy, bad } = useDo(path), [done, setDone] = useState(0)
  return <form key={done} className="people-form" onSubmit={async (e) => { e.preventDefault(); if (await go({ do: "terms", code, ...Object.fromEntries([...new FormData(e.currentTarget)].map(([k, v]) => [k, String(v)])) })) setDone(done + 1) }}>
    <label>Percentage <input name="rate" inputMode="decimal" maxLength={6} required /><small className="soft">Of the goods, after discounts, without tax and delivery. 0 means that orders earn nothing.</small></label>
    <label>Days to wait <input name="waitingDays" inputMode="numeric" maxLength={3} required /><small className="soft">Counted from the day of the order. Until then nothing can be approved. Choose the time in which customers may send goods back.</small></label>
    <label>For orders from <input name="from" type="date" defaultValue={today} required /><small className="soft">Orders before this day keep the terms they had.</small></label>
    <span className="people-do"><button className="btn btn--style-primary btn--size-medium" disabled={busy}>Set these terms</button></span>{bad}
  </form>
}
/** Once staff have written it into ERPNext. */
export function HandOn({ path, code, pay, said }: { path: string; code: string; pay: { currency: string; amount: number; upTo: string }; /** The amount in words. */ said: string }) {
  const { go, busy, bad } = useDo(path)
  return <form className="people-form" onSubmit={async (e) => { e.preventDefault(); const reference = String(new FormData(e.currentTarget).get("reference") ?? ""); if (await sure(`Hand on ${said} as ${reference}? It then leaves this list and can't be changed here.`)) void go({ do: "hand-on", code, reference, currency: pay.currency, amount: pay.amount, upTo: pay.upTo }) }}>
    <label>{`ERPNext’s number for ${said}`} <input name="reference" maxLength={100} required /></label>
    <span className="people-do"><button className="btn btn--style-primary btn--size-medium" disabled={busy}>Handed on to ERPNext</button></span>{bad}
  </form>
}
