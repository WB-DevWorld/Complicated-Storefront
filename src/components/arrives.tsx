"use client"
import { useEffect, useState } from "react"
import { arrives, type Terms } from "@/lib/arrives"

const TURN = 30_000
/**
 * The sentence about a delivery that is true now. The server writes it for the moment it made the page. A page
 * that stays open, or an older copy of it, is put right by the visitor's clock, which can only move it on.
 */
export function Arrives({ terms, now }: { terms: Terms; /** The server's clock as it made the page. */ now: number }) {
  const [at, setAt] = useState(now)
  useEffect(() => {
    const look = () => setAt(Math.max(now, Date.now()))
    look()
    const turn = setInterval(look, TURN)
    addEventListener("pageshow", look)
    return () => { clearInterval(turn); removeEventListener("pageshow", look) }
  }, [now])
  return <>{arrives(terms, at)}</>
}
