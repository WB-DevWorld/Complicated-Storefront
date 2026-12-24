const NAMED: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: "\u00a0", ndash: "–", mdash: "—", rsquo: "’", lsquo: "‘", rdquo: "”", ldquo: "“", hellip: "…", bull: "•", deg: "°", times: "×", frac12: "½", reg: "®", trade: "™", copy: "©" }

/** Codes such as &amp; as the signs they stand for. */
export function decode(s: string) {
  return s.replace(/&(#x[0-9a-f]+|#\d+|[a-z0-9]+);/gi, (whole, name: string) => {
    if (name[0] !== "#") return NAMED[name.toLowerCase()] ?? whole
    const code = /^#x/i.test(name) ? parseInt(name.slice(2), 16) : Number(name.slice(1))
    return code > 31 && code < 0x110000 && !(code >= 0xd800 && code < 0xe000) ? String.fromCodePoint(code) : ""
  })
}

const NAMES = new Set(["title", "subtitle", "name", "value", "product_title", "variant_title", "cetech_brand"])
/**
 * Reads an answer of Medusa. Some names came from the old shop with codes in them, and would be printed as
 * "Kitchen &amp; Bathroom". A description keeps its codes: it is HTML, and components/catalogue/description.tsx reads it.
 */
export const readAnswer = (text: string) => JSON.parse(text, /&(#\w+|\w+);/.test(text) ? (key, v) => (typeof v === "string" && NAMES.has(key) ? decode(v) : v) : undefined)
