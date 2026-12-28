import Link from "next/link"
import type { ProductFacts } from "@/commerce/product"
import { Pending } from ".."
import { FindValue } from "./find-value"
import { Guide } from "./guide"
import { isColour, Swatch } from "./swatch"

type Group = ProductFacts["choices"][number]
/** So many stand on the page. The rest folds away, so that the button for the basket stays near the price. Fewer than LEAST are not worth folding. */
const SHOWN = 12, LEAST = 4
/** From so many folded ones on, a field finds one by its name. */
const FIND = 12

/** What a customer can choose in one group, such as every size. Each is a link, so all of it works without scripts. */
export function Values({ group, t }: { group: Group; t: { outOfStock: string; seeAll: string; findIn: string } & Parameters<typeof Guide>[0]["t"] }) {
  const all = group.values, folds = all.length >= SHOWN + LEAST
  // What is chosen always stands with the first ones.
  const first = folds ? all.filter((c, i) => i < SHOWN || c.selected) : all, rest = folds ? all.filter((c, i) => i >= SHOWN && !c.selected) : []
  const list = (values: Group["values"]) => <ul className="choices">{values.map((c) => <li key={c.value + c.variant}>
    <Link href={c.href} replace scroll={false} prefetch={false} aria-current={c.selected ? "true" : undefined} data-out={c.available ? undefined : ""}>{isColour(group.option) && <Swatch value={c.value} />}{c.value}{c.instead && <small> ({c.instead})</small>}{!c.available && <span className="unseen">, {t.outOfStock}</span>}<Pending /></Link>
  </li>)}</ul>
  return <>{list(first)}{rest.length > 0 && <details className="more-values"><summary>{t.seeAll} ({all.length})<span className="unseen">: {group.title}</span></summary>
    {rest.length >= FIND && <FindValue label={`${t.findIn} ${group.title}`} />}{list(rest)}</details>}
    {group.guide && <Guide guide={group.guide} chosen={group.chosen} t={t} />}</>
}
