"use client"
import { useEffect, useState } from "react"
import { calledOf } from "./business-names"
import { wordOf } from "./right-words"
import { send } from "./send"
import { dayOf } from "./when"

type Seen = { names: { business: string; store: string | null; place: string | null }; by: string; owner: boolean; rights: string[]; lastDay: string | null; session: "active" | "signed-out" | "unavailable"; person: string | null }
const KEPT = "business-invitation"

/** The link's secret is after the #. It is taken out of the address at once, and kept in this tab while the person signs in. */
export function BusinessInvitation() {
  const [token, setToken] = useState(""), [seen, setSeen] = useState<Seen | null>(null), [bad, setBad] = useState(""), [busy, setBusy] = useState(false)
  useEffect(() => {
    const given = location.hash.slice(1)
    if (given) { sessionStorage.setItem(KEPT, given); history.replaceState(null, "", location.pathname) }
    const now = given || sessionStorage.getItem(KEPT) || ""
    setToken(now)
    send<Seen>("/business/look", { token: now }).then(setSeen, (e: Error) => setBad(e.message))
  }, [])
  const accept = async () => {
    setBusy(true); setBad("")
    try { await send("/business/accept", { token }); sessionStorage.removeItem(KEPT); location.assign("/business") } catch (e) { setBad((e as Error).message); setBusy(false) }
  }
  const problem = bad && <p className="desk-bad" role="alert">{bad}</p>
  if (!seen) return <section className="box"><h1>Invitation</h1>{problem || <p>One moment…</p>}<noscript><p>This page needs JavaScript.</p></noscript></section>
  return <section className="box">
    <h1>{seen.by} invites you to work for {calledOf(seen.names)}</h1>
    {seen.owner ? <p>As an owner. You may do everything there, and decide who else works there.</p> : <><p>You may:</p><ul>{seen.rights.map((r) => <li key={r}>{wordOf(r)}</li>)}</ul></>}
    {seen.lastDay && <p>Until {dayOf(seen.lastDay)}.</p>}
    {problem}
    {seen.session === "active" ? <><p>You are signed in{seen.person && <> as <b>{seen.person}</b></>}. This link works once and belongs to this account from then on. Those who decide about the people there see your name.</p><span className="people-do"><button type="button" className="btn" disabled={busy} onClick={accept}>{busy ? "One moment…" : "Accept"}</button></span></>
      : seen.session === "unavailable" ? <p className="desk-bad" role="alert">We can’t check your sign-in right now. Please load this page again in a minute.</p>
        : <><p>Sign in with AccessLobby first, or make an account there. You come back here and go on.</p><span className="people-do"><a className="btn" href="/auth/sign-in?returnTo=/business/invitation">Sign in with AccessLobby</a></span></>}
  </section>
}
