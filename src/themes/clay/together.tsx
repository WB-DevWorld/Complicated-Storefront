"use client"
import { useEffect, useRef, useState } from "react"
import { money } from "@/lib/money"

type Kind = { id: string; title: string; price: number }
export type Item = { name: string; kinds: Kind[]; /** The product of the page: it is always in. */ own?: boolean }

/** Several products put into the basket at once. Each can be left out, and what it comes to follows. */
export default function Together({ action, handle, items, currency, lang, words }: {
  action: string; handle: string; items: Item[]; currency: string; lang: string
  words: { /** By how many are in, from one. */ sum: string[]; add: string; kind: string }
}) {
  const form = useRef<HTMLFormElement>(null), [out, setOut] = useState<number[]>([]), [kinds, setKinds] = useState<Record<number, string>>({})
  // The boxes know what is ticked, also when somebody was faster than this script.
  const look = () => setOut([...form.current!.querySelectorAll<HTMLInputElement>("input[type=checkbox]")].flatMap((box, i) => (box.checked ? [] : [i])))
  useEffect(look, [])
  const kindOf = (item: Item, i: number) => item.kinds.find((k) => k.id === kinds[i]) ?? item.kinds[0]!
  const taken = items.filter((_, i) => !out.includes(i)), sum = items.reduce((n, item, i) => (out.includes(i) ? n : n + kindOf(item, i).price), 0)
  return <form ref={form} onChange={look} method="post" action={action} data-add="" className="take">
    <input type="hidden" name="handle" value={handle} />
    <ul>{items.map((item, i) => { const kind = kindOf(item, i), field = `q.${kind.id}`
      return <li key={i}>
        <label>{item.own ? <><input type="hidden" name={field} value="1" /><input type="checkbox" defaultChecked disabled /></>
          : <input type="checkbox" name={field} value="1" defaultChecked />}
        <span>{item.name}{item.kinds.length === 1 && kind.title && `, ${kind.title}`} <strong className="price">{money(kind.price, currency, lang)}</strong></span></label>
        {item.kinds.length > 1 && <select aria-label={`${words.kind}: ${item.name}`} value={kind.id} onChange={(e) => setKinds({ ...kinds, [i]: e.target.value })}>{item.kinds.map((k) => <option key={k.id} value={k.id}>{k.title}</option>)}</select>}
      </li> })}</ul>
    <p className="comes" aria-live="polite"><span className="price">{money(sum, currency, lang)}</span> <span className="soft">{words.sum[taken.length - 1]}</span></p>
    <button>{words.add}</button>
  </form>
}
