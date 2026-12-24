"use client"
import { type ReactNode, useEffect, useRef, useState } from "react"
import { Picture } from "@/media/picture"
import type { Shown } from "@/media/pictures"
import { Quantity, within } from "./quantity"

type Step = { from: number; to: number | null; pieces: string; price: string }
type Words<K extends string> = Record<K, string>
type Form = { action: string; variant: string; handle: string; max: number; words: Words<"quantity" | "add" | "adding" | "buyNow" | "fewer" | "more"> }

/** Prices arrive as words from the server; nothing is worked out here. The row that applies to the quantity is marked. */
export function Buy({ form, steps, words, bar, keep }: { form?: Form; /** Save and compare, for the bar that follows. */ keep?: ReactNode; /** What the bar says that follows on a computer. */ bar?: { title: string; price: string; picture?: Shown }; steps: Step[]; words: Words<"bulk" | "pieces" | "priceEach"> }) {
  const [typed, setTyped] = useState("1")
  const [busy, setBusy] = useState<"add" | "now" | null>(null)
  const quantity = Number(typed)
  const buttons = useRef<HTMLFormElement>(null)
  const [past, setPast] = useState(false)
  // Once the buttons have gone up out of sight, a bar brings them along. On a phone they are always there.
  useEffect(() => {
    if (!buttons.current) return
    // Everything below the screen counts as in sight, so only what is above it is past, however far somebody jumps.
    const watch = new IntersectionObserver((seen) => setPast(!seen.at(-1)!.isIntersecting), { rootMargin: "0px 0px 1000000px 0px" })
    watch.observe(buttons.current)
    return () => watch.disconnect()
  }, [])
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
    {form && <form ref={buttons} id="buy" className="buy" method="post" action={form.action} onSubmit={(e) => { if (busy) e.preventDefault(); else setBusy((e.nativeEvent as SubmitEvent).submitter?.getAttribute("name") === "now" ? "now" : "add") }}>
      <input type="hidden" name="variant" value={form.variant} /><input type="hidden" name="handle" value={form.handle} />
      <Quantity value={typed} max={form.max} set={setTyped} words={form.words} />
      <div className="go"><button aria-busy={busy === "add"}>{busy === "add" ? form.words.adding : form.words.add}</button>
        <button type="submit" name="now" value="1" className="quiet" aria-busy={busy === "now"}>{form.words.buyNow}</button></div>
    </form>}
    {form && bar && past && <div className="follow"><div className="wrap">
      <Picture picture={bar.picture} alt="" sizes="3rem" /><strong>{bar.title}</strong><span className="price">{bar.price}</span>
      <Quantity value={typed} max={form.max} set={setTyped} words={form.words} />
      <button form="buy" aria-busy={busy === "add"}>{form.words.add}</button><button form="buy" name="now" value="1" className="quiet" aria-busy={busy === "now"}>{form.words.buyNow}</button>
      {keep}
    </div></div>}
  </>
}
