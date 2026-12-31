"use client"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { useEffect } from "react"
import { Count, type CountWords } from "../basket-count"
import { Icon } from "../icons"
import { type Memory, MOST, remembered, toggle, useRemembered } from "./memory"

export type KeepWords = Record<"save" | "savedNow" | "seeSaved" | "compare" | "compareNow" | "compareFull" | "compareSee" | "takeAway" | "takenOff", string>
type Props = { shop: string; path: string; id: string; name: string; words: KeepWords; /** On a card there is only room for the picture of a heart. */ small?: boolean }

/** Buttons that put a product on the list of saved ones, or beside others to compare. They need scripts, so they come with them. */
export function Keep({ shop, path, id, name, words: t, small }: Props) {
  const saved = useRemembered(shop, "saved"), compare = useRemembered(shop, "compare")
  const press = (m: Memory, text: string, link: string) => () => {
    const full = remembered(shop, m).length >= MOST[m], on = toggle(shop, m, id)
    dispatchEvent(new CustomEvent("said", { detail: on ? { text: full && m === "compare" ? t.compareFull : text, link, href: `${path}/${m}` } : { text: t.takenOff } }))
  }
  if (!saved || !compare) return small ? null : <div className="keep" />
  const kept = saved.includes(id), side = compare.includes(id), of = <span className="unseen">: {name}</span>
  return <div className="keep">
    <button type="button" className="quiet" aria-pressed={kept} onClick={press("saved", t.savedNow, t.seeSaved)}><Icon name="heart" /><span className={small ? "unseen" : undefined}>{t.save}</span>{of}</button>
    <button type="button" className="quiet beside" aria-pressed={side} onClick={press("compare", t.compareNow, t.compareSee)}><Icon name="compare" /><span className={small ? "unseen" : undefined}>{t.compare}</span>{of}</button>
  </div>
}

/** How many products are on a list, for the button that leads there. */
export const KeptCount = ({ shop, list, words }: { shop: string; list: Memory; words: CountWords }) => <Count n={useRemembered(shop, list)?.length ?? 0} words={words} />

/** On the page of saved products, which every design leads to from everywhere: the way to those that wait to be compared, and how many there are. */
export function CompareNow({ shop, href, words }: { shop: string; href: string; words: { see: string; count: CountWords } }) {
  const n = useRemembered(shop, "compare")?.length ?? 0
  return n > 0 ? <p><Link className="button quiet" href={href} prefetch={false}><Icon name="compare" />{words.see} <Count n={n} words={words.count} /></Link></p> : null
}

/** A page of remembered products has them in its address, so the server draws it and the address can be shared. This fills them in. */
export function FromMemory({ shop, list, here }: { shop: string; list: Memory; here: string }) {
  const router = useRouter(), ids = useRemembered(shop, list)
  const query = ids?.length ? new URLSearchParams({ p: ids.join(",") }).toString() : null
  useEffect(() => { if (query) router.replace(`${here}?${query}`) }, [router, here, query])
  return null
}
/** Takes a product off the page, and off the list if it is on it. */
export function TakeAway({ shop, list, id, here, others, words }: { shop: string; list: Memory; id: string; here: string; others: string[]; words: { takeAway: string; name: string } }) {
  const router = useRouter()
  return <button type="button" className="plain" onClick={() => {
    if (remembered(shop, list).includes(id)) toggle(shop, list, id)
    router.replace(others.length ? `${here}?${new URLSearchParams({ p: others.join(",") })}` : here)
  }}>{words.takeAway}<span className="unseen">: {words.name}</span></button>
}
