import { createElement, type ReactNode } from "react"
import { Email, WithEmail } from "@/components/email"
import { decode } from "@/lib/signs"

/**
 * Descriptions arrive as plain words or as HTML. This keeps the tags the PIM may send and drops the rest,
 * with every attribute but a link's or picture's address, a cell's span and the side a text is set to. It builds React elements, so nothing from the catalogue is ever run or trusted as HTML.
 */
const KEEP: Record<string, string> = { p: "p", ul: "ul", ol: "ol", li: "li", strong: "strong", b: "strong", em: "em", i: "em", h1: "h3", h2: "h3", h3: "h3", h4: "h4", h5: "h4", h6: "h4", u: "u", sub: "sub", sup: "sup", a: "a", blockquote: "blockquote", table: "table", caption: "caption", tbody: "tbody", thead: "thead", tfoot: "tfoot", tr: "tr", td: "td", th: "th" }
const BREAKS = new Set(["br", "div", "section", "article"])
const NO_TEXT = new Set(["table", "tbody", "thead", "tfoot", "tr", "ul", "ol"])

const INLINE = new Set(["strong", "em", "u", "sub", "sup", "a"])
const LINKS = new Set(["http:", "https:", "mailto:", "tel:"])

type Node = { tag: string; inside: ReactNode[]; words: string; props?: Record<string, string | number> }

const attribute = (tag: string, name: string) => {
  const found = tag.match(new RegExp(`\\s${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s>]+))`, "i"))
  return decode(found?.[1] ?? found?.[2] ?? found?.[3] ?? "").trim()
}
/** A whole address of an allowed kind, or nothing. */
const address = (s: string, kinds: Set<string>) => { const url = URL.canParse(s) ? new URL(s) : null; return url && kinds.has(url.protocol) ? url.href : "" }
function propsOf(kept: string, tag: string) {
  const props: Record<string, string | number> = {}
  const side = attribute(tag, "style").match(/(?:^|;)\s*text-align\s*:\s*(left|right|center|justify)\b/i)?.[1]
  if (side && !INLINE.has(kept)) props.className = `to-${side.toLowerCase()}`
  if (kept === "td" || kept === "th") for (const [name, prop] of [["colspan", "colSpan"], ["rowspan", "rowSpan"]] as const) { const n = Number(attribute(tag, name)); if (Number.isInteger(n) && n > 1 && n <= 50) props[prop] = n }
  return props
}

export function readDescription(source: string): ReactNode[] {
  const html = source.replace(/<!--[\s\S]*?-->/g, "").replace(/<(script|style|iframe|noscript)\b[\s\S]*?<\/\1\s*>/gi, "")
  if (!/<[a-z][^>]*>/i.test(html)) return decode(html.replace(/<\/[a-z][^>]*>/gi, " ")).split(/\n\s*\n/).filter((x) => x.trim()).map((x, i) => <p key={i}>{x.trim()}</p>)
  const root: Node = { tag: "", inside: [], words: "" }
  const open = [root]
  let key = 0
  const close = () => {
    const done = open.pop()!, into = open.at(-1)!, to = String(done.props?.href ?? "")
    // An empty cell stays, or the figures after it would move under another heading.
    if (!done.inside.length && done.tag !== "td" && done.tag !== "th") return
    into.words += done.words
    if (to.startsWith("mailto:")) { into.inside.push(<Email key={key++} to={to.slice(7)} words={done.words} />); return }
    const made = createElement(done.tag, { ...done.props, key: key++ }, ...done.inside)
    // A wide table moves sideways in its own box, also with the arrow keys, and the page stays still.
    into.inside.push(done.tag === "table" ? <div className="table-box" tabIndex={0} key={key++}>{made}</div> : made)
  }
  for (const part of html.match(/<\/?[a-z][^>]*>|[^<]+|</gi) ?? []) {
    const tag = part.match(/^<(\/?)([a-z][a-z0-9]*)/i)
    const top = open.at(-1)!
    if (!tag) {
      if (NO_TEXT.has(top.tag) || (!part.trim() && !top.inside.length)) continue
      const words = decode(part.replace(/\s+/g, " "))
      top.words += words
      top.inside.push(words.includes("@") && !open.some((n) => n.tag === "a") ? <WithEmail key={key++}>{words}</WithEmail> : words)
      continue
    }
    const name = tag[2]!.toLowerCase(), kept = KEEP[name]
    if (BREAKS.has(name)) { if (top.inside.length && !NO_TEXT.has(top.tag)) top.inside.push(<br key={key++} />); continue }
    if (name === "img") {
      const src = address(attribute(part, "src"), new Set(["https:"]))
      if (src && !NO_TEXT.has(top.tag)) top.inside.push(<img key={key++} src={src} alt={attribute(part, "alt")} loading="lazy" decoding="async" referrerPolicy="no-referrer" />)
      continue
    }
    if (!kept) continue
    if (tag[1]) { if (open.some((n) => n.tag === kept)) { while (open.at(-1)!.tag !== kept) close(); close() } continue }
    // A new block ends a paragraph that was left open, and a new item ends the last one.
    if (!INLINE.has(kept)) while (open.some((n) => n.tag === "p")) close()
    const props = propsOf(kept, part)
    if (kept === "a") {
      const href = address(attribute(part, "href"), LINKS)
      if (!href || open.some((n) => n.tag === "a")) continue
      props.href = href
    }
    if (["li", "tr", "td", "th"].includes(kept) && open.at(-1)!.tag === kept) close()
    open.push({ tag: kept, inside: [], words: "", props })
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
