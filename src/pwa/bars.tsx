"use client"
import { usePathname } from "next/navigation"
import { useReportWebVitals } from "next/web-vitals"
import { useEffect, useRef, useState } from "react"
import type { AppText } from "@/text/app"
import { useWaitingSearch } from "./waiting-search"

type InstallEvent = Event & { prompt(): Promise<unknown> }
type Connection = { saveData?: boolean }
const MONTH = 30 * 86_400_000

/** What a person can do about the install offer is remembered on this device, under the shop's own name. */
function remember(key: string, value?: string) {
  try { return value === undefined ? localStorage.getItem(key) : (localStorage.setItem(key, value), value) } catch { return null }
}
const vitals = new Map<string, number>()
const noteVital = (metric: { name: string; value: number }) => { if (["LCP", "INP", "CLS", "FCP", "TTFB"].includes(metric.name)) vitals.set(metric.name, metric.value) }
const whenIdle = (work: () => void) => ("requestIdleCallback" in window ? requestIdleCallback(work, { timeout: 4000 }) : setTimeout(work, 1500))

export function AppBars({ base, id, t }: { base: string; id: string; t: AppText }) {
  const pathname = usePathname()
  const opened = useRef(pathname)
  const [offline, setOffline] = useState(false)
  const [keptAt, setKeptAt] = useState("")
  const [offer, setOffer] = useState<InstallEvent | "apple" | null>(null)
  const { waiting, wait } = useWaitingSearch(base, pathname)
  // Nobody is asked to install anything while they order or fill in a form.
  const ordering = /\/(basket|checkout|order|account|quick-order|help|quote|wanted|sell-with-us|newsletter|review)(\/|$)/.test(pathname)

  useReportWebVitals(noteVital)
  // One small report for each page load, sent as the person leaves: INP and CLS are only final then.
  useEffect(() => {
    const path = location.pathname
    const send = () => {
      if (document.visibilityState !== "hidden" || vitals.size === 0) return
      navigator.sendBeacon?.(`${base}/vitals`, JSON.stringify({ path, values: Object.fromEntries(vitals) }))
      vitals.clear()
    }
    addEventListener("visibilitychange", send)
    return () => removeEventListener("visibilitychange", send)
  }, [base])

  useEffect(() => {
    const change = () => setOffline(!navigator.onLine)
    // An order button must not fail into a blank page. The server never sees a form sent without a connection.
    const hold = (event: SubmitEvent) => { if (!navigator.onLine) { event.preventDefault(); setOffline(true); wait(event.target as HTMLFormElement) } }
    const asked = `sf_${id}_install`
    const offered = (event: Event) => {
      event.preventDefault()
      if (Date.now() - Number(remember(asked) ?? 0) > MONTH) setOffer(event as InstallEvent)
    }
    const installed = () => setOffer(null)
    change()
    addEventListener("online", change); addEventListener("offline", change); addEventListener("submit", hold, true)
    addEventListener("beforeinstallprompt", offered); addEventListener("appinstalled", installed)
    return () => {
      removeEventListener("online", change); removeEventListener("offline", change); removeEventListener("submit", hold, true)
      removeEventListener("beforeinstallprompt", offered); removeEventListener("appinstalled", installed)
    }
  }, [id, wait])

  useEffect(() => {
    const { kept } = document.documentElement.dataset
    if (kept) setKeptAt(new Intl.DateTimeFormat(document.documentElement.lang, { dateStyle: "long", timeStyle: "short" }).format(new Date(kept)))
  }, [])

  useEffect(() => {
    // The next page came from the network, so it is no longer a saved copy.
    if (pathname !== opened.current) {
      document.documentElement.removeAttribute("data-kept")
      // iPhones and iPads never offer to install, so a person who looks at a second page is told how.
      // Only their browsers have this property; it is true inside the installed app.
      if ((navigator as { standalone?: boolean }).standalone === false && Date.now() - Number(remember(`sf_${id}_install`) ?? 0) > MONTH) setOffer("apple")
    }
    if (!("serviceWorker" in navigator)) return
    const begin = () => whenIdle(async () => {
      try {
        await navigator.serviceWorker.register(`${base}/sw.js`, { scope: `${base}/`, updateViaCache: "none" })
        if ((navigator as { connection?: Connection }).connection?.saveData || !navigator.onLine) return
        const { active } = await navigator.serviceWorker.ready
        active?.postMessage({ type: "keep", url: location.href })
      } catch { /* the shop works without it */ }
    })
    if (document.readyState === "complete") { begin(); return }
    addEventListener("load", begin, { once: true })
    return () => removeEventListener("load", begin)
  }, [base, id, pathname])

  const later = () => { remember(`sf_${id}_install`, String(Date.now())); setOffer(null) }
  return <div className="app-bars">
    <p className="app-bar app-bar-kept" role="status">{t.keptBar}{keptAt && ` ${t.keptAt}: ${keptAt}.`} <a href="">{t.tryAgain}</a></p>
    {(offline || waiting) && <p className={waiting ? "app-bar" : "app-bar app-bar-offline"} role="status">{waiting ? t.searchWaits : t.offlineBar}</p>}
    {offer && !offline && !ordering && <div className="app-bar">
      <span>{offer === "apple" ? t.installApple : t.install}</span>
      {offer !== "apple" && <button type="button" onClick={() => { void offer.prompt(); later() }}>{t.installYes}</button>}
      <button type="button" className="plain" onClick={later}>{t.notNow}</button>
    </div>}
  </div>
}
