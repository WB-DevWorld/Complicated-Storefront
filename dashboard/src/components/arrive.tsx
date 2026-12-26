"use client"
import { useEffect, useRef } from "react"

/** The heading of what to do now. When the step or the work changes, the keyboard goes there. An ordinary visit leaves it where it is. */
export function Arrive({ at, arrived, children }: { at: string; arrived?: boolean; children: React.ReactNode }) {
  const here = useRef<HTMLHeadingElement>(null), was = useRef(arrived ? null : at)
  useEffect(() => {
    if (was.current === at) return
    was.current = at
    here.current?.focus({ preventScroll: true })
    here.current?.closest(".way-now")?.scrollIntoView({ block: "center" })
  }, [at])
  return <h2 ref={here} tabIndex={-1}>{children}</h2>
}
