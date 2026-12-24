import { createElement, type ReactNode } from "react"

/**
 * Descriptions arrive as plain words or as HTML. This keeps a short list of tags and drops the rest
 * with every attribute. It builds React elements, so nothing from the catalogue is ever run or trusted as HTML.
 */
const KEEP: Record<string, string> = { p: "p", ul: "ul", ol: "ol", li: "li", strong: "strong", b: "strong", em: "em", i: "em", h1: "h3", h2: "h3", h3: "h3", h4: "h4", h5: "h4", h6: "h4", table: "table", tbody: "tbody", thead: "thead", tr: "tr", td: "td", th: "th" }
const BREAKS = new Set(["br", "div", "section", "article"])
const NAMED: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: "\u00a0", ndash: "–", mdash: "—", rsquo: "’", lsquo: "‘", rdquo: "”", ldquo: "“", hellip: "…", bull: "•", deg: "°", times: "×", frac12: "½", reg: "®", trade: "™", copy: "©" }
const NO_TEXT = new Set(["table", "tbody", "thead", "tr", "ul", "ol"])

function decode(s: string) {
  return s.replace(/&(#x[0-9a-f]+|#\d+|[a-z0-9]+);/gi, (whole, name: string) => {
    if (name[0] !== "#") return NAMED[name.toLowerCase()] ?? whole
    const code = /^#x/i.test(name) ? parseInt(name.slice(2), 16) : Number(name.slice(1))
    return code > 31 && code < 0x110000 && !(code >= 0xd800 && code < 0xe000) ? String.fromCodePoint(code) : ""
  })
}
type Node = { tag: string; inside: ReactNode[] }

export function readDescription(source: string): ReactNode[] {
  const html = source.replace(/<!--[\s\S]*?-->/g, "").replace(/<(script|style|iframe|noscript)\b[\s\S]*?<\/\1\s*>/gi, "")
  if (!/<[a-z][^>]*>/i.test(html)) return decode(html.replace(/<\/[a-z][^>]*>/gi, " ")).split(/\n\s*\n/).filter((x) => x.trim()).map((x, i) => <p key={i}>{x.trim()}</p>)
  const root: Node = { tag: "", inside: [] }
  const open = [root]
  let key = 0
  const close = () => { const done = open.pop()!; if (done.inside.length) open.at(-1)!.inside.push(createElement(done.tag, { key: key++ }, ...done.inside)) }
  for (const part of html.match(/<\/?[a-z][^>]*>|[^<]+|</gi) ?? []) {
    const tag = part.match(/^<(\/?)([a-z][a-z0-9]*)/i)
    const top = open.at(-1)!
    if (!tag) {
      if (NO_TEXT.has(top.tag) || (!part.trim() && !top.inside.length)) continue
      top.inside.push(decode(part.replace(/\s+/g, " ")))
      continue
    }
    const name = tag[2]!.toLowerCase(), kept = KEEP[name]
    if (BREAKS.has(name)) { if (top.inside.length && !NO_TEXT.has(top.tag)) top.inside.push(<br key={key++} />); continue }
    if (!kept) continue
    if (tag[1]) { if (open.some((n) => n.tag === kept)) { while (open.at(-1)!.tag !== kept) close(); close() } continue }
    // A new block ends a paragraph that was left open, and a new item ends the last one.
    if (top.tag === "p" && !["strong", "em"].includes(kept)) close()
    if (["li", "tr", "td", "th"].includes(kept) && open.at(-1)!.tag === kept) close()
    open.push({ tag: kept, inside: [] })
  }
  while (open.length > 1) close()
  return root.inside
}
const LONG = 1200
/** With `more`, a long text starts folded. It is all on the page, and unfolds without scripts. */
export function Description({ source, more }: { source: string; more?: string }) {
  const text = <div className="description">{readDescription(source)}</div>
  return more && source.length > LONG ? <div className="folded">{text}<label className="button quiet"><input type="checkbox" className="unseen" />{more}</label></div> : text
}
