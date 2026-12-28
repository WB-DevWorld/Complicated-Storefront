"use client"
import { useEffect, useState } from "react"
import { send } from "./send"

type Seen = { store: string; name: string; by: string; helper: boolean; seller: string | null; session: "active" | "signed-out" | "unavailable"; person: string | null }
const KEPT = "seller-invitation"

/** The link's secret is after the #. It is taken out of the address at once, and kept in this tab while the person signs in. */
export function SellerInvitation() {
  const [token, setToken] = useState(""), [seen, setSeen] = useState<Seen | null>(null), [bad, setBad] = useState(""), [busy, setBusy] = useState(false)
  useEffect(() => {
    const given = location.hash.slice(1)
    if (given) { sessionStorage.setItem(KEPT, given); history.replaceState(null, "", location.pathname) }
    const now = given || sessionStorage.getItem(KEPT) || ""
    setToken(now)
    send<Seen>("/selling/look", { token: now }).then(setSeen, (e: Error) => setBad(e.message))
  }, [])
  const accept = async () => {
    setBusy(true); setBad("")
    try { const { id } = await send<{ id: string }>("/selling/accept", { token }); sessionStorage.removeItem(KEPT); location.assign(`/selling/${id}`) } catch (e) { setBad((e as Error).message); setBusy(false) }
  }
  const problem = bad && <p className="desk-bad" role="alert">{bad}</p>
  if (!seen) return <section className="box"><h1>Invitation</h1>{problem || <p>One moment…</p>}<noscript><p>This page needs JavaScript.</p></noscript></section>
  return <section className="box">
    <h1>{seen.helper ? `${seen.by} asks you to help ${seen.seller ?? "a seller"}` : `${seen.name} invites you to sell there`}</h1>
    {seen.helper ? <p>In {seen.name}. You see how things stand and what has to be done. Only the owner changes the business’s details and terms.</p>
      : <><p>You sell under your own name to the customers of {seen.name}. First you say who you are and what you sell, and read the terms. The store then checks it. You can stop at any time before that.</p></>}
    {problem}
    {seen.session === "active" ? <><p>You are signed in as <b>{seen.person}</b>. This link works once and belongs to this account from then on.</p><span className="people-do"><button type="button" className="btn" disabled={busy} onClick={accept}>{busy ? "One moment…" : seen.helper ? "Help this seller" : "Begin"}</button></span></>
      : seen.session === "unavailable" ? <p className="desk-bad" role="alert">We can’t check your sign-in right now. Please load this page again in a minute.</p>
        : <><p>Sign in with AccessLobby first, or make an account there. You come back here and go on.</p><span className="people-do"><a className="btn" href="/auth/sign-in?returnTo=/selling/invitation">Sign in with AccessLobby</a></span></>}
  </section>
}
