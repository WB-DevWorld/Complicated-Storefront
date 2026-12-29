import Link from "next/link"
import type { place } from "@/lib/page"
import { Icon } from "@/components"

/** The way to an order in one line of words. What is done can be gone back to. */
export function Steps({ w: { t, path }, at }: { w: ReturnType<typeof place>; at: 0 | 1 }) {
  return <ol className="walk" aria-label={t.way}>{[t.basket, t.checkout, t.placed].map((name, i) => <li key={name} aria-current={i === at ? "step" : undefined}>
    {i > 0 && <Icon name="next" />}{i < at ? <Link href={`${path}/basket`} prefetch={false}>{name}</Link> : name}
  </li>)}</ol>
}
