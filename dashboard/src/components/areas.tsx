import { areas, type Permission } from "../permissions"

/** What a role reaches, at a glance: each area it touches, and whether that is all of it. */
export function Areas({ may, without }: { may: readonly Permission[]; without?: readonly Permission[] }) {
  const list = areas(without).map(([name, all]) => ({ name, has: all.filter((p) => may.includes(p)).length, of: all.length })).filter((a) => a.has)
  return <ul className="areas" aria-label="Areas">{list.map((a) => <li key={a.name} data-all={a.has === a.of || undefined}>{a.name}{a.has < a.of && <small> {a.has} of {a.of}</small>}</li>)}</ul>
}
