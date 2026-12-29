import type { Parts } from "../contract"
import { Wares } from "./ware"

/** The first word in the shop's colour, as a mark of this design. */
export function VoltTitle({ children, id }: { id?: string; children: string }) {
  const [first, ...rest] = children.split(" ")
  return <h2 id={id}><span className="spark">{first}</span>{rest.length > 0 && ` ${rest.join(" ")}`}</h2>
}
/** Small parts for the pages that every theme shares, and how much of each stands on them and on the home page. */
const parts = { Products: Wares, Title: VoltTitle, many: 14, rails: 6, stories: 4 } satisfies Parts
export default parts
