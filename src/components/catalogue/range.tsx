"use client"
import { type CSSProperties, useRef, useState } from "react"

type Props = { min: number; max: number; from?: number; to?: number; step: number | "any"; words: Record<"least" | "most" | "price" | "apply", string>; shown: [string, string] }
/** From and to as two boxes, and with scripts also as a bar with two ends. The boxes are what is sent. */
export function Range({ min, max, from, to, step, words, shown }: Props) {
  const [low, setLow] = useState(from === undefined ? "" : String(from)), [high, setHigh] = useState(to === undefined ? "" : String(to))
  const inside = (n: number) => Math.min(max, Math.max(min, n)), a = inside(low === "" ? min : Number(low)), b = inside(high === "" ? max : Number(high))
  const bar = useRef<HTMLDivElement>(null), part = (n: number) => `${((n - min) / (max - min || 1)) * 100}%`
  const grain = step === "any" ? 0.01 : step
  return <>
    {max > min && <div className="ends" ref={bar} style={{ "--from": part(Math.min(a, b)), "--to": part(Math.max(a, b)) } as CSSProperties}
      // Moving an end isn't an answer yet: a list for every step would be asked for.
      onChange={(e) => e.stopPropagation()}>
      <input type="range" aria-label={`${words.price}, ${words.least}`} min={min} max={max} step={grain} value={a} onChange={(e) => { const n = Math.min(Number(e.target.value), b); setLow(n <= min ? "" : String(n)) }} />
      <input type="range" aria-label={`${words.price}, ${words.most}`} min={min} max={max} step={grain} value={b} onChange={(e) => { const n = Math.max(Number(e.target.value), a); setHigh(n >= max ? "" : String(n)) }} />
    </div>}
    <div className="range">
      <label><span className="soft">{words.least}</span><input type="number" name="min" min={0} step={step} inputMode="decimal" value={low} onChange={(e) => setLow(e.target.value)} placeholder={shown[0]} /></label>
      <label><span className="soft">{words.most}</span><input type="number" name="max" min={0} step={step} inputMode="decimal" value={high} onChange={(e) => setHigh(e.target.value)} placeholder={shown[1]} /></label>
      <button className="quiet">{words.apply}</button>
    </div>
  </>
}
