"use client"
import { useRouter } from "next/navigation"
import { useEffect } from "react"

/** On a draft shown beside its form in the dashboard: draws the page again when staff save. It listens to the dashboard's own address only. */
export function PreviewEar({ from }: { from: string }) {
  const router = useRouter()
  useEffect(() => {
    const board = window.opener ?? (window.parent === window ? null : window.parent)
    if (!board) return
    const hear = (e: MessageEvent) => {
      if (e.origin === from && (e.data as { type?: unknown } | null)?.type === "payload-document-event") router.refresh()
    }
    addEventListener("message", hear)
    board.postMessage({ type: "payload-live-preview", ready: true }, from)
    return () => removeEventListener("message", hear)
  }, [from, router])
  return null
}
