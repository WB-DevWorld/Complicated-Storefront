"use client"
import { useEffect, useState } from "react"
import type { Role } from "../access"
import { send } from "./send"

const MAY: Record<Role, string> = { owner: "run the shop: change and publish it, invite and remove staff, and see its orders", publisher: "change the shop's look and words, and publish them", editor: "prepare changes to the shop's look and words, for somebody else to publish", orders: "see the shop's orders and customers" }
type Seen = { role: Role; by: string; shops: string[]; session: "active" | "signed-out" | "unavailable"; person: string | null }
const KEPT = "invitation"

/** The link's secret is after the #. It is taken out of the address at once, and kept in this tab while the person signs in. */
export function Invitation() {
  const [token, setToken] = useState(""), [seen, setSeen] = useState<Seen | null>(null), [bad, setBad] = useState(""), [busy, setBusy] = useState(false), [done, setDone] = useState(false)
  useEffect(() => {
    const given = location.hash.slice(1)
    if (given) { sessionStorage.setItem(KEPT, given); history.replaceState(null, "", location.pathname) }
    const now = given || sessionStorage.getItem(KEPT) || ""
    setToken(now)
    send<Seen>("/invitation/look", { token: now }).then(setSeen, (e: Error) => setBad(e.message))
  }, [])
  const accept = async () => {
    setBusy(true); setBad("")
    try { await send("/invitation/accept", { token }); sessionStorage.removeItem(KEPT); setDone(true) } catch (e) { setBad((e as Error).message) } finally { setBusy(false) }
  }
  if (done) return <><h1>Welcome</h1><p>You can work here now.</p><a className="go" href="/admin">Open the dashboard</a></>
  if (!seen) return <><h1>Invitation</h1>{bad ? <p className="bad" role="alert">{bad}</p> : <p>One moment…</p>}<noscript><p>This page needs JavaScript.</p></noscript></>
  return <>
    <h1>{seen.by} invites you to {seen.shops.join(", ")}</h1>
    <p>You will be able to {MAY[seen.role]}.</p>
    {bad && <p className="bad" role="alert">{bad}</p>}
    {seen.session === "active" ? <><p>You are signed in as <b>{seen.person}</b>. This link works once, and gives the access to this account.</p><button type="button" disabled={busy} onClick={accept}>{busy ? "One moment…" : "Accept the invitation"}</button></>
      : seen.session === "unavailable" ? <p className="bad" role="alert">We can’t check your sign-in right now. Please load this page again in a minute.</p>
        : <><p>Sign in with AccessLobby first. You come back here and confirm.</p><a className="go" href="/auth/sign-in?returnTo=/invitation">Sign in with AccessLobby</a></>}
  </>
}
