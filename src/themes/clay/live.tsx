"use client"
import dynamic from "next/dynamic"

/** The parts with scripts of their own, each in a file that only this theme's shops download. */
export const Together = dynamic(() => import("./together"))
export const Slides = dynamic(() => import("@/components/slides").then((m) => m.Slides))
