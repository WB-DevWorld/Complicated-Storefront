"use client"
import { useRouter } from "next/navigation"
import { useEffect } from "react"
import { Icon } from "../icons"
import { type Memory, remembered, toggle, useRemembered } from "./memory"

export type KeepWords = Record<"save" | "savedNow" | "seeSaved" | "compare" | "compareNow" | "compareSee" | "takeAway", string>
type Props = { shop: string; path: string; id: string; name: string; words: KeepWords; /** On a card there is only room for the picture of a heart. */ small?: boolean }

/** Buttons that put a product on the list of saved ones, or beside others to compare. They need scripts, so they come with them. */
export function Keep({ shop, path, id, name, words: t, small }: Props) {
  const saved = useRemembered(shop, "saved"), compare = useRemembered(shop, "compare")
  const press = (m: Memory, text: string, link: string) => () => {
    if (toggle(shop, m, id)) dispatchEvent(new CustomEvent("said", { detail: { text, link, href: `${path}/${m}` } }))
  }
  if (!saved || !compare) return small ? null : <div className="keep" />
  const kept = saved.includes(id), side = compare.includes(id), of = <span className="unseen">: {name}</span>
  return <div className="keep">
    <button type="button" className="quiet" aria-pressed={kept} onClick={press("saved", t.savedNow, t.seeSaved)}><Icon name="heart" /><span className={small ? "unseen" : undefined}>{t.save}</span>{of}</button>
    <button type="button" className="quiet beside" aria-pressed={side} onClick={press("compare", t.compareNow, t.compareSee)}><Icon name="compare" /><span className={small ? "unseen" : undefined}>{t.compare}</span>{of}</button>
  </div>
}

/** How many products are on a list, for the button that leads there. */
export function KeptCount({ shop, list, words }: { shop: string; list: Memory; words: string }) {
  const n = useRemembered(shop, list)?.length ?? 0
  return <span className="badge"><span aria-hidden>{n}</span><span className="unseen">{n} {words}</span></span>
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
