/**
 * What is weak about the words staff wrote for search results. It takes the plain `seo` and `content`
 * parts of a shop's record, needs nothing from Next.js or a server, and only advises: a weak title
 * never stops a shop from being published.
 */
export type Problem = "title_long" | "title_short" | "title_same" | "description_missing" | "description_long" | "description_short" | "description_same" | "intro_short"
export type Weak = { where: string; language: string; problem: Problem }
type Words = Record<string, string | undefined>
type Said = { where: string; title?: Words; /** Search results show this one instead. */ searchTitle?: Words; description?: Words; intro?: Words; needs?: boolean }
type Text = { name: string; title?: Words; searchTitle?: Words; description?: Words; hidden?: boolean }
export type ShopWords = {
  name?: string
  seo?: { home?: Record<string, { title?: string; description?: string } | undefined>; lists?: { kind: string; handle: string; title?: Words; description?: Words; intro?: Words; hidden?: boolean }[] }
  content?: { pages?: Text[]; articles?: Text[]; topics?: Text[] }
}

/** Google cuts titles by width, near 60 letters, and descriptions near 155. */
const TITLE = [15, 65], DESCRIPTION = [70, 155], INTRO = 80
const folded = (s: string) => s.toLowerCase().replace(/\s+/g, " ").trim()

export function weakWords(record: ShopWords): Weak[] {
  const home = record.seo?.home ?? {}, turned = (part: "title" | "description") => Object.fromEntries(Object.entries(home).map(([l, x]) => [l, x?.[part]]))
  const all: Said[] = [
    { where: "home", title: turned("title"), description: turned("description") },
    ...(record.seo?.lists ?? []).filter((l) => !l.hidden).map((l) => ({ where: `${l.kind} ${l.handle}`, title: l.title, description: l.description, intro: l.intro })),
    // A page's title gets the shop's name behind it, so it may be short.
    ...(record.content?.pages ?? []).filter((p) => !p.hidden).map((p) => ({ where: `page ${p.name}`, title: p.title, searchTitle: p.searchTitle, description: p.description, needs: true })),
    ...(record.content?.articles ?? []).filter((a) => !a.hidden).map((a) => ({ where: `article ${a.name}`, title: a.title, searchTitle: a.searchTitle, description: a.description, needs: true })),
    ...(record.content?.topics ?? []).filter((t) => !t.hidden).map((t) => ({ where: `topic ${t.name}`, title: t.title, searchTitle: t.searchTitle, description: t.description, needs: true })),
  ]
  const found: Weak[] = [], seen = { title: new Map<string, Weak>(), description: new Map<string, Weak>() }
  for (const x of all) for (const language of new Set([x.title, x.description, x.intro].flatMap((w) => Object.keys(w ?? {})))) {
    const say = (problem: Problem) => found.push({ where: x.where, language, problem })
    const title = (x.searchTitle?.[language] || x.title?.[language])?.trim(), description = x.description?.[language]?.trim(), intro = x.intro?.[language]?.trim()
    if (title && title.length > TITLE[1]!) say("title_long")
    if (title && !x.needs && title.length < TITLE[0]!) say("title_short")
    if (!description && x.needs && title) say("description_missing")
    if (description && description.length > DESCRIPTION[1]!) say("description_long")
    if (description && description.length < DESCRIPTION[0]!) say("description_short")
    if (intro && intro.length < INTRO) say("intro_short")
    for (const part of ["title", "description"] as const) {
      const words = part === "title" ? title : description
      if (!words) continue
      const key = `${language} ${folded(words)}`, first = seen[part].get(key)
      const same = { where: x.where, language, problem: `${part}_same` } as Weak
      if (!first) seen[part].set(key, same)
      // Both pages are named, the first one once.
      else { if (!found.includes(first)) found.push(first); found.push(same) }
    }
  }
  return found
}
