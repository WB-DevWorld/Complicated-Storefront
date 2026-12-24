"use client"
import { useEffect, useState } from "react"

/** A sign-in lasts about 15 minutes. This says so before it ends, and renews it in another tab, so no typed words are lost. */
export function Renew() {
  const [left, setLeft] = useState<number | null>(null)
  useEffect(() => {
    let stop = false
    const look = async () => {
      try { const { expiresAt } = await (await fetch("/auth/session")).json(); if (!stop) setLeft(expiresAt ? Date.parse(expiresAt) - Date.now() : 0) } catch { /* no connection: say nothing */ }
    }
    void look()
    const timer = setInterval(look, 30_000)
    addEventListener("focus", look)
    return () => { stop = true; clearInterval(timer); removeEventListener("focus", look) }
  }, [])
  if (left === null || left > 180_000) return null
  return <a role="status" className="btn btn--style-primary btn--size-small" target="_blank" href="/auth/sign-in?returnTo=/auth/renewed">{left > 0 ? "Your sign-in ends soon: stay signed in" : "Your sign-in has ended: sign in, then save"}</a>
}
