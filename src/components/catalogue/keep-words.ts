import type { text } from "@/lib/text"
import type { KeepWords } from "./keep"
export const keepWords = ({ save, savedNow, seeSaved, compare, compareNow, compareFull, compareSee, takeAway, takenOff }: ReturnType<typeof text>): KeepWords => ({ save, savedNow, seeSaved, compare, compareNow, compareFull, compareSee, takeAway, takenOff })

/** The products an address names, `?p=` with their ids. Anything that can't be an id is left out. */
export const idsIn = (p: string | undefined, most: number) => [...new Set((p ?? "").split(","))].filter((id) => /^[\w-]{1,64}$/.test(id)).slice(0, most)
