/**
 * Reads one line of a shopping list as people write it in a message: "2 bags cement", "5m tape x1",
 * "3 paint brush 2 inch". The hard part is to tell how many from how big. Wherever a number could be
 * either, `quantity` is null, and the page then says that it took one.
 */
export type Said = {
  /** What to search for. */
  words: string
  /** How many, or null when nothing says so for certain. */
  quantity: number | null
  /** The same with the word for a container ("2 box files"), for a product that has it in its name. */
  boxed?: string
  /** Words that stand side by side in the name of a product when the number belongs to the name ("Tin 3"). Then `all` is what to search for. */
  doubt?: { pair: [string, string]; all: string }
}

/** Lengths come in pairs, as in 60 cm x 60, so an x after one is not always "times". */
const LENGTH = "mm2?|cm|km|m2|sqm|m|met(?:re|er)s?|mètres?|ft|feet|foot|inch(?:es)?|in|pouces?|yards?|yds?|['\"′″’”]+"
const OTHER = "kgs?|kilos?|mg|grams?|grammes?|g|lbs?|ltrs?|lit(?:re|er)s?|lit|lt|l|ml|cl|gallons?|gal|watts?|w|kw|kva|volts?|v|amps?|mah|ah|a|hp|psi|bar|k|hz|rpm|swg|gauge|gangs?|ways?|cores?|pins?|ply|poles?|°c?|degr[eé]+s?|%"
/** Words for things that are counted. They are not part of the product's name. */
const COUNT = "bags?|sacks?|box(?:es)?|cartons?|packs?|packets?|pkts?|pieces?|pcs?|pces?|nos?|units?|rolls?|tins?|cans?|bottles?|tubes?|sets?|pairs?|bundles?|sheets?|lengths?|drums?|bars|coils?|crates?|strips?|kegs?|sacs?|bo[iî]tes?|paquets?|pi[eè]ces?|rouleau[x]?|pots?|seau[x]?|bidons?|bouteilles?|lots?|paires?|feuilles?|barres?|unit[eé]s?|bobines?"
const END = "(?![\\p{L}\\p{N}])"
const NUMBERS = "zero one two three four five six seven eight nine ten eleven twelve".split(" "), NOMBRES = "zéro un deux trois quatre cinq six sept huit neuf dix onze douze".split(" ")
const inFigures = (w: string) => (/^(an?|une)$/.test(w) ? 1 : Math.max(NUMBERS.indexOf(w), NOMBRES.indexOf(w)))

const re = (s: string, flags = "iu") => new RegExp(s, flags)
const SENDER = /^\[[^\]]{4,40}\]\s*[^:]{1,60}:\s*|^\d{1,2}\/\d{1,2}\/\d{2,4},? \d{1,2}:\d{2}[^-]{0,6}-\s*[^:]{1,60}:\s*/u
const POLITE = /^(?:good (?:morning|afternoon|evening)|hello|hi|please|pls|plz|kindly|thanks|thank you|and|also|i (?:want|need)|i would like|we need|bonjour|bonsoir|merci|s'il vous pla[iî]t|svp|je (?:veux|voudrais)|il me faut|et|aussi)(?![\p{L}\p{N}])[\s,:!.-]*/iu
const POLITE_END = /[\s,]+(?:please|pls|plz|thanks|thank you|merci|svp|s'il vous pla[iî]t)$/iu
const MONEY = "(?:ghs|gh₵|gh¢|₵|cedis?|f?cfa|usd|\\$|€|naira|₦)"
const PRICE = re(`\\s*(?:@|(?:at|à)\\s+(?=${MONEY}|\\d+\\s*${MONEY})).*$|\\s*${MONEY}\\s*\\d[\\d.,]*|\\s*\\d[\\d.,]*\\s*${MONEY}${END}`)
/** After these a number says which one it is, and never how many. */
const LABEL = /(?:^|\s)(?:sizes?|no|nº|n°|number|num[eé]ro|types?|grades?|models?|mod[eè]les?|class|classe|series|s[eé]rie|taille|sch|dn|pn|od|id|packs? of|box(?:es)? of|sets? of|lots? de|bo[iî]tes? de|paquets? de)\.?$/iu
const NUMBER = "(?<n>\\d{1,6})"

const EXPLICIT = re(`(?:^|[\\s,;(])(?:qty|qt[eé]|quantity|quantit[eé]|quant)\\.?\\s*[:=]?\\s*${NUMBER}\\)?${END}\\s*(?:of\\s|de\\s)?`)
const DOZEN = re(`(?:^|\\s)(?:\\d{1,4}\\s*|half (?:a\\s)?|a\\s|une\\s)?(?:dozens?|douzaines?)${END}\\s*(?:of\\s|de\\s)?`)
const TIMES_LAST = /^(?<rest>.*[\p{L}\p{N}"'′″’”%°)])[\s,;(]+[x×*](?<gap>\s*)(?<n>\d{1,6})\)?$/iu
const COUNT_LAST = re(`^(?<rest>.*[^\\s,;(-])[\\s,;(–-]+[x×*]?\\s*${NUMBER}\\s*(?<box>${COUNT})\\.?\\)?$`)
const SIGN_LAST = /^(?<rest>.*[^\s,;:=(–—-])(?:\s*\((?<a>\d{1,6})\)|\s+[-–—]\s*(?<b>\d{1,6})|\s*[:=;\t]\s*(?<c>\d{1,6})|(?<comma>,\s*)(?<d>\d{1,6}))$/u
const TIMES_FIRST = /^(?:[x×*]\s?(?<a>\d{1,6})(?:\s+|(?=\p{L}{3}))|(?<b>\d{1,6})\s*[x×*](?:\s+|(?=\d)|(?=\p{L}{3})))(?<rest>.+)$/iu
const COUNT_FIRST = re(`^${NUMBER}\\s*(?<box>${COUNT})\\.?${END}\\s*(?:of\\s+|de\\s+|d['’]\\s*)?(?<rest>.+)$`)
const SIZE_FIRST = re(`^\\d+(?:[.,/]\\d+)?\\s*-?\\s*(?:${LENGTH}|${OTHER})${END}`)
const LENGTH_FIRST = re(`^\\d+(?:[.,/]\\d+)?\\s*(?:${LENGTH})${END}`)
const BY_LENGTH = re(`(?:^|\\s|[x×*])(?:m?\\d+(?:[.,/]\\d+)?)\\s*(?<unit>${LENGTH})?$`)
/** "10 pack batteries" may be ten packs, or one pack of ten. */
const onePack = (g: Record<string, string | undefined>) => /^pack$/i.test(g.box!) && Number(g.n) > 1

const positive = (n: string | undefined) => (n && Number(n) > 0 ? Number(n) : null)
/** Without what surrounds a line in a message: the sender, a dash, "please", a price. */
function bare(line: string) {
  let s = line.replace(SENDER, "").replace(/([¼-¾⅐-⅞])/gu, " $1").normalize("NFKC").replace(/⁄/g, "/").replace(/\s+/g, " ").trim()
  s = s.replace(/^[^\p{L}\p{N}]+/u, "").replace(/^\d{1,2}[.)]\s+(?=\S)/u, "")
  for (let was = ""; was !== s;) { was = s; s = s.replace(POLITE, "").replace(POLITE_END, "") }
  s = s.replace(PRICE, "").replace(/[^\p{L}\p{N})"'′″’”%°]+$/u, "").trim()
  const [first = "", next = ""] = s.split(" "), n = inFigures(first.toLowerCase())
  return n >= 0 && next ? `${n}${s.slice(first.length)}` : s
}

/** What a line asks for. `null` for one without a word in it. */
export function say(line: string): Said | null {
  const s = bare(line)
  if (!/[\p{L}\p{N}]{2}/u.test(s)) return null
  const took = (words: string, quantity: number | null, more: Partial<Said> = {}): Said => ({ words: words.replace(/^[\s,;:–-]+|[\s,;:(–-]+$/gu, ""), quantity, ...more })

  const clear = s.match(EXPLICIT)
  if (clear) { const words = s.replace(EXPLICIT, " ").trim(); if (words) return took(words, positive(clear.groups!.n)) }
  // A dozen may be twelve pieces or one box of them.
  if (DOZEN.test(s)) { const words = s.replace(DOZEN, " ").trim(); return took(words || s, null) }

  const start = s.match(COUNT_FIRST)?.groups, both = (rest: string, n: string | undefined) => took(rest, COUNT_FIRST.test(rest) ? null : positive(n))
  const boxes = s.match(COUNT_LAST)?.groups
  if (boxes && !SIZE_FIRST.test(`${boxes.n} ${boxes.box}`)) return onePack(boxes) ? took(s, null) : both(boxes.rest!, boxes.n)
  const times = s.match(TIMES_LAST)?.groups
  if (times) {
    // "Bolt 12 x 100" and "tile 60 cm x 60" are sizes. "Tape 5m x2", with the x on the number, is two of them.
    const by = times.rest!.match(BY_LENGTH)
    return by && !(by.groups!.unit && !times.gap) ? took(s, null) : both(times.rest!, times.n)
  }
  const sign = s.match(SIGN_LAST)?.groups
  if (sign) {
    // "Cable 1,5" is one and a half, the way many countries write it.
    if (sign.comma && /\d$/.test(sign.rest!) && !/\s/.test(sign.comma)) return took(s, null)
    if (!LABEL.test(sign.rest!)) return both(sign.rest!, sign.a ?? sign.b ?? sign.c ?? sign.d)
  }

  const first = s.match(TIMES_FIRST)?.groups
  // "2 x 4 timber" and "2 x 5m tape" may be sizes. "10 x 6W bulb" can't be.
  if (first) return /^\d/.test(first.rest!) && !(SIZE_FIRST.test(first.rest!) && !LENGTH_FIRST.test(first.rest!)) ? took(s, null) : took(first.rest!.replace(re(`^(?:${COUNT})${END}\\s*(?:of\\s|de\\s)?(?=.)`), ""), positive(first.a ?? first.b))
  if (start) return onePack(start) ? took(s, null) : took(start.rest!, positive(start.n), { boxed: `${start.box} ${start.rest}` })

  const last = s.match(/^(?<rest>.+)\s(?<n>\d{1,6})$/u)?.groups
  const end = last && !LABEL.test(last.rest!) && !/(?:^|\s)[\d.,/x×]+$/i.test(last.rest!) ? last : undefined
  const lead = s.match(/^(?<n>\d{1,6})\s(?<rest>.*\p{L}.*)$/u)?.groups
  if (lead && !SIZE_FIRST.test(s)) {
    // "2 3/4 elbow" and "1 000 screws": two numbers, and nothing that says which is which.
    if (/^\d/.test(lead.rest!) && (/^\d+\/\d/.test(lead.rest!) || !(SIZE_FIRST.test(lead.rest!) || /^\d+(?:[.,/]\d+)?[x×]\d/i.test(lead.rest!)))) return took(s, null)
    if (last) return took(s, null)
    return took(lead.rest!, positive(lead.n), { doubt: { pair: [lead.n!, lead.rest!.match(/[\p{L}\p{N}]+/u)![0]], all: s } })
  }
  if (end) return took(end.rest!, positive(end.n), { doubt: { pair: [end.rest!.match(/[\p{L}\p{N}]+(?=[^\p{L}\p{N}]*$)/u)?.[0] ?? "", end.n!], all: s } })
  return took(s, null)
}

/** Several things on one line: "2 bags cement, 3 brushes and 5 rollers". Only when each part says how many, so "nut and bolt 5" stays one. */
export function apart(line: string): string[] {
  const parts = line.replace(SENDER, "").split(/\s*[;,]\s+|\s+(?:and|et|&)\s+/iu).map((x) => x.trim()).filter(Boolean)
  return parts.length > 1 && parts.every((x) => /\p{L}{3}/u.test(x) && say(x)?.quantity) ? parts : [line]
}
