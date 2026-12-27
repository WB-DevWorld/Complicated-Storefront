"use client"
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
