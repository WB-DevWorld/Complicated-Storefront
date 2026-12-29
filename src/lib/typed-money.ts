/**
 * Money as people type it, in whole minor units, for a currency with this many places after the point. Null for what is no
 * amount, and for what could be read in two ways. "12,50" and "12.50" are the same, and in "1,250" and "1 250" the sign only
 * parts the thousands. A digit too many is a typing error and is never rounded away.
 */
export function minorFrom(typed: string, places: number): number | null {
  const x = typed.trim().replace(/[\s\u00a0\u202f]/g, " ")
  // Thousands first: groups of three from the start on, then perhaps a point with the small coins.
  const [, groups, coins = ""] = /^(\d{1,3}(?:[ ,]\d{3})+)(?:\.(\d+))?$/.exec(x) ?? [], [, plain, small = ""] = groups ? [] : /^(\d{1,10})(?:[.,](\d+))?$/.exec(x) ?? []
  const whole = groups?.replace(/[ ,]/g, "") ?? plain, part = groups ? coins : small
  return whole === undefined || whole.length > 10 || part.length > places ? null : Number(whole + part.padEnd(places, "0"))
}
