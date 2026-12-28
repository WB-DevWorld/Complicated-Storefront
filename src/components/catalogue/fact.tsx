import type { ReactNode } from "react"

/** Longer than this, or on several lines, a fact stands under its name over the whole width: a narrow cell makes ingredients or directions a long thin column. */
const WIDE = 120
/** So much stays folded until somebody asks, such as a list of every car a part fits. */
const FOLDED = 600, LINES = 12

/** One line in a table of specifications. */
export function Fact({ name, value, all }: { name: string; /** Text, or a link. */ value: ReactNode; /** "See all", in the page's language. */ all: string }) {
  const text = typeof value === "string" ? value.trim() : "", lines = text.split("\n").length
  if (text.length <= WIDE && lines === 1) return <tr><th scope="row">{name}</th><td>{value}</td></tr>
  return <tr className="long"><td colSpan={2}><b>{name}</b>{text.length > FOLDED || lines > LINES ? <details><summary>{all}<span className="unseen">: {name}</span></summary>{value}</details> : <div>{value}</div>}</td></tr>
}
