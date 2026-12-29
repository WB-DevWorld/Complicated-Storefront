"use client"
import dynamic from "next/dynamic"

/** The parts with scripts of their own, in a file that only this theme's shops download. */
export const Menu = dynamic(() => import("./opens").then((m) => m.Menu))
export const Fold = dynamic(() => import("./opens").then((m) => m.Fold))
export const Slides = dynamic(() => import("@/components/slides").then((m) => m.Slides))
