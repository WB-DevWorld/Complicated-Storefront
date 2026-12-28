import { timingSafeEqual } from "node:crypto"

/** Compares two secrets without telling, by the time it takes, how much of one was right. */
export function same(a: string, b: string) {
  const x = Buffer.from(a), y = Buffer.from(b)
  return x.length === y.length && timingSafeEqual(x, y)
}
