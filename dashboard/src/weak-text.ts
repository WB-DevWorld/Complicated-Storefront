/** What would help readers and search engines in a text, from what the editor holds now. Advice only: it never stops a publish. */
type Node = { type?: string; text?: string; fields?: { url?: string; blockType?: string; to?: string; [k: string]: unknown }; children?: Node[]; root?: Node }
const LONG = 300, PARAGRAPH = 120
const count = (words: string) => words.split(/\s+/).filter(Boolean).length
export function weakText(state: unknown): string[] {
  const all: Node[] = [], walk = (n: Node) => { all.push(n); (n.children ?? []).forEach(walk) }, root = (state as Node | null)?.root
  if (!root) return []
  walk(root)
  const textOf = (n: Node): string => n.text ?? (n.children ?? []).map(textOf).join(n.type === "root" || n.type === "list" ? " " : "")
  const words = count(textOf(root)), inside = (to: unknown) => typeof to === "string" && to.startsWith("/")
  if (words < 20) return []
  const leads = all.some((n) => inside(n.fields?.url) || (n.type === "block" && (inside(n.fields?.to) || n.fields?.blockType === "products")))
  return [
    ...(words > LONG && !all.some((n) => n.type === "heading") ? ["The text is long and has no headings. Readers look for them, and so do search engines."] : []),
    ...(all.some((n) => n.type === "paragraph" && count(textOf(n)) > PARAGRAPH) ? ["One paragraph is very long. Two or three shorter ones are easier to read on a phone."] : []),
    ...(leads ? [] : ["Nothing in the text leads to another page of the shop. A link to a product, a category or another article helps readers go on."]),
  ]
}
