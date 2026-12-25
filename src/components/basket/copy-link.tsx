"use client"
import { useEffect, useRef, useState } from "react"

/** A link in a box, and a button that copies it where the browser can. */
export function CopyLink({ link, words }: { link: string; words: Record<"label" | "copy" | "copied", string> }) {
  const [can, setCan] = useState(false), [done, setDone] = useState(false), box = useRef<HTMLInputElement>(null)
  useEffect(() => setCan(Boolean(navigator.clipboard)), [])
  const copy = async () => {
    // Refused by the browser: the link stands ready, picked out, to be copied by hand.
    try { await navigator.clipboard.writeText(link); setDone(true) } catch { box.current?.select() }
  }
  return <><label>{words.label}<input ref={box} readOnly value={link} onFocus={(e) => e.target.select()} /></label>
    {can && <button type="button" className="quiet" onClick={copy}>{words.copy}</button>}<span className="soft" role="status">{done && words.copied}</span></>
}
