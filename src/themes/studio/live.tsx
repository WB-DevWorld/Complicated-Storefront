"use client"
import dynamic from "next/dynamic"

/** The banners of the opening, in a file that only shops whose theme asks for it download. */
export const Slides = dynamic(() => import("@/components/slides").then((x) => x.Slides))
