"use client"
import dynamic from "next/dynamic"
import type { Design } from "@/settings/brand"

/** Each stylesheet stands in a file of its own that is asked for only when a shop uses it: no shop downloads another's design. */
const sheets: Partial<Record<Design, ReturnType<typeof dynamic>>> = {
  market: dynamic(() => import("./market.style")),
  studio: dynamic(() => import("@/themes/studio/style")),
  bloom: dynamic(() => import("@/themes/bloom/style")),
  volt: dynamic(() => import("@/themes/volt/style")),
  folio: dynamic(() => import("@/themes/folio/style")),
  clay: dynamic(() => import("@/themes/clay/style")),
  atlas: dynamic(() => import("@/themes/atlas/style")),
}
export function DesignStyles({ design }: { design: Design }) {
  const Sheet = sheets[design]
  return Sheet ? <Sheet /> : null
}
