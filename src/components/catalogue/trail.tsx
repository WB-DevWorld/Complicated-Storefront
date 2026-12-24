import Link from "next/link"
export type Step = { name: string; href?: string }
/** Where the page stands in the shop. The last step is the page itself. */
export function Trail({ label, steps }: { label: string; steps: Step[] }) {
  return <nav className="crumbs" aria-label={label}><ol>{steps.map((s, i) =>
    <li key={i}>{s.href ? <Link href={s.href} prefetch={false}>{s.name}</Link> : <span aria-current="page">{s.name}</span>}</li>)}</ol></nav>
}
