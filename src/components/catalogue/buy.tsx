"use client"
import { useEffect, useState } from "react"
import { Quantity, within } from "./quantity"

type Step = { from: number; to: number | null; pieces: string; price: string }
type Words<K extends string> = Record<K, string>
type Form = { action: string; variant: string; handle: string; max: number; words: Words<"quantity" | "add" | "adding" | "buyNow" | "fewer" | "more"> }

/** Prices arrive as words from the server; nothing is worked out here. The row that applies to the quantity is marked. */
export function Buy({ form, steps, words }: { form?: Form; steps: Step[]; words: Words<"bulk" | "pieces" | "priceEach"> }) {
  const [typed, setTyped] = useState("1")
  const [busy, setBusy] = useState<"add" | "now" | null>(null)
  const quantity = Number(typed)
  // Coming back with the browser's button brings this page back as it was left.
  useEffect(() => { const ready = () => setBusy(null); addEventListener("pageshow", ready); return () => removeEventListener("pageshow", ready) }, [])
  const set = (n: number) => setTyped(within(n, form?.max ?? 1))
  return <>
    {steps.length > 0 && <div className="panel steps"><h2>{words.bulk}</h2><table>
      <thead><tr><th scope="col">{words.pieces}</th><th scope="col">{words.priceEach}</th></tr></thead>
      <tbody>{steps.map((s) => <tr key={s.from} data-now={(form && quantity >= s.from && (s.to === null || quantity <= s.to)) || undefined}>
        <td>{form && s.from <= form.max ? <button type="button" className="plain" onClick={() => set(s.from)}>{s.pieces}</button> : s.pieces}</td><td>{s.price}</td>
      </tr>)}</tbody>
    </table></div>}
    {form && <form className="buy" method="post" action={form.action} onSubmit={(e) => { if (busy) e.preventDefault(); else setBusy((e.nativeEvent as SubmitEvent).submitter?.getAttribute("name") === "now" ? "now" : "add") }}>
      <input type="hidden" name="variant" value={form.variant} /><input type="hidden" name="handle" value={form.handle} />
      <Quantity value={typed} max={form.max} set={setTyped} words={form.words} />
      <div className="go"><button aria-busy={busy === "add"}>{busy === "add" ? form.words.adding : form.words.add}</button>
        <button type="submit" name="now" value="1" className="quiet" aria-busy={busy === "now"}>{form.words.buyNow}</button></div>
    </form>}
  </>
}
