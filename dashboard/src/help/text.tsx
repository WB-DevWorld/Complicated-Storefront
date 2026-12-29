import type { ReactNode } from "react"

/** The few marks that a page of help may use. Anything else stays as it was typed, so nothing can break out of it. `there`: whether a page exists here; a link to one that is switched off is only its words. */
export function Text({ words, there }: { words: string; there: (to: string) => boolean }) {
  const line = (x: string): ReactNode[] => x.split(/(\*\*[^*]+\*\*|\*[^*]+\*|“[^”]+”|\[[^\]]+\]\([a-z/-]+\))/).map((p, i) => {
    const link = /^\[([^\]]+)\]\(([a-z/-]+)\)$/.exec(p)
    if (link) return there(link[2]!) ? <a key={i} href={`/help/${link[2]}`}>{link[1]}</a> : link[1]
    if (p.startsWith("**")) return <b key={i}>{line(p.slice(2, -2))}</b>
    if (p.startsWith("*") && p.length > 2) return <i key={i}>{p.slice(1, -1)}</i>
    return p.startsWith("“") ? <span key={i} className="on-screen">{p}</span> : p
  })
  return <>{words.trim().split(/\n\s*\n/).map((block, i) => {
    const lines = block.split("\n").map((l) => l.trim())
    if (block.trim().startsWith("## ")) return <h2 key={i}>{line(lines[0]!.slice(3))}</h2>
    if (lines.every((l) => /^\d+\. /.test(l))) return <ol key={i}>{lines.map((l) => <li key={l}>{line(l.replace(/^\d+\. /, ""))}</li>)}</ol>
    if (lines.every((l) => l.startsWith("- "))) return <ul key={i}>{lines.map((l) => <li key={l}>{line(l.slice(2))}</li>)}</ul>
    if (lines.every((l) => l.startsWith("|"))) {
      const [head, , ...rows] = lines.map((l) => l.slice(1, -1).split("|").map((c) => c.trim()))
      return <table key={i}><thead><tr>{head!.map((c) => <th key={c} scope="col">{c}</th>)}</tr></thead><tbody>{rows.map((r) => <tr key={r[0]}>{r.map((c, j) => (j ? <td key={j}>{line(c)}</td> : <th key={j} scope="row">{line(c)}</th>))}</tr>)}</tbody></table>
    }
    return <p key={i}>{line(lines.join(" "))}</p>
  })}</>
}
