"use client"
import { useRouter } from "next/navigation"
import { useRef, useState, useTransition } from "react"

/** The work was done in Medusa. This reads the order again, and says so when nothing has changed there yet. */
export function LookAgain({ now, says }: { /** How the order stands on this page. */ now: string; /** The same, in words. */ says: string }) {
  const router = useRouter(), [busy, start] = useTransition(), from = useRef(now), [asked, setAsked] = useState(false), same = asked && !busy && from.current === now
  return <><button type="button" className="btn btn--style-secondary btn--size-small" disabled={busy} onClick={() => { from.current = now; setAsked(true); start(() => router.refresh()) }}>{busy ? "Looking…" : "Done? Look again"}</button>
    <span role="status" className="soft">{same && `Medusa still says: ${says}. After a Delivery Note in ERPNext it can take a few minutes.`}</span></>
}
