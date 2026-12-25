"use client"
import { useEffect, useState } from "react"
import { type Ahead, ahead, arrivesBy, type Terms, times } from "@/lib/arrives"

const TURN = 30_000
/** One for the whole visit: going back to an earlier page shows its old copy, and the time since then still counts. */
let clocks: Ahead = { steady: -Infinity, wall: -Infinity }
/**
 * The sentence about a delivery that is true now. The server writes it for the moment it made the page. A page that
 * stays open goes on by the time that has passed since, whatever the visitor's clock says (src/lib/arrives.ts).
 */
export function Arrives({ terms, now }: { terms: Terms; /** The server's clock as it made the page. */ now: number }) {
  const [at, setAt] = useState([now])
  useEffect(() => {
    clocks = ahead(clocks, now, performance.now(), Date.now())
    const look = () => setAt(times(clocks, performance.now(), Date.now()))
    look()
    const turn = setInterval(look, TURN)
    addEventListener("pageshow", look)
    return () => { clearInterval(turn); removeEventListener("pageshow", look) }
  }, [now])
  return <>{arrivesBy(terms, at)}</>
}
