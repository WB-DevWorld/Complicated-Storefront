"use client"
import { useRouter } from "next/navigation"
import { useEffect, useState } from "react"
import type { Panel } from "./panel-data"
import { Icon } from "../icons"

type Words = Record<"quantity" | "fewer" | "more" | "update" | "remove" | "failed", string>
type Props = { action: string; line: string; name: string; words: Words; /** Left out, the page itself is read again. */ done?: (panel: Panel) => void }
const PAUSE = 450

/** Sends one change and tells the rest of the page. A refusal is said, and the basket shown again as it is. */
function useChange({ action, line, done }: Props) {
  const router = useRouter()
  const [busy, setBusy] = useState(false)
  const change = async (body: Record<string, string>, failed: string) => {
    setBusy(true)
    try {
      const answer = await fetch(action, { method: "POST", headers: { accept: "application/json" }, body: new URLSearchParams({ line, ...body }) })
      const got = (await answer.json()) as { panel?: Panel; words?: string; to?: string }
      if (got.to) return location.assign(got.to)
      if (got.words) dispatchEvent(new CustomEvent("said", { detail: { text: got.words, bad: true } }))
      if (got.panel) {
        dispatchEvent(new CustomEvent("basket", { detail: got.panel.count }))
        if (done) done(got.panel); else router.refresh()
      }
      return got.words === undefined
    } catch { dispatchEvent(new CustomEvent("said", { detail: { text: failed, bad: true } })); return false } finally { setBusy(false) }
  }
  return { busy, change }
}

/** − and + that change the basket by themselves. Without scripts there is a box and an Update button. */
export function LineQuantity({ quantity, ...props }: Props & { quantity: number }) {
  const { action, line, name, words } = props
  const { busy, change } = useChange(props)
  const [typed, setTyped] = useState(String(quantity))
  const [ready, setReady] = useState(false)
  useEffect(() => setReady(true), [])
  useEffect(() => setTyped(String(quantity)), [quantity])
  useEffect(() => {
    const n = Number(typed)
    if (n === quantity || !Number.isInteger(n) || n < 1) return
    // Somebody pressing + five times means one change.
    const timer = setTimeout(() => void change({ quantity: typed }, words.failed).then((ok) => { if (ok === false) setTyped(String(quantity)) }), PAUSE)
    return () => clearTimeout(timer)
  }, [typed, quantity])
  const step = (by: number) => !busy && setTyped(String(Math.max(1, (Number(typed) || 1) + by)))
  return <form className="line-count" method="post" action={action} aria-busy={busy}>
    <input type="hidden" name="line" value={line} />
    <div className="count">
      {ready && <button type="button" aria-label={`${words.fewer}, ${name}`} onClick={() => step(-1)}>−</button>}
      <input type="number" name="quantity" aria-label={`${words.quantity}, ${name}`} min={1} max={100000} required inputMode="numeric" value={typed} onChange={(e) => setTyped(e.target.value)} onBlur={() => { if (!Number(typed)) setTyped(String(quantity)) }} />
      {ready && <button type="button" aria-label={`${words.more}, ${name}`} onClick={() => step(1)}>+</button>}
    </div>
    {!ready && <button className="quiet">{words.update}</button>}
  </form>
}

export function LineRemove(props: Props) {
  const { action, line, name, words } = props
  const { busy, change } = useChange(props)
  return <form className="line-remove" method="post" action={action} onSubmit={(e) => { e.preventDefault(); if (!busy) void change({ remove: "1" }, words.failed) }}>
    <input type="hidden" name="line" value={line} /><button className="plain" name="remove" value="1" aria-label={`${words.remove}, ${name}`} aria-busy={busy}><Icon name="close" /></button>
  </form>
}
