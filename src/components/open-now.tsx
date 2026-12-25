"use client"
import { useEffect, useState } from "react"
import { type OpenHours, openUntil } from "@/lib/open-now"

const TURN = 60_000

/** "Open until 5:30 PM", by the clock where the store is. Only the browser writes it, so a kept page never says something old. It needs room that nothing else moves into. */
export function OpenNow({ terms, words }: { terms: OpenHours; words: { until: string; closed: string } }) {
  const [until, set] = useState<string | null>()
  useEffect(() => {
    const look = () => set(openUntil(terms, Date.now()))
    look()
    const turn = setInterval(look, TURN)
    addEventListener("pageshow", look)
    return () => { clearInterval(turn); removeEventListener("pageshow", look) }
  }, [terms])
  return until === undefined ? null : <span className="opennow">{until === null ? words.closed : <>{words.until} <b>{until}</b></>}</span>
}
