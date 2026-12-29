import Link from "next/link"
import type { place } from "@/lib/page"
import { Mark } from "./marks"

/** Where the customer is, as three circles on a line. What is done has a tick, and only the basket can be gone back to. */
export function Trail({ w: { t, path }, at }: { w: ReturnType<typeof place>; at: 0 | 1 }) {
  return <ol className="trail" aria-label={t.way}>{[t.basket, t.checkout, t.placed].map((name, i) => {
    const step = <><i aria-hidden>{i < at ? <Mark name="check" /> : i + 1}</i>{name}</>
    return <li key={name} aria-current={i === at ? "step" : undefined} data-done={i < at ? "" : undefined}>{i < at ? <Link href={`${path}/basket`} prefetch={false}>{step}</Link> : <span>{step}</span>}</li>
  })}</ol>
}
