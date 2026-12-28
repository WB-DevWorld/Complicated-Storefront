import config from "@payload-config"
import "@payloadcms/next/css"
import { handleServerFunctions, RootLayout } from "@payloadcms/next/layouts"
import localFont from "next/font/local"
import type { ServerFunctionClient } from "payload"
import type { ReactNode } from "react"
import { importMap } from "./admin/importMap.js"
import "./look.css"

// Instrument Sans, kept in src/fonts with its licence, so that a build needs nobody. In two files, as its makers serve
// it: a browser fetches the second only for a letter that it says it has.
const letters = localFont({ src: "../../fonts/instrument-sans-latin.woff2", weight: "400 700", display: "swap", variable: "--letters",
  declarations: [{ prop: "unicode-range", value: "U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+0304, U+0308, U+0329, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD" }] })
const more = localFont({ src: "../../fonts/instrument-sans-latin-ext.woff2", weight: "400 700", display: "swap", variable: "--letters-more", preload: false, adjustFontFallback: false,
  declarations: [{ prop: "unicode-range", value: "U+0100-02BA, U+02BD-02C5, U+02C7-02CC, U+02CE-02D7, U+02DD-02FF, U+0304, U+0308, U+0329, U+1D00-1DBF, U+1E00-1E9F, U+1EF2-1EFF, U+2020, U+20A0-20AB, U+20AD-20C4, U+2113, U+2C60-2C7F, U+A720-A7FF" }] })
const serverFunction: ServerFunctionClient = async (args) => {
  "use server"
  return handleServerFunctions({ ...args, config, importMap })
}
export default function Layout({ children }: { children: ReactNode }) {
  return <RootLayout config={config} importMap={importMap} serverFunction={serverFunction} htmlProps={{ className: `${letters.variable} ${more.variable}` }}>{children}</RootLayout>
}
