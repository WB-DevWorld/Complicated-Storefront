import { z } from "zod"

/**
 * What staff teach the shop's search. A group holds words and short phrases that mean the same to a
 * customer, such as ["spanner", "wrench"]: whoever types one also finds products named by another,
 * after those that have the word as typed. One and many, capitals and accents don't matter.
 * It is a plain list of lists, so that a list from the PIM can take its place.
 */
const term = z.string().trim().min(1).max(60).regex(/\p{L}/u, "a word with letters")
export const searchSettings = z.object({
  synonyms: z.array(z.array(term).min(2, "a group needs two words that mean the same").max(12)).max(500).default([]),
}).prefault({})
/** A group as staff type it: "spanner, wrench". */
export const wordsIn = (typed: string) => typed.split(",").map((w) => w.trim()).filter(Boolean)
