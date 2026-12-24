"use client"
import { useEffect, useState, type ComponentProps } from "react"
/** A form that can't be sent twice while the first answer is on its way. */
export function Once(props: ComponentProps<"form">) {
  const [busy, setBusy] = useState(false)
  // Coming back with the browser's button brings the page back as it was left.
  useEffect(() => { const ready = () => setBusy(false); addEventListener("pageshow", ready); return () => removeEventListener("pageshow", ready) }, [])
  return <form {...props} aria-busy={busy} onSubmit={(e) => { if (busy) e.preventDefault(); else setBusy(true) }} />
}
