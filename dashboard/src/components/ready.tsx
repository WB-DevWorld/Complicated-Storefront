"use client"
import { useDocumentInfo } from "@payloadcms/ui"
import { useEffect, useState } from "react"
import type { Line, Ready as Answer } from "../ready"

const MARK: Record<Line["state"], [string, string]> = { ok: ["OK", "on"], missing: ["Missing", "part"], "not checked": ["Not checked", "off"] }

/** Nobody has to do anything about these, so they aren't counted. */
const FINE: Record<Line["state"], [string, string]> = { ...MARK, missing: ["Not used", "off"], "not checked": ["Can't be seen from here", "off"] }
/** Above a shop's form: whether customers can use it, and what is still missing. Asks again after a save, and while the shop's server has not answered yet. */
export function Ready() {
  const { id, lastUpdateTime } = useDocumentInfo(), [found, setFound] = useState<Answer | "failed" | null>(null), [asked, setAsked] = useState(0)
  useEffect(() => {
    if (!id) return
    let stop = false, timer: ReturnType<typeof setTimeout> | undefined
    fetch(`/api/shops/${id}/ready`).then((r) => (r.ok ? r.json() as Promise<Answer> : Promise.reject(new Error()))).then((a) => {
      if (stop) return
      setFound(a)
      if (a.standing.state === "waiting" && asked < 12) timer = setTimeout(() => setAsked((n) => n + 1), 5000)
    }, () => { if (!stop) setFound("failed") })
    return () => { stop = true; clearTimeout(timer) }
  }, [id, lastUpdateTime, asked])
  if (!found) return <p className="note" role="status">Looking whether this shop is ready…</p>
  if (found === "failed") return <p className="note" role="status">This page could not find out whether the shop is ready. <button type="button" className="desk-act" onClick={() => setAsked((n) => n + 1)}>Try again</button></p>
  const { standing, lines } = found, missing = lines.filter((l) => l.state === "missing" && !l.fine).length, unknown = lines.filter((l) => l.state === "not checked" && !l.fine).length
  return <section className="ready" aria-label="Is this shop ready?">
    <p role="status"><span className="desk-state" data-state={standing.state === "open" ? "on" : standing.state === "draft" ? "off" : "part"}>{standing.name}</span> {standing.say}</p>
    {id && <p><a className="desk-act" href={`/admin/setup?shop=${id}`}>{standing.state === "draft" ? "Set it up step by step" : "Publish it with its pages, articles and menus"}</a></p>}
    <details className="desk-steps">
      <summary>{standing.state === "open" ? "Does everything work for customers?" : "Ready to open?"} <small>{missing ? `${missing} missing` : "Nothing missing"}{unknown ? `, ${unknown} not checked` : ""}</small></summary>
      <ul>{lines.map((l) => <li key={l.id}>
        <span className="desk-state" data-state={(l.fine ? FINE : MARK)[l.state][1]}>{(l.fine ? FINE : MARK)[l.state][0]}</span> {l.to ? <a href={l.to}>{l.say}</a> : l.say}
        {(l.what || l.who) && <small>{[l.what, l.who && `Who: ${l.who.charAt(0).toLowerCase()}${l.who.slice(1)}.`].filter(Boolean).join(" ")}</small>}
      </li>)}</ul>
    </details>
  </section>
}
