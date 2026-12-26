import type { Journey } from "../journeys"
import { Arrive } from "./arrive"
import { Badge } from "./work"

/** On top of every piece of work: where it stands, what to do now, and whose turn it is. The steps are in journeys.ts. */
export function Way({ of: j, at, label, arrived, children }: { of: Journey; /** Changes with the work and its step, so that the keyboard and a screen reader go to what is new. */ at: string; label: string; /** Whether something finished just before brought the person here. */ arrived?: boolean; /** The one next thing, when it needs no more room than this. */ children?: React.ReactNode }) {
  const now = j.steps.findIndex((s) => s.mark === "now"), all = j.steps.length
  return <section className="way-now" data-turn={j.turn} aria-label={label}>
    <ol className="way" style={{ gridTemplateColumns: `repeat(${all}, minmax(0, 1fr))` }}>{j.steps.map((s) => <li key={s.name} data-done={s.mark === "done"} data-now={s.mark === "now" || undefined} aria-current={s.mark === "now" ? "step" : undefined}><span>{s.to ? <a href={s.to}>{s.name}</a> : s.name}</span><span className="hide">{s.mark === "done" ? ": done" : s.mark === "now" ? ": now" : ": not yet"}</span></li>)}</ol>
    <div className="way-now__say">
      <p className="way-now__where"><span>{now < 0 ? "All steps" : `Step ${now + 1} of ${all}: ${j.steps[now]!.name}`}</span> <Badge tone={j.turn === "you" ? "part" : j.turn === "other" ? "off" : "on"}>{j.who}</Badge></p>
      <Arrive at={at} arrived={arrived}>{j.say}</Arrive>
      {j.help && <p>{j.help}</p>}
      {children && <div className="way-now__do">{children}</div>}
    </div>
  </section>
}
/** What the person just finished, and the way back to it. It stays until they go on. */
export const Receipt = ({ children, to, back }: { children: React.ReactNode; to?: string; back?: string }) => <p role="status" className="receipt">{children} {to && <a href={to}>{back}</a>}</p>
