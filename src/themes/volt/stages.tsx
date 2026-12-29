import Link from "next/link"
import { Icon } from "@/components"
import type { place } from "@/lib/page"

/** The way to an order as one line of words with arrows. The one at hand is the page's name, and only the basket can be gone back to. */
export function Stages({ w: { t, path }, at, title: Title = "h1" }: { w: ReturnType<typeof place>; at: 0 | 1; /** In the checkout the step has the page's name. */ title?: "h1" | "b" }) {
  return <nav className="stages" aria-label={t.way}><ol>{[t.basket, t.checkout, t.placed].map((name, i) =>
    <li key={name} aria-current={i === at ? "step" : undefined}>{i > 0 && <Icon name="next" />}{i === at ? <Title>{name}</Title> : i < at ? <Link href={`${path}/basket`} prefetch={false}>{name}</Link> : <span>{name}</span>}</li>)}</ol></nav>
}
