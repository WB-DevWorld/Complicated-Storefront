"use client"
import { useCallback, useEffect, useRef, useState } from "react"

/** A browser may say it is offline when it isn't, or miss the moment the connection returns. So while a search waits, the shop itself is asked. */
const AGAIN = 5000

/** Where a search form leads, as the browser would open it. */
const leadsTo = (form: HTMLFormElement) => { const url = new URL(form.action); url.search = new URLSearchParams(new FormData(form) as unknown as Record<string, string>).toString(); return url.href }

/**
 * The last search somebody sent without a connection. It opens once the shop answers, as long as they are still on
 * the same page and the box still says the same. A whole page load, so that the offline worker can answer if the connection goes again.
 */
export function useWaitingSearch(base: string, pathname: string) {
  const held = useRef<{ form: HTMLFormElement; url: string } | null>(null)
  const [waiting, setWaiting] = useState(false)
  const wanted = () => Boolean(held.current?.form.isConnected && leadsTo(held.current.form) === held.current.url)

  const go = useCallback(() => {
    const url = wanted() ? held.current!.url : null
    held.current = null; setWaiting(false)
    if (url) location.assign(url)
  }, [])
  /** Even after the browser says the connection is back: its first moment often still fails. */
  const ask = useCallback(() => { if (held.current) fetch(`${base}/sw.js`, { method: "HEAD", cache: "no-store" }).then(() => { if (held.current) go() }, () => { /* still no connection */ }) }, [base, go])
  /** Keeps a search. Any other form is left alone: an order is never sent later by itself. */
  const wait = useCallback((form: HTMLFormElement) => {
    if (!form.matches('[role="search"]') || !new FormData(form).get("q")?.toString().trim()) return
    held.current = { form, url: leadsTo(form) }; setWaiting(true); ask()
  }, [ask])

  // Another page: the search was left behind.
  useEffect(() => () => { held.current = null; setWaiting(false) }, [pathname])
  useEffect(() => {
    if (!waiting) return
    const again = setInterval(ask, AGAIN)
    return () => clearInterval(again)
  }, [ask, waiting])
  useEffect(() => {
    const typed = () => { if (held.current) setWaiting(wanted()) }
    addEventListener("online", ask); addEventListener("input", typed)
    return () => { removeEventListener("online", ask); removeEventListener("input", typed) }
  }, [ask])
  return { waiting, wait }
}
