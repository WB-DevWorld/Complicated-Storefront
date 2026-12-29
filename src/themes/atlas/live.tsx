"use client"
import dynamic from "next/dynamic"

/** The parts with scripts of their own, each in a file that only this theme's shops download. */
export const Spots = dynamic(() => import("./spots"))
export const Slides = dynamic(() => import("./slides"))
export const Views = dynamic(() => import("./views"))
