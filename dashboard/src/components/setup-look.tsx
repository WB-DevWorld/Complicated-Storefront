"use client"
import { useRouter } from "next/navigation"
import { useEffect, useRef } from "react"

/** The shop's server takes a new record within about 15 seconds. Until it has, this looks again by itself, for two minutes at most. */
export function LookAgain({ say, waits }: { say: string; waits: boolean }) {
  const router = useRouter(), left = useRef(24)
  useEffect(() => {
    if (!waits) return
    const timer = setInterval(() => { if (left.current-- > 0) router.refresh(); else clearInterval(timer) }, 5000)
    return () => clearInterval(timer)
  }, [waits, router])
  return <p role="status" className="soft">{say}</p>
}
