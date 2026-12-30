"use client"
import { sure } from "./sure"
import { useDocumentInfo } from "@payloadcms/ui"
import { useEffect, useState } from "react"
import type { Accounts } from "../shop-accounts"
import { send } from "./send"

/** One request for customer accounts: how far it is, what is sent for good, the record to add, and the next button. The server decides again whether each may be pressed. */
export function AccountSteps() {
  const { id } = useDocumentInfo(), [a, setA] = useState<Accounts | null>(null), [busy, setBusy] = useState(""), [wrong, setWrong] = useState(""), [done, setDone] = useState(false), [copied, setCopied] = useState("")
  useEffect(() => {
    if (!id) return
    let stop = false
    void fetch(`/api/shop-accounts/${id}/next`).then(async (r) => { if (!stop && r.ok) setA(await r.json() as Accounts) }).catch(() => undefined)
    return () => { stop = true }
  }, [id])
  if (!id || !a) return null
  const press = async (what: keyof Accounts["may"], ask?: string) => {
    if (ask && !(await sure(ask))) return
    setBusy(what); setWrong(""); setDone(false)
    // After sending, what was typed is final, so the form is read again.
    try { setA(await send<Accounts>(`/shop-accounts/${id}/${what}`, {})); if (what === "send") location.reload(); if (what === "use") setDone(true) } catch (error) { setWrong((error as Error).message) }
    setBusy("")
  }
  const button = (what: keyof Accounts["may"], words: string, ask?: string) => a.may[what] && <button type="button" className={`btn btn--style-${what === "look" ? "secondary" : "primary"} btn--size-medium`} disabled={busy !== ""} onClick={() => void press(what, ask)}>{busy === what ? "One moment…" : words}</button>
  const value = (what: string, text: string) => <div className="domain-value"><dt>{what}</dt><dd><code>{text}</code> <button type="button" className="domain-copy" onClick={() => void navigator.clipboard.writeText(text).then(() => setCopied(text), () => setCopied(""))}>{copied === text ? "Copied" : `Copy ${what.toLowerCase()}`}</button></dd></div>
  return <section className="domain" aria-label="What to do next">
    <p role="status"><span className="desk-state" data-state={a.status === "active" ? "on" : a.status === "not_approved" || a.status === "suspended" || a.status === "cancelled" ? "off" : "part"}>{a.words}</span></p>
    {a.reason && <p className="note">{a.reason}</p>}
    {!a.on && <p className="desk-bad">This dashboard can't ask AccessLobby yet. You can prepare the request now and send it once the service is set up.</p>}
    {a.moved && <p className="desk-bad">The shop is at {a.moved} now. {a.status === "prepared" ? "Save this page to take over the new address." : "This registration only works at its old address: prepare a new one."}</p>}
    {a.status === "prepared" && <><p>Save your changes first. This is what AccessLobby gets, and it can&apos;t be changed after you send it:</p>
      <ul><li>Name: {a.sends.name}</li><li>App ID: <code>{a.sends.clientId}</code></li><li>Customers come back to <code>{a.sends.callback}</code></li><li>After signing out: <code>{a.sends.afterwards}</code></li></ul></>}
    {a.record && <><h3>Add this record to the shop&apos;s domain</h3><p className="note">Type TXT. Keep the other records there. Then press Check now.</p><dl>{value("Name", a.record.name)}{value("Value", a.record.value)}</dl></>}
    {a.status === "in_review" && <p className="note">A person at AccessLobby reads it. That can take hours. The shop goes on selling to guests.</p>}
    {a.status === "not_approved" && <p className="note">This is final for this app ID. Ask AccessLobby why, then prepare a new request with another ID.</p>}
    <p className="desk-shop__do">{button("send", "Send to AccessLobby", `Ask for accounts as “${a.sends.name}” (${a.sends.clientId}) at ${a.sends.callback.replace("/account/callback", "")}? This can't be changed afterwards.`)}{button("use", "Put it in the shop's draft")}{button("look", "Check now")}</p>
    {done && <p role="status">It is in the shop&apos;s draft. Publish the shop to open sign-in.</p>}
    {wrong && <p role="alert" className="desk-bad">{wrong}</p>}
    {a.checkedAt && <p className="note">Last checked: {new Date(a.checkedAt).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" })}.</p>}
  </section>
}
