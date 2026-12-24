"use client"
import { useEffect, useState } from "react"

type Step = { from: number; to: number | null; pieces: string; price: string }
type Words<K extends string> = Record<K, string>
type Form = { action: string; variant: string; handle: string; max: number; words: Words<"quantity" | "add" | "adding" | "fewer" | "more"> }

/** Prices arrive as words from the server; nothing is worked out here. The row that applies to the quantity is marked. */
export function Buy({ form, steps, words }: { form?: Form; steps: Step[]; words: Words<"bulk" | "pieces" | "priceEach"> }) {
  const [typed, setTyped] = useState("1")
  const [busy, setBusy] = useState(false)
  const quantity = Number(typed)
  // Coming back with the browser's button brings this page back as it was left.
  useEffect(() => { const ready = () => setBusy(false); addEventListener("pageshow", ready); return () => removeEventListener("pageshow", ready) }, [])
  const set = (n: number) => setTyped(String(Math.min(form?.max ?? 1, Math.max(1, n || 1))))
  return <>
    {steps.length > 0 && <div className="panel steps"><h2>{words.bulk}</h2><table>
      <thead><tr><th scope="col">{words.pieces}</th><th scope="col">{words.priceEach}</th></tr></thead>
      <tbody>{steps.map((s) => <tr key={s.from} data-now={(form && quantity >= s.from && (s.to === null || quantity <= s.to)) || undefined}>
        <td>{form && s.from <= form.max ? <button type="button" className="plain" onClick={() => set(s.from)}>{s.pieces}</button> : s.pieces}</td><td>{s.price}</td>
      </tr>)}</tbody>
    </table></div>}
    {form && <form className="buy" method="post" action={form.action} onSubmit={(e) => { if (busy) e.preventDefault(); else setBusy(true) }}>
      <input type="hidden" name="variant" value={form.variant} /><input type="hidden" name="handle" value={form.handle} />
      <div className="count">
        <button type="button" aria-label={form.words.fewer} onClick={() => set(quantity - 1)}>−</button>
        <input type="number" name="quantity" aria-label={form.words.quantity} min={1} max={form.max} step={1} inputMode="numeric" required value={typed} onChange={(e) => setTyped(e.target.value)} />
        <button type="button" aria-label={form.words.more} onClick={() => set(quantity + 1)}>+</button>
      </div>
      <button aria-busy={busy}>{busy ? form.words.adding : form.words.add}</button>
    </form>}
  </>
}
