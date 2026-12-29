import Link from "next/link"
import { Icon } from "@/components"

/** The way to an order as one line of words with arrows. What is done can be gone back to, and the one at hand is underlined. */
export function Stages({ label, at, steps, title: Title = "b" }: { label: string; at: number; steps: { name: string; to?: string }[]; /** In the basket the step has the page's name. */ title?: "h1" | "b" }) {
  return <nav className="stages" aria-label={label}><ol>{steps.map(({ name, to }, i) =>
    <li key={i} aria-current={i === at ? "step" : undefined}>{i > 0 && <Icon name="next" />}{i === at ? <Title>{name}</Title> : i < at && to ? <Link href={to} prefetch={false}>{name}</Link> : <span>{name}</span>}</li>)}</ol></nav>
}
