import { joined } from "./medusa"

/**
 * A basket as a link that somebody else can open: which kinds of which products, and how many. It says
 * nothing else, so it tells no name, address, price or basket number, and needs no signature: everything
 * it asks for is looked up again, and goes into a basket only when the person who opened it presses a button.
 *
 * "01ABC.2-01DEF.5" is two of variant_01ABC and five of variant_01DEF. No sign in it is changed in an
 * address, and none makes words bold or slanted in a chat.
 */
type Goods = { variant_id: string; quantity: number }
/** A longer link is cut or not clickable in some chats. */
export const MOST_SHARED = 50
export const MOST_PIECES = 100_000
const MOST_LENGTH = 2500, START = "variant_"
const ONE = /^([A-Za-z0-9]{1,64})\.([1-9]\d{0,5})$/

/** Null when this basket can't be put in a link. */
export function writeShared(items: Goods[]): string | null {
  const list = joined(items)
  const text = list.map((i) => `${i.variant_id.startsWith(START) ? i.variant_id.slice(START.length) : ""}.${i.quantity}`).join("-")
  return readShared(text)?.length === list.length ? text : null
}
/** Null for anything that `writeShared` would not write. */
export function readShared(text: string | undefined): Goods[] | null {
  if (!text || text.length > MOST_LENGTH) return null
  const parts = text.split("-")
  if (parts.length > MOST_SHARED) return null
  const list: Goods[] = []
  for (const part of parts) {
    const [, id, many] = ONE.exec(part) ?? []
    if (!id || Number(many) > MOST_PIECES) return null
    list.push({ variant_id: START + id, quantity: Number(many) })
  }
  return new Set(list.map((x) => x.variant_id)).size === list.length ? list : null
}
