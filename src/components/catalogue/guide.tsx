import type { SizeGuide } from "@/commerce/size-guide"

/** The measures of every size, folded away beside the sizes. The chosen size stands out. */
export function Guide({ guide, chosen, t }: { guide: SizeGuide; chosen?: string; t: { sizeGuide: string; inCm: string; onBody: string; onGarment: string; size: string } }) {
  return <details className="size-guide"><summary>{t.sizeGuide}</summary>
    <p className="soft">{guide.on && `${guide.on === "body" ? t.onBody : t.onGarment}. `}{t.inCm}.</p>
    <div tabIndex={0} role="region" aria-label={t.sizeGuide}><table>
      <thead><tr><th scope="col">{t.size}</th>{guide.measures.map((m) => <th key={m} scope="col">{m}</th>)}</tr></thead>
      <tbody>{guide.sizes.map((s) => <tr key={s.size} aria-current={chosen?.toLowerCase() === s.size.toLowerCase() ? "true" : undefined}><th scope="row">{s.size}</th>{s.values.map((v, i) => <td key={i}>{v || "–"}</td>)}</tr>)}</tbody>
    </table></div></details>
}
