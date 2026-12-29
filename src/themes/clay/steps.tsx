import Link from "next/link"
import type { place } from "@/lib/page"

/** The band above the basket and the checkout: where the customer is, in words with arrows between them. A phone names the step at hand. Only the basket can be gone back to. */
export function Steps({ w: { t, path }, at, title }: { w: ReturnType<typeof place>; at: 0 | 1; /** The step at hand is the name of the page too. */ title?: boolean }) {
  return <ol className="stepsband" aria-label={t.way}>{[t.basket, t.checkout, t.placed].map((name, i) => <li key={name} aria-current={i === at ? "step" : undefined}>
    {i < at ? <Link href={`${path}/basket`} prefetch={false}>{name}</Link> : i === at && title ? <h1>{name}</h1> : <span>{name}</span>}</li>)}</ol>
}
