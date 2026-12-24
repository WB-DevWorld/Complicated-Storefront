import config from "@payload-config"
import "@payloadcms/next/css"
import { handleServerFunctions, RootLayout } from "@payloadcms/next/layouts"
import { Instrument_Sans } from "next/font/google"
import type { ServerFunctionClient } from "payload"
import type { ReactNode } from "react"
import { importMap } from "./admin/importMap.js"
import "./look.css"

// Downloaded when the dashboard is built, and served by it.
const letters = Instrument_Sans({ subsets: ["latin", "latin-ext"], display: "swap", variable: "--letters" })
const serverFunction: ServerFunctionClient = async (args) => {
  "use server"
  return handleServerFunctions({ ...args, config, importMap })
}
export default function Layout({ children }: { children: ReactNode }) {
  return <RootLayout config={config} importMap={importMap} serverFunction={serverFunction} htmlProps={{ className: letters.variable }}>{children}</RootLayout>
}
