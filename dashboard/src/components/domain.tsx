"use client"
import { sure } from "./sure"
import { useDocumentInfo } from "@payloadcms/ui"
import { useEffect, useState } from "react"
import type { Next } from "../domains"

/** What to do with a domain: how far it is, the records to copy, and the buttons. The server decides again whether each may be pressed. */
const SURE: Record<string, string> = {
  main: "Customers will see the shop at this domain. Its earlier addresses send them there. Go on?",
  back: "Customers will see the shop at the address it had before. Go on?",
  remove: "Take this domain out of use? The shop stops opening there.",
  live: "Only if the server already opens this shop at this domain. Go on?",
}
const say = async (answer: Response) => ((await answer.json().catch(() => null)) as { errors?: { message?: string }[] } | null)?.errors?.[0]?.message ?? "That didn't work. Try again."

export function DomainSteps() {
  const { id } = useDocumentInfo(), [d, setD] = useState<Next | null>(null), [busy, setBusy] = useState(""), [wrong, setWrong] = useState(""), [copied, setCopied] = useState("")
  useEffect(() => {
    if (!id) return
    let stop = false
    const look = async () => { try { const answer = await fetch(`/api/domains/${id}/next`); if (!stop && answer.ok) setD(await answer.json() as Next) } catch { /* no connection: keep what is there */ } }
    void look()
    const timer = setInterval(look, 30_000)
    return () => { stop = true; clearInterval(timer) }
  }, [id])
  if (!id || !d) return null
  const press = async (what: string) => {
    if (SURE[what] && !(await sure(SURE[what]))) return
    setBusy(what); setWrong("")
    try { const answer = await fetch(`/api/domains/${id}/${what}`, { method: "POST" }); if (answer.ok) setD(await answer.json() as Next); else setWrong(await say(answer)) } catch { setWrong("There is no connection. Try again.") }
    setBusy("")
  }
  const copy = async (value: string) => { try { await navigator.clipboard.writeText(value); setCopied(value) } catch { setCopied("") } }
  const button = (what: keyof Next["may"], words: string, style = "secondary") => d.may[what] && <button type="button" className={`btn btn--style-${style} btn--size-medium`} disabled={busy !== ""} onClick={() => void press(what)}>{busy === what ? "One moment…" : words}</button>
  const value = (what: string, text: string) => <div className="domain-value"><dt>{what}</dt><dd><code>{text}</code> <button type="button" className="domain-copy" onClick={() => void copy(text)}>{copied === text ? "Copied" : `Copy ${what.toLowerCase()}`}</button></dd></div>
  return <section className="domain" aria-label="What to do next">
    <p role="status"><span className="desk-state" data-state={d.status === "live" ? (d.missingSince ? "part" : "on") : d.status === "failed" ? "off" : "part"}>{d.words}{d.main && d.status === "live" ? ", the shop's address" : ""}</span></p>
    {d.reason && <p className={d.missingSince || d.status === "failed" ? "desk-bad" : "note"}>{d.reason}</p>}
    {d.may.main && <p className="note">This domain works. Choose it as the shop's address, and customers see it everywhere.</p>}
    <p className="desk-shop__do">{button("main", "Use it as the shop's address", "primary")}{button("check", "Check now")}{button("live", "It works: I set it up by hand")}{button("back", "Go back to the earlier address")}{button("remove", "Remove")}</p>
    {wrong && <p role="alert" className="desk-bad">{wrong}</p>}
    {d.records.length > 0 && <>
      <h3>Records to add where you bought the domain</h3>
      <p className="note">Sign in there, open the DNS settings and add {d.records.length === 1 ? "this record" : "these records"}. Some sites add the domain to the name by themselves: then leave out that last part.</p>
      <ol>{d.records.map((r) => <li key={r.type}><h4>{r.type}</h4><p className="note">{r.why}</p><dl>{value("Name", r.name)}{value("Value", r.value)}</dl></li>)}</ol>
      {d.bare && <p className="desk-bad">A domain with nothing in front, such as brand.com, usually can't have a CNAME record. Use www.{d.host} instead, and let your DNS service forward {d.host} to it. Some DNS services can point a bare domain too: they call it CNAME flattening, ALIAS or ANAME.</p>}
    </>}
    {d.checkedAt && <p className="note">Last checked: {new Date(d.checkedAt).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" })}. We check again by ourselves.</p>}
  </section>
}
